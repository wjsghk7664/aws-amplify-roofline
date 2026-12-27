export type AuditVerdict = 'PASS' | 'WARN' | 'FAIL';
export type FindingSeverity = 'INFO' | 'WARN' | 'CRITICAL' | 'FATAL';
export type AuditInputFormat = 'NVIDIA_SMI_CSV' | 'DMESG_XID' | 'MIXED';

export interface AuditFinding {
  id: string;
  source: 'NVIDIA_SMI' | 'NVRM_XID';
  severity: FindingSeverity;
  code: string;
  title: string;
  detail: string;
  runbook: string;
}

export interface ParsedGpuTelemetry {
  gpuIndex: number;
  name: string;
  powerLimitW: number | null;
  powerDefaultLimitW: number | null;
  powerDrawW: number | null;
  utilizationPct: number | null;
  memoryUsedMiB: number | null;
  memoryTotalMiB: number | null;
  temperatureC: number | null;
  swPowerCap: boolean;
  hwSlowdown: boolean;
  hwThermalSlowdown: boolean;
  hwPowerBrakeSlowdown: boolean;
  pcieGenCurrent: number | null;
  pcieGenMax: number | null;
  pcieWidthCurrent: number | null;
  pcieWidthMax: number | null;
}

export interface HardwareAuditResult {
  inputFormat: AuditInputFormat;
  verdict: AuditVerdict;
  gpuName: string;
  gpus: ParsedGpuTelemetry[];
  findings: AuditFinding[];
  summary: string;
}

interface XidRule {
  code: number;
  severity: FindingSeverity;
  title: string;
  meaning: string;
  runbook: string;
}

