import { describe, expect, it } from 'vitest';
import { evaluateTco, exportEngineeringSpecMarkdown } from '../lib/tcoEngine';

describe('tcoEngine 36-month AWS vs on-prem economics', () => {
  it('calculates exact cumulative curves and analytical payback month', () => {
    const res = evaluateTco({
      label: '4x g5 vs 4x RTX 5090',
      awsHardwareId: 'aws-g5-xlarge',
      onPremHardwareId: 'onprem-rtx-5090',
      gpuCount: 4,
      utilizationPct: 75,
      tariffRegion: 'US_INDUSTRIAL',
      pue: 1.3,
      awsSavingsDiscountPct: 0,
      awsMonthlyStorageUsd: 100,
      onPremMonthlyMaintUsd: 100,
      modelId: 'qwen-2.5-32b',
      weightBits: 4.5,
      realizationFactor: 0.65,
    });

    expect(res.curve).toHaveLength(37); // Month 0..36
    expect(res.curve[0].awsCumulativeUsd).toBe(0);
    expect(res.curve[0].onPremCumulativeUsd).toBe(res.onPremInitialCapexUsd);
    expect(res.paybackMonths).not.toBeNull();
    expect(res.paybackMonths!).toBeGreaterThan(2);
    expect(res.paybackMonths!).toBeLessThan(12);
    expect(res.aws36mUsd).toBeGreaterThan(res.onPrem36mUsd);
    expect(res.awsCostPerMillionTokensUsd).not.toBeNull();
    expect(res.onPremCostPerMillionTokensUsd).not.toBeNull();
  });

  it('reflects higher EU electricity tariff in monthly on-prem OpEx', () => {
    const base = {
      label: 'Tariff sensitivity',
      awsHardwareId: 'aws-g5-xlarge',
      onPremHardwareId: 'onprem-rtx-5090',
      gpuCount: 2,
      utilizationPct: 80,
      pue: 1.35,
      awsSavingsDiscountPct: 15,
      awsMonthlyStorageUsd: 50,
      onPremMonthlyMaintUsd: 100,
      modelId: 'llama-3.1-8b',
      weightBits: 4.5,
      realizationFactor: 0.65,
    };

    const us = evaluateTco({ ...base, tariffRegion: 'US_INDUSTRIAL' });
    const eu = evaluateTco({ ...base, tariffRegion: 'EU_AVG' });
    const kr = evaluateTco({ ...base, tariffRegion: 'KR_KEPCO' });

    expect(eu.onPremMonthlyPowerUsd).toBeGreaterThan(kr.onPremMonthlyPowerUsd);
    expect(kr.onPremMonthlyPowerUsd).toBeGreaterThan(us.onPremMonthlyPowerUsd);
  });

  it('exports a clean Markdown engineering spec sheet', () => {
    const res = evaluateTco({
      label: 'Export Test',
      awsHardwareId: 'aws-g6-xlarge',
      onPremHardwareId: 'onprem-rtx-4090',
      gpuCount: 1,
      utilizationPct: 60,
      tariffRegion: 'KR_KEPCO',
      pue: 1.4,
      awsSavingsDiscountPct: 10,
      awsMonthlyStorageUsd: 40,
      onPremMonthlyMaintUsd: 40,
      modelId: 'llama-3.1-8b',
      weightBits: 4.5,
      realizationFactor: 0.65,
    });
    const md = exportEngineeringSpecMarkdown(res);
    expect(md).toContain('# Roofline Studio — 36-Month Infrastructure TCO Spec Sheet');
    expect(md).toContain('Export Test');
    expect(md).toContain('Break-Even Payback');
  });
});
