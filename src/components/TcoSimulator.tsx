import { useMemo, useState } from 'react';
import {
  HARDWARE_CATALOG,
  MODEL_PRESETS,
  POWER_TARIFFS,
  type TariffRegion,
} from '../lib/hardwareCatalog';
import {
  type TcoInput,
  evaluateTco,
  exportEngineeringSpecMarkdown,
} from '../lib/tcoEngine';

const DEFAULT_TCO: TcoInput = {
  label: 'Production 32B Inference Fleet (4-GPU)',
  awsHardwareId: 'aws-g5-xlarge',
  onPremHardwareId: 'onprem-rtx-5090',
  gpuCount: 4,
  utilizationPct: 65,
  tariffRegion: 'US_INDUSTRIAL',
  pue: 1.35,
  awsSavingsDiscountPct: 20,
  awsMonthlyStorageUsd: 120,
  onPremMonthlyMaintUsd: 150,
  modelId: 'qwen-2.5-32b',
  weightBits: 4.5,
  realizationFactor: 0.65,
};

const W = 680;
const H = 270;
const PAD = { top: 24, right: 98, bottom: 38, left: 64 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1000) return `$${Math.round(v).toLocaleString('en-US')}`;
  return `$${v.toFixed(0)}`;
}

export function TcoSimulator() {
  const [input, setInput] = useState<TcoInput>(DEFAULT_TCO);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const evaluation = useMemo(() => evaluateTco(input), [input]);

  const awsOptions = HARDWARE_CATALOG.filter((h) => h.platform === 'AWS_EC2');
  const onPremOptions = HARDWARE_CATALOG.filter((h) => h.platform === 'ON_PREM');

  const maxY = Math.max(evaluation.aws36mUsd, evaluation.onPrem36mUsd, 1000) * 1.1;
  const xForMonth = (m: number) => PAD.left + (m / 36) * PLOT_W;
  const yForUsd = (usd: number) => PAD.top + PLOT_H - (usd / maxY) * PLOT_H;

  const awsPoints = evaluation.curve
    .map((p) => `${xForMonth(p.month).toFixed(1)},${yForUsd(p.awsCumulativeUsd).toFixed(1)}`)
    .join(' ');
  const onPremPoints = evaluation.curve
    .map((p) => `${xForMonth(p.month).toFixed(1)},${yForUsd(p.onPremCumulativeUsd).toFixed(1)}`)
    .join(' ');

  const paybackX =
    evaluation.paybackMonths !== null ? xForMonth(evaluation.paybackMonths) : null;
  const paybackUsd =
    evaluation.paybackMonths !== null
      ? evaluation.awsMonthlyUsd * evaluation.paybackMonths
      : null;
  const paybackY = paybackUsd !== null ? yForUsd(paybackUsd) : null;

  const handleCopyMarkdown = async () => {
    const md = exportEngineeringSpecMarkdown(evaluation);
    try {
      await navigator.clipboard.writeText(md);
      setExportStatus('Copied Markdown engineering spec sheet to clipboard.');
    } catch {
      setExportStatus('Clipboard unavailable — use Download MD below.');
    }
    setTimeout(() => setExportStatus(null), 2600);
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportStatus(`Downloaded ${filename}`);
    setTimeout(() => setExportStatus(null), 2600);
  };

  return (
    <div className="asymmetric-grid">
      {/* LEFT 60%: TCO BREAK-EVEN CURVE & SPEC EXPORT */}
      <section className="matrix-pane">
        <div className="pane-header">
          <h2 className="pane-title">
            <span className="coord-prefix">03 //</span>
            36-Month TCO &amp; Payback Break-Even Curve
          </h2>
          <span className="badge badge-accent">
            {evaluation.paybackMonths !== null
              ? `PAYBACK: ${evaluation.paybackMonths.toFixed(1)} MO`
              : 'PAYBACK > 36 MO'}
          </span>
        </div>

        <div className="telemetry-matrix">
          <div className="telemetry-cell">
            <div className="telemetry-label">AWS 36-Mo Cumulative</div>
            <div className="telemetry-value">{fmtUsd(evaluation.aws36mUsd)}</div>
            <div className="telemetry-sub">{fmtUsd(evaluation.awsMonthlyUsd)}/mo</div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">On-Prem 36-Mo Total</div>
            <div className="telemetry-value">{fmtUsd(evaluation.onPrem36mUsd)}</div>
            <div className="telemetry-sub">
              CapEx {fmtUsd(evaluation.onPremInitialCapexUsd)} + {fmtUsd(evaluation.onPremMonthlyOpexUsd)}/mo
            </div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">36-Mo Net Delta</div>
            <div
              className="telemetry-value"
              style={{ color: evaluation.delta36mUsd >= 0 ? 'var(--ok)' : 'var(--blue-side)' }}
            >
              {evaluation.delta36mUsd >= 0
                ? `+${fmtUsd(evaluation.delta36mUsd)}`
                : `-${fmtUsd(Math.abs(evaluation.delta36mUsd))}`}
            </div>
            <div className="telemetry-sub">
              {evaluation.delta36mUsd >= 0 ? 'On-prem savings' : 'AWS cloud savings'}
            </div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">Est. Cost / 1M Tok</div>
            <div className="telemetry-value" style={{ fontSize: 14 }}>
              {evaluation.onPremCostPerMillionTokensUsd !== null
                ? `$${evaluation.onPremCostPerMillionTokensUsd.toFixed(3)}`
                : 'OOM'}
            </div>
            <div className="telemetry-sub">
              AWS:{' '}
              {evaluation.awsCostPerMillionTokensUsd !== null
                ? `$${evaluation.awsCostPerMillionTokensUsd.toFixed(3)}`
                : 'OOM'}
            </div>
          </div>
        </div>

        {/* Tufte SVG 36-Month Cumulative Payback Chart */}
        <div className="chart-well">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            role="img"
            aria-label="36-Month Cumulative TCO Break-Even Chart"
            style={{ display: 'block' }}
          >
            {[0, 6, 12, 18, 24, 30, 36].map((m) => {
              const x = xForMonth(m);
              return (
                <g key={`m-${m}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={PAD.top}
                    y2={PAD.top + PLOT_H}
                    stroke="var(--hairline)"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={PAD.top + PLOT_H + 16}
                    textAnchor="middle"
                    fill="var(--ink-3)"
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    M{m}
                  </text>
                </g>
              );
            })}

            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = maxY * frac;
              const y = yForUsd(val);
              return (
                <g key={`y-${frac}`}>
                  <line
                    x1={PAD.left}
                    x2={PAD.left + PLOT_W}
                    y1={y}
                    y2={y}
                    stroke="var(--hairline)"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--ink-3)"
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    {fmtUsd(val)}
                  </text>
                </g>
              );
            })}

            <line
              x1={PAD.left}
              x2={PAD.left}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--hairline-strong)"
              strokeWidth="1"
            />
            <line
              x1={PAD.left}
              x2={PAD.left + PLOT_W}
              y1={PAD.top + PLOT_H}
              y2={PAD.top + PLOT_H}
              stroke="var(--hairline-strong)"
              strokeWidth="1"
            />

            {/* AWS EC2 cumulative curve */}
            <polyline fill="none" stroke="var(--accent)" strokeWidth="2.2" points={awsPoints} />
            <text
              x={PAD.left + PLOT_W + 6}
              y={yForUsd(evaluation.aws36mUsd) + 3}
              fill="var(--accent)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-mono)"
            >
              AWS {fmtUsd(evaluation.aws36mUsd)}
            </text>

            {/* On-Prem cumulative curve */}
            <polyline fill="none" stroke="var(--ink-1)" strokeWidth="2.2" points={onPremPoints} />
            <text
              x={PAD.left + PLOT_W + 6}
              y={yForUsd(evaluation.onPrem36mUsd) + 3}
              fill="var(--ink-1)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-mono)"
            >
              PREM {fmtUsd(evaluation.onPrem36mUsd)}
            </text>

            {/* Exact Payback Break-Even Marker */}
            {paybackX !== null && paybackY !== null && evaluation.paybackMonths !== null && (
              <>
                <line
                  x1={paybackX}
                  x2={paybackX}
                  y1={paybackY}
                  y2={PAD.top + PLOT_H}
                  stroke="var(--ok)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={paybackX}
                  cy={paybackY}
                  r="5"
                  fill="var(--ok)"
                  stroke="var(--surface-0)"
                  strokeWidth="1.5"
                />
                <text
                  x={Math.min(paybackX + 7, PAD.left + PLOT_W - 115)}
                  y={Math.max(paybackY - 8, PAD.top + 12)}
                  fill="var(--ok)"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  BREAK-EVEN M{evaluation.paybackMonths.toFixed(1)}
                </text>
              </>
            )}

            <text
              x={PAD.left + PLOT_W / 2}
              y={H - 6}
              textAnchor="middle"
              fill="var(--ink-2)"
              fontSize="10.5"
              fontFamily="var(--font-mono)"
            >
              DEPLOYMENT HORIZON (MONTHS 0..36)
            </text>
          </svg>
          <div className="chart-caption atelier-tabular">
            <span>AWS: {evaluation.awsLabel} ({input.awsSavingsDiscountPct}% savings discount)</span>
            <span>
              ON-PREM: {evaluation.onPremLabel} · Power {fmtUsd(evaluation.onPremMonthlyPowerUsd)}/mo
              (PUE {input.pue.toFixed(2)})
            </span>
          </div>
        </div>

        {/* Spec Sheet Export Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 16,
            paddingTop: 14,
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-accent" onClick={handleCopyMarkdown}>
              Copy Engineering Spec (MD)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                triggerDownload(
                  'roofline-tco-spec.md',
                  exportEngineeringSpecMarkdown(evaluation),
                  'text/markdown'
                )
              }
            >
              Download .md
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                triggerDownload(
                  'roofline-tco-spec.json',
                  JSON.stringify(evaluation, null, 2),
                  'application/json'
                )
              }
            >
              Download .json
            </button>
          </div>
          {exportStatus && (
            <span className="atelier-tabular" style={{ fontSize: 11.5, color: 'var(--ok)' }}>
              {exportStatus}
            </span>
          )}
        </div>
      </section>

      {/* RIGHT 40%: TCO PARAMETERS */}
      <aside className="matrix-pane recessed">
        <div className="pane-header">
          <h3 className="pane-title">
            <span className="coord-prefix">ECON //</span>
            TCO &amp; Tariff Inputs
          </h3>
          <button type="button" className="btn btn-ghost" onClick={() => setInput(DEFAULT_TCO)}>
            Reset
          </button>
        </div>

        <div className="form-grid">
          <label className="field full">
            <span className="field-label">AWS EC2 Instance Baseline</span>
            <select
              className="select"
              value={input.awsHardwareId}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  awsHardwareId: e.target.value,
                  customAwsHourlyRateUsd: undefined,
                }))
              }
            >
              {awsOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label} (${h.awsHourlyRatePerInstanceUsd}/hr ref)
                </option>
              ))}
            </select>
          </label>

          <label className="field full">
            <span className="field-label">On-Prem GPU Baseline</span>
            <select
              className="select"
              value={input.onPremHardwareId}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  onPremHardwareId: e.target.value,
                  customOnPremCapexPerGpuUsd: undefined,
                }))
              }
            >
              {onPremOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label} (~${h.onPremCapexPerGpuUsd?.toLocaleString('en-US')}/GPU)
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              <span>Target Fleet GPUs</span>
              <span className="atelier-tabular">{input.gpuCount}x</span>
            </span>
            <select
              className="select"
              value={input.gpuCount}
              onChange={(e) => setInput((p) => ({ ...p, gpuCount: Number(e.target.value) }))}
            >
              {[1, 2, 4, 8, 16].map((n) => (
                <option key={n} value={n}>
                  {n} GPU{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              <span>AWS Savings Discount</span>
              <span className="atelier-tabular">{input.awsSavingsDiscountPct}%</span>
            </span>
            <input
              className="input atelier-tabular"
              type="number"
              min={0}
              max={60}
              value={input.awsSavingsDiscountPct}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  awsSavingsDiscountPct: Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                }))
              }
            />
          </label>

          <label className="field full">
            <span className="field-label">
              <span>Fleet Utilization Duty Cycle</span>
              <span className="atelier-tabular">{input.utilizationPct.toFixed(0)}%</span>
            </span>
            <input
              className="range-input"
              type="range"
              min={10}
              max={100}
              step={5}
              value={input.utilizationPct}
              onChange={(e) => setInput((p) => ({ ...p, utilizationPct: Number(e.target.value) }))}
            />
          </label>

          <label className="field full">
            <span className="field-label">Power Tariff Region</span>
            <select
              className="select"
              value={input.tariffRegion}
              onChange={(e) =>
                setInput((p) => ({ ...p, tariffRegion: e.target.value as TariffRegion }))
              }
            >
              {(Object.keys(POWER_TARIFFS) as TariffRegion[]).map((key) => (
                <option key={key} value={key}>
                  {POWER_TARIFFS[key].label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              <span>Facility PUE</span>
              <span className="atelier-tabular">{input.pue.toFixed(2)}</span>
            </span>
            <input
              className="range-input"
              type="range"
              min={1.1}
              max={2.0}
              step={0.05}
              value={input.pue}
              onChange={(e) => setInput((p) => ({ ...p, pue: Number(e.target.value) }))}
            />
          </label>

          <label className="field">
            <span className="field-label">
              <span>On-Prem Maint ($/mo)</span>
              <span className="atelier-tabular">${input.onPremMonthlyMaintUsd}</span>
            </span>
            <input
              className="input atelier-tabular"
              type="number"
              min={0}
              step={50}
              value={input.onPremMonthlyMaintUsd}
              onChange={(e) =>
                setInput((p) => ({ ...p, onPremMonthlyMaintUsd: Math.max(0, Number(e.target.value) || 0) }))
              }
            />
          </label>

          <label className="field full">
            <span className="field-label">Reference Workload (Cost / 1M Tokens)</span>
            <select
              className="select"
              value={input.modelId}
              onChange={(e) => setInput((p) => ({ ...p, modelId: e.target.value }))}
            >
              {MODEL_PRESETS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 14, marginBottom: 0 }}>
          Reference rates reflect US-East-1 on-demand pricing and illustrative hardware CapEx; power
          draw scales nonlinearly (`18%` idle + `72%` load factor) with PUE applied.
        </p>
      </aside>
    </div>
  );
}
