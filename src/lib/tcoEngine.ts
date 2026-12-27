import {
  POWER_TARIFFS,
  type TariffRegion,
  getHardwareById,
  getModelById,
} from './hardwareCatalog';
import { evaluateScenario } from './rooflineEngine';

export interface TcoInput {
  label: string;
  awsHardwareId: string;
  onPremHardwareId: string;
  gpuCount: number;
  utilizationPct: number;
  tariffRegion: TariffRegion;
  pue: number;
  awsSavingsDiscountPct: number;
  awsMonthlyStorageUsd: number;
  onPremMonthlyMaintUsd: number;
  customAwsHourlyRateUsd?: number;
  customOnPremCapexPerGpuUsd?: number;
  modelId: string;
  weightBits: number;
  realizationFactor: number;
}

export interface MonthlyTcoPoint {
  month: number;
  awsCumulativeUsd: number;
  onPremCumulativeUsd: number;
}

export interface TcoEvaluation {
  input: TcoInput;
  awsLabel: string;
  onPremLabel: string;
  tariffUsdPerKwh: number;
  awsInstanceCount: number;
  awsMonthlyUsd: number;
  aws36mUsd: number;
  onPremInitialCapexUsd: number;
  onPremMonthlyPowerUsd: number;
  onPremMonthlyOpexUsd: number;
  onPrem36mUsd: number;
  delta36mUsd: number;
  paybackMonths: number | null;
  awsCostPerMillionTokensUsd: number | null;
  onPremCostPerMillionTokensUsd: number | null;
  curve: MonthlyTcoPoint[];
}

const HOURS_PER_MONTH = 730;

export function evaluateTco(rawInput: TcoInput): TcoEvaluation {
  const awsHw = getHardwareById(rawInput.awsHardwareId);
  const onPremHw = getHardwareById(rawInput.onPremHardwareId);
  const tariff = POWER_TARIFFS[rawInput.tariffRegion];

  const gpuCount = Math.max(1, Math.round(rawInput.gpuCount));
  const utilizationPct = Math.min(100, Math.max(5, rawInput.utilizationPct));
  const pue = Math.min(2.2, Math.max(1.05, rawInput.pue));
  const awsSavingsDiscountPct = Math.min(60, Math.max(0, rawInput.awsSavingsDiscountPct));
  const realizationFactor = Math.min(0.95, Math.max(0.2, rawInput.realizationFactor));

  const input: TcoInput = {
    ...rawInput,
    gpuCount,
    utilizationPct,
    pue,
    awsSavingsDiscountPct,
    realizationFactor,
  };

  // AWS EC2 cost model
  const awsInstanceCount = Math.ceil(gpuCount / awsHw.gpusPerUnit);
  const effectiveAwsHourly =
    input.customAwsHourlyRateUsd ?? awsHw.awsHourlyRatePerInstanceUsd ?? 1.006;
  const activeHoursPerMonth = HOURS_PER_MONTH * (utilizationPct / 100);
  const awsComputeMonthly =
    awsInstanceCount *
    effectiveAwsHourly *
    activeHoursPerMonth *
    (1 - awsSavingsDiscountPct / 100);
  const awsMonthlyUsd = awsComputeMonthly + Math.max(0, input.awsMonthlyStorageUsd);

  // On-Prem CapEx + OpEx model
  const perGpuCapex = input.customOnPremCapexPerGpuUsd ?? onPremHw.onPremCapexPerGpuUsd ?? 2199;
  const nodeCount = Math.ceil(gpuCount / Math.max(1, Math.min(8, onPremHw.gpusPerUnit === 8 ? 8 : 4)));
  const hostCapex = (onPremHw.hostOverheadCapexUsd ?? 1800) * nodeCount;
  const onPremInitialCapexUsd = gpuCount * perGpuCapex + hostCapex;

  // Realistic idle-to-load GPU power curve (18% idle + 72% dynamic utilization)
  const gpuLoadFactor = 0.18 + 0.72 * (utilizationPct / 100);
  const avgPowerWatts =
    gpuCount * onPremHw.tdpPerGpuW * gpuLoadFactor + nodeCount * onPremHw.hostIdlePowerW;
  const monthlyKwh = (avgPowerWatts / 1000) * pue * HOURS_PER_MONTH;
  const onPremMonthlyPowerUsd = monthlyKwh * tariff.usdPerKwh;
  const onPremMonthlyOpexUsd = onPremMonthlyPowerUsd + Math.max(0, input.onPremMonthlyMaintUsd);

  const curve: MonthlyTcoPoint[] = [];
  for (let m = 0; m <= 36; m++) {
    curve.push({
      month: m,
      awsCumulativeUsd: awsMonthlyUsd * m,
      onPremCumulativeUsd: onPremInitialCapexUsd + onPremMonthlyOpexUsd * m,
    });
  }

  const aws36mUsd = curve[36].awsCumulativeUsd;
  const onPrem36mUsd = curve[36].onPremCumulativeUsd;
  const delta36mUsd = aws36mUsd - onPrem36mUsd;

  // Exact analytical payback intersection (where AWS cumulative overtakes On-Prem cumulative)
  const monthlySavings = awsMonthlyUsd - onPremMonthlyOpexUsd;
  let paybackMonths: number | null = null;
  if (monthlySavings > 0) {
    const exactMonth = onPremInitialCapexUsd / monthlySavings;
    if (exactMonth <= 36) {
      paybackMonths = exactMonth;
    }
  }

  // Cost per 1M decode tokens at C=8, 4K context using roofline physics * realizationFactor
  const awsPerf = evaluateScenario({
    id: 'tco-aws',
    name: awsHw.label,
    hardwareId: awsHw.id,
    gpuCount: awsInstanceCount * awsHw.gpusPerUnit,
    modelId: input.modelId,
    weightBits: input.weightBits,
    kvPrecision: 'FP16',
    contextLength: 4096,
    concurrency: 8,
  });
  const onPremPerf = evaluateScenario({
    id: 'tco-onprem',
    name: onPremHw.label,
    hardwareId: onPremHw.id,
    gpuCount,
    modelId: input.modelId,
    weightBits: input.weightBits,
    kvPrecision: 'FP16',
    contextLength: 4096,
    concurrency: 8,
  });

  const activeSecondsPerMonth = activeHoursPerMonth * 3600;
  const awsMonthlyTokensM =
    (awsPerf.decodeTotalTokPerSec * realizationFactor * activeSecondsPerMonth) / 1e6;
  const onPremMonthlyTokensM =
    (onPremPerf.decodeTotalTokPerSec * realizationFactor * activeSecondsPerMonth) / 1e6;

  const awsCostPerMillionTokensUsd =
    awsPerf.fitsInVram && awsMonthlyTokensM > 0 ? awsMonthlyUsd / awsMonthlyTokensM : null;
  const onPremAmortizedMonthlyUsd = onPremInitialCapexUsd / 36 + onPremMonthlyOpexUsd;
  const onPremCostPerMillionTokensUsd =
    onPremPerf.fitsInVram && onPremMonthlyTokensM > 0
      ? onPremAmortizedMonthlyUsd / onPremMonthlyTokensM
      : null;

  return {
    input,
    awsLabel: `${awsInstanceCount}x ${awsHw.instanceType ?? awsHw.label}`,
    onPremLabel: `${gpuCount}x ${onPremHw.gpuModel}`,
    tariffUsdPerKwh: tariff.usdPerKwh,
    awsInstanceCount,
    awsMonthlyUsd,
    aws36mUsd,
    onPremInitialCapexUsd,
    onPremMonthlyPowerUsd,
    onPremMonthlyOpexUsd,
    onPrem36mUsd,
    delta36mUsd,
    paybackMonths,
    awsCostPerMillionTokensUsd,
    onPremCostPerMillionTokensUsd,
    curve,
  };
}