export const NVRM_XID_CATALOG: Record<number, XidRule> = {
  13: {
    code: 13,
    severity: 'WARN',
    title: 'Graphics Engine Exception (Xid 13)',
    meaning: 'Illegal instruction, out-of-bounds kernel memory access, or misaligned address in a CUDA kernel.',
    runbook: 'Run workload under `compute-sanitizer --tool memcheck`; verify driver/CUDA toolkit ABI match.',
  },
  31: {
    code: 31,
    severity: 'WARN',
    title: 'GPU Memory Page Fault (Xid 31)',
    meaning: 'Application or kernel accessed an unmapped virtual address in GPU memory.',
    runbook: 'Inspect tensor pointer bounds with `compute-sanitizer`; usually application bug unless paired with Xid 48/79.',
  },
  43: {
    code: 43,
    severity: 'INFO',
    title: 'GPU Stopped Processing (Xid 43)',
    meaning: 'Channel reset following a preceding kernel fault or timeout; secondary symptom.',
    runbook: 'Inspect immediately preceding Xid line in `dmesg -T` to isolate the root fault.',
  },
  45: {
    code: 45,
    severity: 'INFO',
    title: 'Preemptive Cleanup (Xid 45)',
    meaning: 'Driver terminated a hung user process after a prior fault.',
    runbook: 'Confirm clean CUDA context recovery with `nvidia-smi`; investigate root Xid above this entry.',
  },
  48: {
    code: 48,
    severity: 'FATAL',
    title: 'Double-Bit ECC Error (Xid 48)',
    meaning: 'Uncorrectable HBM/GDDR double-bit ECC memory error detected on device.',
    runbook: 'Drain node immediately (`kubectl cordon` / `scontrol update State=DRAIN`); verify retired pages via `nvidia-smi -q -d ECC,RETIRED_PAGES,ROW_REMAPPER`; reset GPU or open RMA if row remapping fails.',
  },
  63: {
    code: 63,
    severity: 'WARN',
    title: 'ECC Page Retirement / Row Remapping Recorded (Xid 63)',
    meaning: 'New bad memory page retired or row remapped; requires GPU reset to take effect.',
    runbook: 'Schedule node drain and cold GPU reset (`nvidia-smi --gpu-reset`); check `Remapping Failure Occurred` flag.',
  },
  64: {
    code: 64,
    severity: 'FATAL',
    title: 'ECC Page Retirement / Row Remapping Failure (Xid 64)',
    meaning: 'Hardware exhausted spare memory rows or failed to retire a faulty HBM page.',
    runbook: 'Disqualify host immediately. Capture `nvidia-bug-report.sh` and initiate vendor RMA / instance replacement.',
  },
  74: {
    code: 74,
    severity: 'CRITICAL',
    title: 'NVLink Error (Xid 74)',
    meaning: 'NVLink fabric link training failure or uncorrectable link packet error between GPUs/NVSwitch.',
    runbook: 'Run `nvidia-smi nvlink -e` and `dcgmi diag -r 2`; drain multi-GPU collective jobs and inspect baseboard/NVSwitch.',
  },
  79: {
    code: 79,
    severity: 'FATAL',
    title: 'GPU Has Fallen Off the Bus (Xid 79)',
    meaning: 'Catastrophic PCIe bus drop caused by power delivery collapse, thermal shutdown, riser fault, or defective GPU.',
    runbook: 'Immediate FAIL & disqualify host. Inspect IPMI/BMC power events, PCIe power cables/riser, and replace instance or hardware.',
  },
  92: {
    code: 92,
    severity: 'CRITICAL',
    title: 'High Single-Bit ECC Error Rate (Xid 92)',
    meaning: 'Elevated correctable ECC rate predicting imminent uncorrectable HBM failure.',
    runbook: 'Taint/drain node proactively; run `dcgmi diag -r 3` memory stress before returning to production.',
  },
  94: {
    code: 94,
    severity: 'CRITICAL',
    title: 'Contained ECC Error (Xid 94)',
    meaning: 'Uncorrectable ECC error contained to the affected process/context without poisoning other tenants.',
    runbook: 'Evict failing workload, inspect `nvidia-smi -q -d ROW_REMAPPER`, and schedule GPU reset.',
  },
  95: {
    code: 95,
    severity: 'FATAL',
    title: 'Uncontained ECC Error (Xid 95)',
    meaning: 'Uncorrectable memory error propagated across contexts; node state is untrusted.',
    runbook: 'Immediate node drain and cold reset (`nvidia-smi --gpu-reset` or host reboot); escalate to RMA if recurring.',
  },
  119: {
    code: 119,
    severity: 'FATAL',
    title: 'GSP RPC Timeout (Xid 119)',
    meaning: 'GPU System Processor firmware stopped responding to host driver RPCs.',
    runbook: 'Drain and cold-reboot host; collect `nvidia-bug-report.sh` and check NVIDIA driver / firmware errata.',
  },
  120: {
    code: 120,
    severity: 'FATAL',
    title: 'GSP Error (Xid 120)',
    meaning: 'Unrecoverable internal exception reported by the GPU System Processor firmware.',
    runbook: 'Drain host immediately; update driver/VBIOS or replace instance if reproducible.',
  },
};

const KNOWN_RATED_TDP_W: Array<{ pattern: RegExp; tdpW: number; label: string }> = [
  { pattern: /RTX\s*5090/i, tdpW: 575, label: 'RTX 5090' },
  { pattern: /RTX\s*4090/i, tdpW: 450, label: 'RTX 4090' },
  { pattern: /RTX\s*3090/i, tdpW: 350, label: 'RTX 3090' },
  { pattern: /RTX\s*3080/i, tdpW: 320, label: 'RTX 3080' },
  { pattern: /H100.*SXM/i, tdpW: 700, label: 'H100 SXM' },
  { pattern: /B200/i, tdpW: 1000, label: 'B200' },
  { pattern: /A100.*SXM/i, tdpW: 400, label: 'A100 SXM' },
  { pattern: /A100.*PCIE/i, tdpW: 250, label: 'A100 PCIe' },
  { pattern: /V100.*SXM/i, tdpW: 300, label: 'V100 SXM2' },
  { pattern: /A10G/i, tdpW: 300, label: 'A10G' },
  { pattern: /\bL4\b/i, tdpW: 72, label: 'L4' },
];

