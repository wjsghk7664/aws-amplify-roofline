import { describe, expect, it } from 'vitest';
import { FORENSICS_SAMPLES, analyzeHardwareLogs } from '../lib/forensicsParser';

describe('forensicsParser hardware gate & Xid analyzer', () => {
  it('passes clean idle H100 telemetry with zero disqualifying findings', () => {
    const res = analyzeHardwareLogs(FORENSICS_SAMPLES.healthyH100.payload);
    expect(res.verdict).toBe('PASS');
    expect(res.gpus).toHaveLength(2);
    expect(res.findings).toHaveLength(0);
  });

  it('fails power-capped, thermally throttled, x8-degraded RTX 5090 telemetry', () => {
    const res = analyzeHardwareLogs(FORENSICS_SAMPLES.throttledCloud5090.payload);
    expect(res.verdict).toBe('FAIL');
    const codes = res.findings.map((f) => f.code);
    expect(codes).toContain('POWER_LIMIT_CAPPED');
    expect(codes).toContain('ACTIVE_THROTTLE_FLAG');
    expect(codes).toContain('PCIE_WIDTH_DEGRADED');
    expect(codes).toContain('THERMAL_CRITICAL');
  });

  it('decodes dmesg NVRM Xid 48, 64, and 79 with FATAL verdict and concrete runbooks', () => {
    const res = analyzeHardwareLogs(FORENSICS_SAMPLES.dmesgXid79And48.payload);
    expect(res.inputFormat).toBe('DMESG_XID');
    expect(res.verdict).toBe('FAIL');
    const codes = res.findings.map((f) => f.code);
    expect(codes).toEqual(['XID_48', 'XID_64', 'XID_79']);
    expect(res.findings.every((f) => f.runbook.length > 20)).toBe(true);
  });

  it('detects idle power anomaly when GPU util <= 5% and draw >= 100W', () => {
    const csv = `name, power.limit, power.default_limit, power.draw, utilization.gpu, memory.used, memory.total, temperature.gpu, clocks_event_reasons.sw_power_cap, clocks_event_reasons.hw_slowdown, clocks_event_reasons.hw_thermal_slowdown, clocks_event_reasons.hw_power_brake_slowdown, pcie.link.gen.current, pcie.link.gen.max, pcie.link.width.current, pcie.link.width.max
NVIDIA A10G, 300 W, 300 W, 145 W, 0 %, 50 MiB, 24576 MiB, 52, Not Active, Not Active, Not Active, Not Active, 4, 4, 16, 16`;
    const res = analyzeHardwareLogs(csv);
    expect(res.verdict).toBe('FAIL');
    expect(res.findings.some((f) => f.code === 'IDLE_POWER_ANOMALY')).toBe(true);
  });
});