export function exportEngineeringSpecMarkdown(tco: TcoEvaluation): string {
  const model = getModelById(tco.input.modelId);
  const paybackText =
    tco.paybackMonths !== null ? `${tco.paybackMonths.toFixed(1)} months` : '> 36 months (AWS remains lower)';
  return [
    `# Roofline Studio — 36-Month Infrastructure TCO Spec Sheet`,
    ``,
    `- **Scenario**: ${tco.input.label}`,
    `- **Workload Reference**: ${model.name} (${tco.input.weightBits.toFixed(1)} bpw, C=8, 4K context, ${(tco.input.realizationFactor * 100).toFixed(0)}% roofline realization)`,
    `- **Fleet Duty Cycle**: ${tco.input.utilizationPct.toFixed(0)}% utilization | Power Tariff: $${tco.tariffUsdPerKwh.toFixed(3)}/kWh | PUE: ${tco.input.pue.toFixed(2)}`,
    ``,
    `| Metric | Cloud (${tco.awsLabel}) | On-Prem (${tco.onPremLabel}) |`,
    `|---|---:|---:|`,
    `| Upfront CapEx (Month 0) | $0 | $${Math.round(tco.onPremInitialCapexUsd).toLocaleString('en-US')} |`,
    `| Monthly Run-Rate OpEx | $${Math.round(tco.awsMonthlyUsd).toLocaleString('en-US')}/mo | $${Math.round(tco.onPremMonthlyOpexUsd).toLocaleString('en-US')}/mo (Power: $${Math.round(tco.onPremMonthlyPowerUsd).toLocaleString('en-US')}) |`,
    `| 36-Month Cumulative TCO | $${Math.round(tco.aws36mUsd).toLocaleString('en-US')} | $${Math.round(tco.onPrem36mUsd).toLocaleString('en-US')} |`,
    `| Est. Cost / 1M Decode Tokens | ${tco.awsCostPerMillionTokensUsd !== null ? `$${tco.awsCostPerMillionTokensUsd.toFixed(4)}` : 'OOM (does not fit)'} | ${tco.onPremCostPerMillionTokensUsd !== null ? `$${tco.onPremCostPerMillionTokensUsd.toFixed(4)}` : 'OOM (does not fit)'} |`,
    ``,
    `- **Break-Even Payback**: ${paybackText}`,
    `- **36-Month Net Delta (AWS - On-Prem)**: ${tco.delta36mUsd >= 0 ? `+$${Math.round(tco.delta36mUsd).toLocaleString('en-US')} on-prem savings` : `-$${Math.round(Math.abs(tco.delta36mUsd)).toLocaleString('en-US')} cloud savings`}`,
    ``,
    `> Generated locally by Roofline Studio. Cloud hourly rates and CapEx baselines are editable reference parameters.`,
  ].join('\n');
}
