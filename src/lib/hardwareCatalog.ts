export type PlatformType = 'AWS_EC2' | 'ON_PREM';
export type InterconnectType = 'NVLINK' | 'PCIE5' | 'PCIE4' | 'PCIE3';
export type KvPrecision = 'FP16' | 'INT8' | 'INT4';
export type TariffRegion = 'US_INDUSTRIAL' | 'EU_AVG' | 'KR_KEPCO';

export interface HardwareProfile {
  id: string;
  label: string;
  gpuModel: string;
  platform: PlatformType;
  instanceType?: string;
  gpusPerUnit: number;
  defaultGpuCount: number;
  allowedGpuCounts: number[];
  vramPerGpuGiB: number;
  bwPerGpuGBs: number;
  fp16TflopsPerGpu: number;
  tdpPerGpuW: number;
  interconnect: InterconnectType;
  pcieGen: number;
  pcieWidth: number;
  /** Configurable US-East-1 reference on-demand hourly rate per full EC2 instance (USD/hr). */
  awsHourlyRatePerInstanceUsd?: number;
  /** Configurable reference per-GPU hardware acquisition cost for on-prem modeling (USD). */
  onPremCapexPerGpuUsd?: number;
  /** Reference host chassis / CPU / RAM / PSU overhead for an on-prem node (USD). */
  hostOverheadCapexUsd?: number;
  /** Non-GPU host power draw (CPU, RAM, NVMe, fans, NIC) in Watts. */
  hostIdlePowerW: number;
  notes: string;
}

export interface ModelPreset {
  id: string;
  name: string;
  architecture: 'DENSE' | 'MOE';
  totalParamsB: number;
  activeParamsB: number;
  numLayers: number;
  numQueryHeads: number;
  numKvHeads: number;
  headDim: number;
  hiddenSize: number;
  /** Multi-head Latent Attention compressed KV dimension per layer per token (e.g., DeepSeek-V3/R1). */
  mlaKvDim?: number;
  defaultWeightBits: number;
  notes: string;
}

export interface PowerTariff {
  region: TariffRegion;
  label: string;
  usdPerKwh: number;
  sourceNote: string;
}

