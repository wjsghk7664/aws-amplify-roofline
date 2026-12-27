import { describe, expect, it } from 'vitest';
import { getModelById } from '../lib/hardwareCatalog';
import { computeKvBytesPerToken, evaluateScenario } from '../lib/rooflineEngine';

describe('rooflineEngine physics', () => {
  it('computes exact GQA KV cache bytes per token across FP16, INT8, and INT4', () => {
    const llama8b = getModelById('llama-3.1-8b');
    // 2 * 32 layers * 8 kvHeads * 128 headDim * 2 bytes = 131,072 bytes (128 KiB)
    expect(computeKvBytesPerToken(llama8b, 'FP16')).toBe(131072);
    expect(computeKvBytesPerToken(llama8b, 'INT8')).toBe(65536);
    expect(computeKvBytesPerToken(llama8b, 'INT4')).toBe(32768);
  });

  it('models DeepSeek-R1 Multi-head Latent Attention (MLA) compressed KV cache accurately', () => {
    const ds = getModelById('deepseek-r1-671b');
    // 61 layers * 576 latent dims * 2 bytes = 70,272 bytes (~68.6 KiB)
    expect(computeKvBytesPerToken(ds, 'FP16')).toBe(70272);
  });

  it('computes exact hardware ridge point and memory-bound decode ceiling', () => {
    const res = evaluateScenario({
      id: 't1',
      name: 'RTX 5090 8B Test',
      hardwareId: 'onprem-rtx-5090',
      gpuCount: 1,
      modelId: 'llama-3.1-8b',
      weightBits: 4.0,
      kvPrecision: 'FP16',
      contextLength: 4096,
      concurrency: 1,
    });

    // Ridge point = (209.5 * 1000) / 1792 = 116.908 FLOP/byte
    expect(res.ridgePointFlopPerByte).toBeCloseTo(116.908, 2);
    expect(res.fitsInVram).toBe(true);
    expect(res.decodeBottleneck).toBe('MEMORY');
    // Active weights = 8.03B * 0.5B = 4.015 GB + 0.537 GB KV = 4.552 GB -> 1792 / 4.552 ≈ 393.7 tok/s
    expect(res.decodeTotalTokPerSec).toBeGreaterThan(350);
    expect(res.decodeTotalTokPerSec).toBeLessThan(430);
  });

  it('uses active parameters (not total parameters) for MoE decode traffic', () => {
    const moe = evaluateScenario({
      id: 'moe',
      name: 'Qwen3-30B-A3B on RTX 5090',
      hardwareId: 'onprem-rtx-5090',
      gpuCount: 1,
      modelId: 'qwen3-30b-a3b',
      weightBits: 4.5,
      kvPrecision: 'FP16',
      contextLength: 4096,
      concurrency: 1,
    });
    const dense = evaluateScenario({
      id: 'dense',
      name: 'Qwen2.5-32B on RTX 5090',
      hardwareId: 'onprem-rtx-5090',
      gpuCount: 1,
      modelId: 'qwen-2.5-32b',
      weightBits: 4.5,
      kvPrecision: 'FP16',
      contextLength: 4096,
      concurrency: 1,
    });

    // Similar total VRAM footprint (~17-18 GiB weights), but MoE streams 3.3B active vs 32.5B dense
    expect(moe.fitsInVram).toBe(true);
    expect(dense.fitsInVram).toBe(true);
    expect(moe.decodeTotalTokPerSec).toBeGreaterThan(dense.decodeTotalTokPerSec * 5);
  });

  it('flags OOM cleanly when model weights exceed aggregate VRAM', () => {
    const oom = evaluateScenario({
      id: 'oom',
      name: '70B FP16 on 1x g5.xlarge',
      hardwareId: 'aws-g5-xlarge',
      gpuCount: 1,
      modelId: 'llama-3.3-70b',
      weightBits: 16.0,
      kvPrecision: 'FP16',
      contextLength: 8192,
      concurrency: 1,
    });
    expect(oom.fitsInVram).toBe(false);
    expect(oom.decodeBottleneck).toBe('OOM');
    expect(oom.decodeTotalTokPerSec).toBe(0);
    expect(oom.vramHeadroomGiB).toBeLessThan(0);
  });
});
