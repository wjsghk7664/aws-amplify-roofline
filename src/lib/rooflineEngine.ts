import {
  type HardwareProfile,
  type InterconnectType,
  type KvPrecision,
  type ModelPreset,
  getHardwareById,
  getModelById,
} from './hardwareCatalog';

export interface ScenarioInput {
  id: string;
  name: string;
  hardwareId: string;
  gpuCount: number;
  modelId: string;
  weightBits: number;
  kvPrecision: KvPrecision;
  contextLength: number;
  concurrency: number;
}

export interface ConcurrencyPoint {
  concurrency: number;
  vramUsedGiB: number;
  fitsInVram: boolean;
  decodeAiFlopPerByte: number;
  totalDecodeTokPerSec: number;
  perUserTokPerSec: number;
  bottleneck: 'MEMORY' | 'COMPUTE' | 'OOM';
}

export interface ScenarioEvaluation {
  input: ScenarioInput;
  hardware: HardwareProfile;
  model: ModelPreset;
  vramTotalGiB: number;
  weightsGiB: number;
  kvCacheGiB: number;
  activationOverheadGiB: number;
  vramUsedGiB: number;
  vramHeadroomGiB: number;
  vramUtilizationPct: number;
  fitsInVram: boolean;
  kvBytesPerToken: number;
  interconnectEfficiency: number;
  effectiveBwGBs: number;
  effectiveTflops: number;
  ridgePointFlopPerByte: number;
  decodeAiFlopPerByte: number;
  decodeAchievableTflops: number;
  decodeTotalTokPerSec: number;
  decodePerUserTokPerSec: number;
  decodeBottleneck: 'MEMORY' | 'COMPUTE' | 'OOM';
  prefillAiFlopPerByte: number;
  prefillAchievableTflops: number;
  prefillTokPerSec: number;
  ttftMs: number;
  concurrencySweep: ConcurrencyPoint[];
}

const GIB = 1024 ** 3;

export function kvBytesPerElement(precision: KvPrecision): number {
  switch (precision) {
    case 'FP16':
      return 2.0;
    case 'INT8':
      return 1.0;
    case 'INT4':
      return 0.5;
  }
}

/**
 * Exact KV-cache bytes per token per sequence.
 * Standard GQA: 2 (K+V) * layers * kvHeads * headDim * bytesPerElement.
 * MLA (DeepSeek V3/R1): layers * mlaKvDim * bytesPerElement.
 */
export function computeKvBytesPerToken(model: ModelPreset, kvPrecision: KvPrecision): number {
  const bpe = kvBytesPerElement(kvPrecision);
  if (model.mlaKvDim && model.mlaKvDim > 0) {
    return model.numLayers * model.mlaKvDim * bpe;
  }
  return 2 * model.numLayers * model.numKvHeads * model.headDim * bpe;
}

/**
 * Multi-GPU tensor-parallel collective efficiency factor for aggregate memory/compute scaling.
 * Single GPU has zero inter-GPU AllReduce overhead (1.0).
 */
export function multiGpuScalingEfficiency(gpuCount: number, interconnect: InterconnectType): number {
  if (gpuCount <= 1) return 1.0;
  if (interconnect === 'NVLINK') {
    if (gpuCount <= 2) return 0.96;
    if (gpuCount <= 4) return 0.93;
    if (gpuCount <= 8) return 0.90;
    return 0.85;
  }
  if (interconnect === 'PCIE5') {
    if (gpuCount <= 2) return 0.86;
    if (gpuCount <= 4) return 0.80;
    return 0.74;
  }
  if (interconnect === 'PCIE4') {
    if (gpuCount <= 2) return 0.82;
    if (gpuCount <= 4) return 0.75;
    return 0.68;
  }
  // PCIe Gen3
  if (gpuCount <= 2) return 0.76;
  if (gpuCount <= 4) return 0.68;
  return 0.60;
}