function parseNumericField(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || /\[N\/A\]|N\/A|Not Supported/i.test(cleaned)) return null;
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : null;
}

function parseActiveFlag(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === 'active' || v === 'true' || v === '1' || v === 'yes';
}

function splitCsvLine(line: string): string[] {
  return line.split(',').map((s) => s.trim());
}

function matchRatedTdp(gpuName: string): { tdpW: number; label: string } | null {
  for (const entry of KNOWN_RATED_TDP_W) {
    if (entry.pattern.test(gpuName)) return { tdpW: entry.tdpW, label: entry.label };
  }
  return null;
}

const DEFAULT_POSITIONAL_COLUMNS = [
  'name',
  'power.limit',
  'power.default_limit',
  'power.draw',
  'utilization.gpu',
  'memory.used',
  'memory.total',
  'temperature.gpu',
  'clocks_event_reasons.sw_power_cap',
  'clocks_event_reasons.hw_slowdown',
  'clocks_event_reasons.hw_thermal_slowdown',
  'clocks_event_reasons.hw_power_brake_slowdown',
  'pcie.link.gen.current',
  'pcie.link.gen.max',
  'pcie.link.width.current',
  'pcie.link.width.max',
];

function normalizeHeaderKey(rawHeader: string): string {
  const h = rawHeader.toLowerCase().replace(/\s*\[[^\]]*\]/g, '').trim();
  if (h === 'name' || h.includes('gpu_name')) return 'name';
  if (h.includes('power.default_limit') || h.includes('default_limit')) return 'power.default_limit';
  if (h.includes('power.limit')) return 'power.limit';
  if (h.includes('power.draw')) return 'power.draw';
  if (h.includes('utilization.gpu')) return 'utilization.gpu';
  if (h.includes('memory.used')) return 'memory.used';
  if (h.includes('memory.total')) return 'memory.total';
  if (h.includes('temperature.gpu')) return 'temperature.gpu';
  if (h.includes('sw_power_cap')) return 'clocks_event_reasons.sw_power_cap';
  if (h.includes('hw_thermal_slowdown')) return 'clocks_event_reasons.hw_thermal_slowdown';
  if (h.includes('hw_power_brake_slowdown')) return 'clocks_event_reasons.hw_power_brake_slowdown';
  if (h.includes('hw_slowdown')) return 'clocks_event_reasons.hw_slowdown';
  if (h.includes('pcie.link.gen.max')) return 'pcie.link.gen.max';
  if (h.includes('pcie.link.gen.current')) return 'pcie.link.gen.current';
  if (h.includes('pcie.link.width.max')) return 'pcie.link.width.max';
  if (h.includes('pcie.link.width.current')) return 'pcie.link.width.current';
  return h;
}