export const HARDWARE_CATALOG: HardwareProfile[] = [
  // AWS EC2 GPU Instances
  {
    id: 'aws-g5-xlarge',
    label: 'AWS g5.xlarge (1x A10G)',
    gpuModel: 'NVIDIA A10G',
    platform: 'AWS_EC2',
    instanceType: 'g5.xlarge',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 24,
    bwPerGpuGBs: 600,
    fp16TflopsPerGpu: 125.0,
    tdpPerGpuW: 300,
    interconnect: 'PCIE4',
    pcieGen: 4,
    pcieWidth: 16,
    awsHourlyRatePerInstanceUsd: 1.006,
    hostIdlePowerW: 90,
    notes: 'Single-GPU Ampere workhorse for 7B-32B quantized inference.',
  },
  {
    id: 'aws-g6-xlarge',
    label: 'AWS g6.xlarge (1x L4)',
    gpuModel: 'NVIDIA L4',
    platform: 'AWS_EC2',
    instanceType: 'g6.xlarge',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 24,
    bwPerGpuGBs: 300,
    fp16TflopsPerGpu: 121.0,
    tdpPerGpuW: 72,
    interconnect: 'PCIE4',
    pcieGen: 4,
    pcieWidth: 16,
    awsHourlyRatePerInstanceUsd: 0.805,
    hostIdlePowerW: 75,
    notes: 'Low-TDP Ada Lovelace cloud instance; compute-rich relative to 300 GB/s GDDR6.',
  },
  {
    id: 'aws-p3-2xlarge',
    label: 'AWS p3.2xlarge (1x V100 16GB)',
    gpuModel: 'NVIDIA V100 SXM2 16GB',
    platform: 'AWS_EC2',
    instanceType: 'p3.2xlarge',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 4, 8],
    vramPerGpuGiB: 16,
    bwPerGpuGBs: 900,
    fp16TflopsPerGpu: 125.0,
    tdpPerGpuW: 300,
    interconnect: 'NVLINK',
    pcieGen: 3,
    pcieWidth: 16,
    awsHourlyRatePerInstanceUsd: 3.06,
    hostIdlePowerW: 110,
    notes: 'Legacy Volta HBM2 instance; high bandwidth per GPU but tight 16 GiB VRAM ceiling.',
  },
  {
    id: 'aws-p4d-24xlarge',
    label: 'AWS p4d.24xlarge (8x A100 40GB)',
    gpuModel: 'NVIDIA A100 SXM4 40GB',
    platform: 'AWS_EC2',
    instanceType: 'p4d.24xlarge',
    gpusPerUnit: 8,
    defaultGpuCount: 8,
    allowedGpuCounts: [8, 16],
    vramPerGpuGiB: 40,
    bwPerGpuGBs: 1555,
    fp16TflopsPerGpu: 312.0,
    tdpPerGpuW: 400,
    interconnect: 'NVLINK',
    pcieGen: 4,
    pcieWidth: 16,
    awsHourlyRatePerInstanceUsd: 32.773,
    hostIdlePowerW: 650,
    notes: '8-GPU NVLink Ampere HGX node (320 GiB aggregate HBM2e).',
  },
  {
    id: 'aws-p5-48xlarge',
    label: 'AWS p5.48xlarge (8x H100 80GB)',
    gpuModel: 'NVIDIA H100 SXM5 80GB',
    platform: 'AWS_EC2',
    instanceType: 'p5.48xlarge',
    gpusPerUnit: 8,
    defaultGpuCount: 8,
    allowedGpuCounts: [8, 16],
    vramPerGpuGiB: 80,
    bwPerGpuGBs: 3350,
    fp16TflopsPerGpu: 989.0,
    tdpPerGpuW: 700,
    interconnect: 'NVLINK',
    pcieGen: 5,
    pcieWidth: 16,
    awsHourlyRatePerInstanceUsd: 55.04,
    hostIdlePowerW: 900,
    notes: '8-GPU NVLink Hopper HGX node (640 GiB HBM3); hourly rate editable for region/commitment.',
  },

  // On-Prem GPUs
  {
    id: 'onprem-rtx-5090',
    label: 'On-Prem RTX 5090 (32GB)',
    gpuModel: 'NVIDIA GeForce RTX 5090',
    platform: 'ON_PREM',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 32,
    bwPerGpuGBs: 1792,
    fp16TflopsPerGpu: 209.5,
    tdpPerGpuW: 575,
    interconnect: 'PCIE5',
    pcieGen: 5,
    pcieWidth: 16,
    onPremCapexPerGpuUsd: 2199,
    hostOverheadCapexUsd: 1900,
    hostIdlePowerW: 130,
    notes: 'Blackwell consumer flagship: 1,792 GB/s GDDR7, dense FP16 (FP32 accum) 209.5 TFLOPS.',
  },
  {
    id: 'onprem-rtx-4090',
    label: 'On-Prem RTX 4090 (24GB)',
    gpuModel: 'NVIDIA GeForce RTX 4090',
    platform: 'ON_PREM',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 24,
    bwPerGpuGBs: 1008,
    fp16TflopsPerGpu: 165.2,
    tdpPerGpuW: 450,
    interconnect: 'PCIE4',
    pcieGen: 4,
    pcieWidth: 16,
    onPremCapexPerGpuUsd: 1799,
    hostOverheadCapexUsd: 1600,
    hostIdlePowerW: 120,
    notes: 'Ada Lovelace workstation card: 1,008 GB/s GDDR6X, 450 W TDP.',
  },
  {
    id: 'onprem-rtx-3090',
    label: 'On-Prem RTX 3090 (24GB)',
    gpuModel: 'NVIDIA GeForce RTX 3090',
    platform: 'ON_PREM',
    gpusPerUnit: 1,
    defaultGpuCount: 1,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 24,
    bwPerGpuGBs: 936,
    fp16TflopsPerGpu: 71.0,
    tdpPerGpuW: 350,
    interconnect: 'PCIE4',
    pcieGen: 4,
    pcieWidth: 16,
    onPremCapexPerGpuUsd: 780,
    hostOverheadCapexUsd: 1200,
    hostIdlePowerW: 120,
    notes: 'Value secondary-market 24 GiB GDDR6X card (936 GB/s, 350 W TDP).',
  },
  {
    id: 'onprem-v100-sxm2',
    label: 'On-Prem V100 SXM2 (32GB)',
    gpuModel: 'NVIDIA Tesla V100 SXM2 32GB',
    platform: 'ON_PREM',
    gpusPerUnit: 1,
    defaultGpuCount: 4,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 32,
    bwPerGpuGBs: 900,
    fp16TflopsPerGpu: 125.0,
    tdpPerGpuW: 300,
    interconnect: 'NVLINK',
    pcieGen: 3,
    pcieWidth: 16,
    onPremCapexPerGpuUsd: 950,
    hostOverheadCapexUsd: 2400,
    hostIdlePowerW: 260,
    notes: 'High-bandwidth 32 GiB HBM2 SXM2 module with NVLink mesh topology.',
  },
  {
    id: 'onprem-b200-sxm',
    label: 'On-Prem B200 SXM (180GB)',
    gpuModel: 'NVIDIA B200 SXM 180GB',
    platform: 'ON_PREM',
    gpusPerUnit: 8,
    defaultGpuCount: 8,
    allowedGpuCounts: [1, 2, 4, 8],
    vramPerGpuGiB: 180,
    bwPerGpuGBs: 8000,
    fp16TflopsPerGpu: 2250.0,
    tdpPerGpuW: 1000,
    interconnect: 'NVLINK',
    pcieGen: 5,
    pcieWidth: 16,
    onPremCapexPerGpuUsd: 42000,
    hostOverheadCapexUsd: 45000,
    hostIdlePowerW: 1200,
    notes: 'Blackwell HGX datacenter GPU: 180 GiB HBM3e, 8,000 GB/s, 2,250 TFLOPS dense FP16/BF16.',
  },
];

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'llama-3.1-8b',
    name: 'Llama-3.1-8B (Dense)',
    architecture: 'DENSE',
    totalParamsB: 8.03,
    activeParamsB: 8.03,
    numLayers: 32,
    numQueryHeads: 32,
    numKvHeads: 8,
    headDim: 128,
    hiddenSize: 4096,
    defaultWeightBits: 4.5,
    notes: 'GQA 4:1 dense 8B reference model.',
  },
  {
    id: 'qwen-2.5-32b',
    name: 'Qwen2.5-32B (Dense)',
    architecture: 'DENSE',
    totalParamsB: 32.5,
    activeParamsB: 32.5,
    numLayers: 64,
    numQueryHeads: 40,
    numKvHeads: 8,
    headDim: 128,
    hiddenSize: 5120,
    defaultWeightBits: 4.5,
    notes: '64-layer dense 32.5B model with GQA 5:1.',
  },
  {
    id: 'llama-3.3-70b',
    name: 'Llama-3.3-70B (Dense)',
    architecture: 'DENSE',
    totalParamsB: 70.6,
    activeParamsB: 70.6,
    numLayers: 80,
    numQueryHeads: 64,
    numKvHeads: 8,
    headDim: 128,
    hiddenSize: 8192,
    defaultWeightBits: 4.5,
    notes: '80-layer dense 70.6B flagship with GQA 8:1.',
  },
  {
    id: 'qwen3-30b-a3b',
    name: 'Qwen3-30B-A3B (MoE)',
    architecture: 'MOE',
    totalParamsB: 30.5,
    activeParamsB: 3.3,
    numLayers: 48,
    numQueryHeads: 32,
    numKvHeads: 4,
    headDim: 128,
    hiddenSize: 2048,
    defaultWeightBits: 4.5,
    notes: 'Sparse MoE: 30.5B total resident weights, 3.3B active weights per token.',
  },
  {
    id: 'mixtral-8x22b',
    name: 'Mixtral-8x22B (MoE)',
    architecture: 'MOE',
    totalParamsB: 141.0,
    activeParamsB: 39.0,
    numLayers: 56,
    numQueryHeads: 48,
    numKvHeads: 8,
    headDim: 128,
    hiddenSize: 6144,
    defaultWeightBits: 4.5,
    notes: '8-expert sparse MoE: 141B total resident, 39B active per token.',
  },
  {
    id: 'deepseek-r1-671b',
    name: 'DeepSeek-R1 671B-A37B (MoE+MLA)',
    architecture: 'MOE',
    totalParamsB: 671.0,
    activeParamsB: 37.0,
    numLayers: 61,
    numQueryHeads: 128,
    numKvHeads: 128,
    headDim: 128,
    hiddenSize: 7168,
    mlaKvDim: 576,
    defaultWeightBits: 4.0,
    notes: '671B total / 37B active MoE with Multi-head Latent Attention (576 latent dims/layer).',
  },
];

export const POWER_TARIFFS: Record<TariffRegion, PowerTariff> = {
  US_INDUSTRIAL: {
    region: 'US_INDUSTRIAL',
    label: 'US Industrial ($0.085/kWh)',
    usdPerKwh: 0.085,
    sourceNote: 'EIA US industrial electricity reference average',
  },
  EU_AVG: {
    region: 'EU_AVG',
    label: 'EU Commercial ($0.215/kWh)',
    usdPerKwh: 0.215,
    sourceNote: 'Eurostat non-household electricity reference average',
  },
  KR_KEPCO: {
    region: 'KR_KEPCO',
    label: 'KR KEPCO HV ($0.118/kWh)',
    usdPerKwh: 0.118,
    sourceNote: 'KEPCO industrial high-voltage reference average',
  },
};

export function getHardwareById(id: string): HardwareProfile {
  return HARDWARE_CATALOG.find((h) => h.id === id) ?? HARDWARE_CATALOG[0];
}

export function getModelById(id: string): ModelPreset {
  return MODEL_PRESETS.find((m) => m.id === id) ?? MODEL_PRESETS[0];
}