export function evaluateScenario(rawInput: ScenarioInput): ScenarioEvaluation {
  const hardware = getHardwareById(rawInput.hardwareId);
  const model = getModelById(rawInput.modelId);

  const gpuCount = Math.max(1, Math.round(rawInput.gpuCount));
  const weightBits = Math.min(16, Math.max(1.5, rawInput.weightBits));
  const contextLength = Math.max(128, Math.round(rawInput.contextLength));
  const concurrency = Math.max(1, Math.round(rawInput.concurrency));

  const input: ScenarioInput = {
    ...rawInput,
    gpuCount,
    weightBits,
    contextLength,
    concurrency,
  };

  // 1. Memory Footprint (GiB)
  const totalWeightBytes = model.totalParamsB * 1e9 * (weightBits / 8);
  const activeWeightBytes = model.activeParamsB * 1e9 * (weightBits / 8);
  const weightsGiB = totalWeightBytes / GIB;

  const kvBytesPerToken = computeKvBytesPerToken(model, input.kvPrecision);
  const kvTotalBytes = kvBytesPerToken * contextLength * concurrency;
  const kvCacheGiB = kvTotalBytes / GIB;

  // CUDA context (~0.65 GiB/GPU) + workspace & activation scratch scaled with hidden size & concurrency
  const activationBytes =
    gpuCount * 0.65 * GIB +
    model.hiddenSize * 4 * Math.min(contextLength, 8192) * Math.min(concurrency, 16) * 2;
  const activationOverheadGiB = activationBytes / GIB;

  const vramTotalGiB = gpuCount * hardware.vramPerGpuGiB;
  const vramUsedGiB = weightsGiB + kvCacheGiB + activationOverheadGiB;
  const vramHeadroomGiB = vramTotalGiB - vramUsedGiB;
  const vramUtilizationPct = (vramUsedGiB / vramTotalGiB) * 100;
  const fitsInVram = vramUsedGiB <= vramTotalGiB;

  // 2. Effective Hardware Roofline Ceilings
  const interconnectEfficiency = multiGpuScalingEfficiency(gpuCount, hardware.interconnect);
  const effectiveBwGBs = gpuCount * hardware.bwPerGpuGBs * interconnectEfficiency;
  const effectiveTflops = gpuCount * hardware.fp16TflopsPerGpu * interconnectEfficiency;
  const ridgePointFlopPerByte = (effectiveTflops * 1000) / effectiveBwGBs;

  // 3. Decode Step Physics (at batch/concurrency C, average sequence length S)
  const computeDecodeForC = (c: number): ConcurrencyPoint => {
    const kvBytesC = kvBytesPerToken * contextLength * c;
    const actBytesC =
      gpuCount * 0.65 * GIB +
      model.hiddenSize * 4 * Math.min(contextLength, 8192) * Math.min(c, 16) * 2;
    const vramUsedC = (totalWeightBytes + kvBytesC + actBytesC) / GIB;
    const fitsC = vramUsedC <= vramTotalGiB;

    // Weights streamed once per step + KV cache for all C concurrent sequences
    const stepBytes = activeWeightBytes + kvBytesC;
    // Linear projections (2 * P_active * C) + attention QK^T & PV (4 * L * n_q * d_head * S * C)
    const stepFlops =
      2 * model.activeParamsB * 1e9 * c +
      4 * model.numLayers * model.numQueryHeads * model.headDim * contextLength * c;

    const ai = stepFlops / stepBytes;
    const memLimitedTokPerSec = (c * (effectiveBwGBs * 1e9)) / stepBytes;
    const computeLimitedTokPerSec = (c * (effectiveTflops * 1e12)) / stepFlops;
    const totalTokPerSec = fitsC ? Math.min(memLimitedTokPerSec, computeLimitedTokPerSec) : 0;
    const bottleneck: 'MEMORY' | 'COMPUTE' | 'OOM' = !fitsC
      ? 'OOM'
      : ai < ridgePointFlopPerByte
        ? 'MEMORY'
        : 'COMPUTE';

    return {
      concurrency: c,
      vramUsedGiB: vramUsedC,
      fitsInVram: fitsC,
      decodeAiFlopPerByte: ai,
      totalDecodeTokPerSec: totalTokPerSec,
      perUserTokPerSec: fitsC ? totalTokPerSec / c : 0,
      bottleneck,
    };
  };

  const currentDecode = computeDecodeForC(concurrency);
  const decodeAchievableTflops = fitsInVram
    ? Math.min(effectiveTflops, (effectiveBwGBs * currentDecode.decodeAiFlopPerByte) / 1000)
    : 0;

  // 4. Prefill Physics (single prompt of contextLength tokens, FlashAttention tiled)
  const prefillFlops =
    2 * model.activeParamsB * 1e9 * contextLength +
    2 * model.numLayers * model.numQueryHeads * model.headDim * contextLength * contextLength;
  const prefillBytes = activeWeightBytes + kvBytesPerToken * contextLength;
  const prefillAiFlopPerByte = prefillFlops / prefillBytes;
  const prefillAchievableTflops = fitsInVram
    ? Math.min(effectiveTflops, (effectiveBwGBs * prefillAiFlopPerByte) / 1000)
    : 0;
  const prefillTimeSec =
    fitsInVram && prefillAchievableTflops > 0
      ? prefillFlops / (prefillAchievableTflops * 1e12)
      : Infinity;
  const prefillTokPerSec = fitsInVram && Number.isFinite(prefillTimeSec) ? contextLength / prefillTimeSec : 0;
  const ttftMs = fitsInVram && Number.isFinite(prefillTimeSec) ? prefillTimeSec * 1000 : 0;

  const sweepLevels = [1, 2, 4, 8, 16, 32, 64];
  const concurrencySweep = sweepLevels.map((c) => computeDecodeForC(c));

  return {
    input,
    hardware,
    model,
    vramTotalGiB,
    weightsGiB,
    kvCacheGiB,
    activationOverheadGiB,
    vramUsedGiB,
    vramHeadroomGiB,
    vramUtilizationPct,
    fitsInVram,
    kvBytesPerToken,
    interconnectEfficiency,
    effectiveBwGBs,
    effectiveTflops,
    ridgePointFlopPerByte,
    decodeAiFlopPerByte: currentDecode.decodeAiFlopPerByte,
    decodeAchievableTflops,
    decodeTotalTokPerSec: currentDecode.totalDecodeTokPerSec,
    decodePerUserTokPerSec: currentDecode.perUserTokPerSec,
    decodeBottleneck: currentDecode.bottleneck,
    prefillAiFlopPerByte,
    prefillAchievableTflops,
    prefillTokPerSec,
    ttftMs,
    concurrencySweep,
  };
}