export function analyzeHardwareLogs(rawInput: string): HardwareAuditResult {
  const text = rawInput.trim();
  if (!text) {
    return {
      inputFormat: 'NVIDIA_SMI_CSV',
      verdict: 'WARN',
      gpuName: 'No telemetry supplied',
      gpus: [],
      findings: [
        {
          id: 'empty-input',
          source: 'NVIDIA_SMI',
          severity: 'WARN',
          code: 'EMPTY_LOG',
          title: 'No Telemetry or dmesg Input Provided',
          detail: 'Paste output from `nvidia-smi --query-gpu=... --format=csv` or `dmesg | grep -i NVRM`.',
          runbook: 'Load one of the built-in telemetry presets or paste live host diagnostics.',
        },
      ],
      summary: 'Empty input — supply nvidia-smi CSV or dmesg NVRM Xid logs.',
    };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const xidRegex = /(?:NVRM:\s*)?Xid\s*\(PCI:([^)]+)\):\s*(\d+)(?:,\s*(.*))?/i;
  const xidLines: Array<{ pci: string; code: number; rest: string; raw: string }> = [];
  const csvCandidateLines: string[] = [];

  for (const line of lines) {
    const m = line.match(xidRegex);
    if (m) {
      xidLines.push({
        pci: m[1].trim(),
        code: Number.parseInt(m[2], 10),
        rest: (m[3] ?? '').trim(),
        raw: line,
      });
    } else if (line.includes(',')) {
      csvCandidateLines.push(line);
    }
  }

  const findings: AuditFinding[] = [];
  const gpus: ParsedGpuTelemetry[] = [];

  // Parse nvidia-smi CSV rows
  if (csvCandidateLines.length > 0) {
    let headerKeys = DEFAULT_POSITIONAL_COLUMNS;
    let startIdx = 0;

    const firstRowTokens = splitCsvLine(csvCandidateLines[0]);
    const looksLikeHeader =
      firstRowTokens.some((t) => /power\.limit|temperature\.gpu|pcie\.link|utilization\.gpu|^name$/i.test(t));

    if (looksLikeHeader) {
      headerKeys = firstRowTokens.map(normalizeHeaderKey);
      startIdx = 1;
    }

    for (let i = startIdx; i < csvCandidateLines.length; i++) {
      const cells = splitCsvLine(csvCandidateLines[i]);
      if (cells.length < 3) continue;

      const rowMap: Record<string, string> = {};
      for (let c = 0; c < Math.min(headerKeys.length, cells.length); c++) {
        rowMap[headerKeys[c]] = cells[c];
      }

      const gpu: ParsedGpuTelemetry = {
        gpuIndex: gpus.length,
        name: rowMap['name'] || `GPU ${gpus.length}`,
        powerLimitW: parseNumericField(rowMap['power.limit']),
        powerDefaultLimitW: parseNumericField(rowMap['power.default_limit']),
        powerDrawW: parseNumericField(rowMap['power.draw']),
        utilizationPct: parseNumericField(rowMap['utilization.gpu']),
        memoryUsedMiB: parseNumericField(rowMap['memory.used']),
        memoryTotalMiB: parseNumericField(rowMap['memory.total']),
        temperatureC: parseNumericField(rowMap['temperature.gpu']),
        swPowerCap: parseActiveFlag(rowMap['clocks_event_reasons.sw_power_cap']),
        hwSlowdown: parseActiveFlag(rowMap['clocks_event_reasons.hw_slowdown']),
        hwThermalSlowdown: parseActiveFlag(rowMap['clocks_event_reasons.hw_thermal_slowdown']),
        hwPowerBrakeSlowdown: parseActiveFlag(rowMap['clocks_event_reasons.hw_power_brake_slowdown']),
        pcieGenCurrent: parseNumericField(rowMap['pcie.link.gen.current']),
        pcieGenMax: parseNumericField(rowMap['pcie.link.gen.max']),
        pcieWidthCurrent: parseNumericField(rowMap['pcie.link.width.current']),
        pcieWidthMax: parseNumericField(rowMap['pcie.link.width.max']),
      };
      gpus.push(gpu);

      const prefix = `GPU ${gpu.gpuIndex} (${gpu.name})`;
      const rated = matchRatedTdp(gpu.name);

      // Gate 1: Power limit below default or rated TDP
      if (gpu.powerLimitW !== null && gpu.powerDefaultLimitW !== null && gpu.powerLimitW < gpu.powerDefaultLimitW - 1) {
        findings.push({
          id: `gpu-${gpu.gpuIndex}-power-cap`,
          source: 'NVIDIA_SMI',
          severity: 'FATAL',
          code: 'POWER_LIMIT_CAPPED',
          title: `${prefix}: Power Limit Below Default TDP`,
          detail: `Configured power.limit is ${gpu.powerLimitW.toFixed(1)} W vs default ${gpu.powerDefaultLimitW.toFixed(1)} W (${(((gpu.powerDefaultLimitW - gpu.powerLimitW) / gpu.powerDefaultLimitW) * 100).toFixed(1)}% below spec).`,
          runbook: `Attempt \`sudo nvidia-smi -i ${gpu.gpuIndex} -pl ${Math.round(gpu.powerDefaultLimitW)}\`; if permission denied on a rented host, disqualify and replace the instance.`,
        });
      } else if (gpu.powerLimitW !== null && rated && gpu.powerLimitW < rated.tdpW - 5) {
        findings.push({
          id: `gpu-${gpu.gpuIndex}-rated-tdp`,
          source: 'NVIDIA_SMI',
          severity: 'FATAL',
          code: 'BELOW_RATED_TDP',
          title: `${prefix}: Power Cap Below Rated ${rated.label} TDP`,
          detail: `Observed limit ${gpu.powerLimitW.toFixed(1)} W is below rated ${rated.tdpW} W specification.`,
          runbook: 'Restore rated TDP via `nvidia-smi -pl` or reject under-provisioned cloud host before downloading models.',
        });
      }

      // Gate 2: Active throttle/slowdown flags
      const activeFlags: string[] = [];
      if (gpu.swPowerCap) activeFlags.push('sw_power_cap');
      if (gpu.hwSlowdown) activeFlags.push('hw_slowdown');
      if (gpu.hwThermalSlowdown) activeFlags.push('hw_thermal_slowdown');
      if (gpu.hwPowerBrakeSlowdown) activeFlags.push('hw_power_brake_slowdown');

      if (activeFlags.length > 0) {
        findings.push({
          id: `gpu-${gpu.gpuIndex}-throttle-flags`,
          source: 'NVIDIA_SMI',
          severity: 'FATAL',
          code: 'ACTIVE_THROTTLE_FLAG',
          title: `${prefix}: Active Clock Slowdown Flags (${activeFlags.join(', ')})`,
          detail: `Hardware/software slowdown flags active at snapshot time (${gpu.temperatureC ?? 'N/A'} C, ${gpu.powerDrawW ?? 'N/A'} W draw).`,
          runbook: 'Inspect cooling airflow, PSU rail stability, and `nvidia-smi -q -d PERFORMANCE`; do not run latency-sensitive workloads on throttled silicon.',
        });
      }

      // Gate 3: Idle power / background tenant anomaly
      if (gpu.utilizationPct !== null && gpu.utilizationPct <= 5 && gpu.powerDrawW !== null && gpu.powerDrawW >= 100) {
        findings.push({
          id: `gpu-${gpu.gpuIndex}-idle-power`,
          source: 'NVIDIA_SMI',
          severity: 'CRITICAL',
          code: 'IDLE_POWER_ANOMALY',
          title: `${prefix}: Abnormal Idle Power Draw`,
          detail: `GPU reports ${gpu.utilizationPct.toFixed(0)}% utilization yet draws ${gpu.powerDrawW.toFixed(1)} W (>= 100 W threshold).`,
          runbook: 'Check for hidden processes or stuck P0 persistence state via `nvidia-smi --query-compute-apps=pid,used_memory --format=csv`.',
        });
      }

      // Gate 4: Temperature
      if (gpu.temperatureC !== null) {
        if (gpu.temperatureC >= 85) {
          findings.push({
            id: `gpu-${gpu.gpuIndex}-temp-crit`,
            source: 'NVIDIA_SMI',
            severity: 'CRITICAL',
            code: 'THERMAL_CRITICAL',
            title: `${prefix}: Critical GPU Temperature (${gpu.temperatureC.toFixed(0)} C)`,
            detail: 'Silicon is at or above thermal slowdown envelope (>= 85 C).',
            runbook: 'Verify fan curve / liquid cooling loop and rack intake temperature immediately.',
          });
        } else if (gpu.temperatureC >= 78) {
          findings.push({
            id: `gpu-${gpu.gpuIndex}-temp-warn`,
            source: 'NVIDIA_SMI',
            severity: 'WARN',
            code: 'THERMAL_ELEVATED',
            title: `${prefix}: Elevated GPU Temperature (${gpu.temperatureC.toFixed(0)} C)`,
            detail: 'Approaching sustained thermal throttle threshold.',
            runbook: 'Monitor under sustained GEMM load with `nvidia-smi dmon -s ptc`.',
          });
        }
      }

      // Gate 5: PCIe link width / generation degradation
      if (gpu.pcieWidthCurrent !== null && gpu.pcieWidthMax !== null && gpu.pcieWidthCurrent < gpu.pcieWidthMax) {
        findings.push({
          id: `gpu-${gpu.gpuIndex}-pcie-width`,
          source: 'NVIDIA_SMI',
          severity: 'FATAL',
          code: 'PCIE_WIDTH_DEGRADED',
          title: `${prefix}: PCIe Link Width Degraded (x${gpu.pcieWidthCurrent} vs x${gpu.pcieWidthMax})`,
          detail: `Card trained at x${gpu.pcieWidthCurrent} instead of x${gpu.pcieWidthMax}, cutting host-to-device bandwidth by ${(((gpu.pcieWidthMax - gpu.pcieWidthCurrent) / gpu.pcieWidthMax) * 100).toFixed(0)}%.`,
          runbook: 'Check BIOS bifurcation / riser seating; verify under load with pinned H2D/D2H bandwidth probe.',
        });
      }

      if (gpu.pcieGenCurrent !== null && gpu.pcieGenMax !== null && gpu.pcieGenCurrent < gpu.pcieGenMax) {
        const isIdleDownclock = gpu.utilizationPct !== null && gpu.utilizationPct <= 5;
        findings.push({
          id: `gpu-${gpu.gpuIndex}-pcie-gen`,
          source: 'NVIDIA_SMI',
          severity: isIdleDownclock ? 'INFO' : 'CRITICAL',
          code: 'PCIE_GEN_DOWNGRADED',
          title: `${prefix}: PCIe Link Gen${gpu.pcieGenCurrent} (Max Gen${gpu.pcieGenMax})`,
          detail: isIdleDownclock
            ? `Currently at Gen${gpu.pcieGenCurrent} while idle (${gpu.utilizationPct}% util); ASPM power saving can downclock idle links.`
            : `Running at Gen${gpu.pcieGenCurrent} under active load (${gpu.utilizationPct ?? '?'}% util) instead of Gen${gpu.pcieGenMax}.`,
          runbook: isIdleDownclock
            ? 'Re-check `pcie.link.gen.current` during a 512 MB pinned H2D/D2H transfer to confirm Gen escalation.'
            : 'Verify motherboard slot generation, riser cable rating, and PCIe ASPM settings.',
        });
      }
    }
  }

  // Parse NVRM Xid entries
  for (let i = 0; i < xidLines.length; i++) {
    const x = xidLines[i];
    const rule = NVRM_XID_CATALOG[x.code];
    if (rule) {
      findings.push({
        id: `xid-${x.code}-${i}`,
        source: 'NVRM_XID',
        severity: rule.severity,
        code: `XID_${x.code}`,
        title: `${rule.title} [PCI:${x.pci}]`,
        detail: `${rule.meaning}${x.rest ? ` Raw: ${x.rest}` : ''}`,
        runbook: rule.runbook,
      });
    } else {
      findings.push({
        id: `xid-${x.code}-${i}`,
        source: 'NVRM_XID',
        severity: 'WARN',
        code: `XID_${x.code}`,
        title: `NVRM Xid ${x.code} [PCI:${x.pci}]`,
        detail: `Unclassified NVIDIA kernel Xid event.${x.rest ? ` Raw: ${x.rest}` : ''}`,
        runbook: 'Cross-reference NVIDIA Xid documentation and run `dcgmi diag -r 2` on the affected PCI address.',
      });
    }
  }

  const inputFormat: AuditInputFormat =
    gpus.length > 0 && xidLines.length > 0
      ? 'MIXED'
      : xidLines.length > 0
        ? 'DMESG_XID'
        : 'NVIDIA_SMI_CSV';

  const hasFatalOrCritical = findings.some((f) => f.severity === 'FATAL' || f.severity === 'CRITICAL');
  const hasWarn = findings.some((f) => f.severity === 'WARN');
  const verdict: AuditVerdict = hasFatalOrCritical ? 'FAIL' : hasWarn ? 'WARN' : 'PASS';

  const gpuName =
    gpus.length > 0
      ? gpus.length === 1
        ? gpus[0].name
        : `${gpus.length}x ${gpus[0].name}`
      : xidLines.length > 0
        ? `PCI:${xidLines[0].pci} (${xidLines.length} Xid event${xidLines.length > 1 ? 's' : ''})`
        : 'Unparsed telemetry';

  let summary = '';
  if (verdict === 'PASS') {
    summary = `PASS — ${gpus.length} GPU(s) verified within rated TDP, thermal envelope, and PCIe lane width with zero fatal faults.`;
  } else if (verdict === 'WARN') {
    summary = `WARN — ${findings.length} advisory finding(s) detected; verify before full-scale production rollout.`;
  } else {
    const criticalCount = findings.filter((f) => f.severity === 'FATAL' || f.severity === 'CRITICAL').length;
    summary = `FAIL — ${criticalCount} disqualifying hardware/link fault(s) detected. Do not deploy workloads to this node.`;
  }

  return {
    inputFormat,
    verdict,
    gpuName,
    gpus,
    findings,
    summary,
  };
}

export const FORENSICS_SAMPLES = {
  healthyH100: {
    label: 'Healthy 2x H100 SXM5 (PASS)',
    hostLabel: 'p5-prod-us-east-01',
    payload: `name, power.limit [W], power.default_limit [W], power.draw [W], utilization.gpu [%], memory.used [MiB], memory.total [MiB], temperature.gpu, clocks_event_reasons.sw_power_cap, clocks_event_reasons.hw_slowdown, clocks_event_reasons.hw_thermal_slowdown, clocks_event_reasons.hw_power_brake_slowdown, pcie.link.gen.current, pcie.link.gen.max, pcie.link.width.current, pcie.link.width.max
NVIDIA H100 80GB HBM3, 700.00 W, 700.00 W, 68.40 W, 0 %, 4 MiB, 81559 MiB, 33, Not Active, Not Active, Not Active, Not Active, 5, 5, 16, 16
NVIDIA H100 80GB HBM3, 700.00 W, 700.00 W, 71.10 W, 0 %, 4 MiB, 81559 MiB, 34, Not Active, Not Active, Not Active, Not Active, 5, 5, 16, 16`,
  },
  throttledCloud5090: {
    label: 'Power-Capped & x8 Degraded RTX 5090 (FAIL)',
    hostLabel: 'rented-node-4418',
    payload: `name, power.limit [W], power.default_limit [W], power.draw [W], utilization.gpu [%], memory.used [MiB], memory.total [MiB], temperature.gpu, clocks_event_reasons.sw_power_cap, clocks_event_reasons.hw_slowdown, clocks_event_reasons.hw_thermal_slowdown, clocks_event_reasons.hw_power_brake_slowdown, pcie.link.gen.current, pcie.link.gen.max, pcie.link.width.current, pcie.link.width.max
NVIDIA GeForce RTX 5090, 420.00 W, 575.00 W, 418.20 W, 94 %, 28412 MiB, 32607 MiB, 86, Active, Active, Active, Not Active, 4, 5, 8, 16`,
  },
  dmesgXid79And48: {
    label: 'Linux dmesg NVRM Xid 48 + Xid 79 (FATAL)',
    hostLabel: 'hgx-rack04-node11',
    payload: `[84210.112944] NVRM: Xid (PCI:0000:3b:00): 48, pid=19402, name=worker_rank3, An uncorrectable double bit error (DBE) has been detected on GPU in the framebuffer at partition 3, subpartition 1.
[84210.488210] NVRM: Xid (PCI:0000:3b:00): 64, pid=19402, name=worker_rank3, Row remapper failed to remap faulty HBM bank.
[84215.901233] NVRM: Xid (PCI:0000:3b:00): 79, pid='<unknown>', name=<unknown>, GPU has fallen off the bus.`,
  },
};
