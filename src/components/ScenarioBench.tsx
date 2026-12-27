import {
  HARDWARE_CATALOG,
  type KvPrecision,
  MODEL_PRESETS,
  getHardwareById,
} from '../lib/hardwareCatalog';
import { type ScenarioEvaluation, type ScenarioInput } from '../lib/rooflineEngine';
import { RooflineChart } from './RooflineChart';
import { VramBar } from './VramBar';

interface ScenarioBenchProps {
  scenarios: ScenarioInput[];
  evaluations: ScenarioEvaluation[];
  activeId: string;
  onSelect: (id: string) => void;
  onUpdate: (updated: ScenarioInput) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}

const CONTEXT_OPTIONS = [2048, 4096, 8192, 16384, 32768, 65536, 131072];
const WEIGHT_BIT_PRESETS = [
  { label: 'FP16 (16.0 bpw)', bits: 16.0 },
  { label: 'INT8 / FP8 (8.0 bpw)', bits: 8.0 },
  { label: 'Q4_K_M / 4.5 bpw', bits: 4.5 },
  { label: 'INT4 / AWQ (4.0 bpw)', bits: 4.0 },
  { label: '3-bit Quant (3.2 bpw)', bits: 3.2 },
  { label: '2.5-bit Quant (2.5 bpw)', bits: 2.5 },
];

export function ScenarioBench({
  scenarios,
  evaluations,
  activeId,
  onSelect,
  onUpdate,
  onAdd,
  onRemove,
}: ScenarioBenchProps) {
  const activeEval = evaluations.find((e) => e.input.id === activeId) ?? evaluations[0];
  if (!activeEval) return null;

  const active = activeEval.input;
  const hw = activeEval.hardware;

  const updateField = <K extends keyof ScenarioInput>(key: K, value: ScenarioInput[K]) => {
    if (key === 'hardwareId') {
      const nextHw = getHardwareById(String(value));
      onUpdate({
        ...active,
        hardwareId: nextHw.id,
        gpuCount: nextHw.defaultGpuCount,
      });
      return;
    }
    if (key === 'modelId') {
      const nextModel = MODEL_PRESETS.find((m) => m.id === value) ?? MODEL_PRESETS[0];
      onUpdate({
        ...active,
        modelId: nextModel.id,
        weightBits: nextModel.defaultWeightBits,
      });
      return;
    }
    onUpdate({ ...active, [key]: value });
  };

  return (
    <div>
      {/* 4-Slot Scenario Selector */}
      <div className="scenario-slots">
        {evaluations.map((ev, idx) => {
          const isSelected = ev.input.id === active.id;
          return (
            <button
              key={ev.input.id}
              type="button"
              className={`slot-card ${isSelected ? 'active' : ''}`}
              onClick={() => onSelect(ev.input.id)}
            >
              <div className="slot-head">
                <span className="coord-prefix">S0{idx + 1}</span>
                <span
                  className={`badge ${
                    ev.decodeBottleneck === 'OOM'
                      ? 'badge-crit'
                      : ev.decodeBottleneck === 'COMPUTE'
                        ? 'badge-ok'
                        : 'badge-accent'
                  }`}
                >
                  {ev.decodeBottleneck}
                </span>
              </div>
              <div className="slot-name">{ev.input.name}</div>
              <div className="slot-meta">
                {ev.fitsInVram
                  ? `${ev.decodeTotalTokPerSec.toFixed(1)} tok/s · ${ev.vramUsedGiB.toFixed(1)}/${ev.vramTotalGiB.toFixed(0)}G`
                  : `OOM · ${ev.vramUsedGiB.toFixed(1)}/${ev.vramTotalGiB.toFixed(0)}G`}
              </div>
            </button>
          );
        })}

        {scenarios.length < 4 && (
          <button
            type="button"
            className="slot-card"
            onClick={onAdd}
            style={{ justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed' }}
          >
            <span className="coord-prefix">+ ADD SLOT</span>
            <span className="slot-meta">Compare up to 4 configs</span>
          </button>
        )}
      </div>

      {/* Asymmetric Focal Matrix: 60% Primary Roofline Bench / 40% Parameter Rail */}
      <div className="asymmetric-grid">
        {/* LEFT FOCAL WORKSPACE */}
        <section className="matrix-pane">
          <div className="pane-header">
            <h2 className="pane-title">
              <span className="coord-prefix">01 //</span>
              Roofline Physics &amp; Cluster Comparison
            </h2>
            <span className="pane-subtitle atelier-tabular">
              {activeEval.model.architecture === 'MOE'
                ? `MoE ${activeEval.model.totalParamsB.toFixed(1)}B total / ${activeEval.model.activeParamsB.toFixed(1)}B active`
                : `Dense ${activeEval.model.totalParamsB.toFixed(1)}B`}
            </span>
          </div>

          <div className="telemetry-matrix">
            <div className="telemetry-cell">
              <div className="telemetry-label">Decode Ceiling (Total)</div>
              <div className="telemetry-value">
                {activeEval.fitsInVram ? `${activeEval.decodeTotalTokPerSec.toFixed(1)}` : 'OOM'}
              </div>
              <div className="telemetry-sub">
                {activeEval.fitsInVram
                  ? `${activeEval.decodePerUserTokPerSec.toFixed(1)} tok/s/user (C=${active.concurrency})`
                  : 'Exceeds aggregate VRAM'}
              </div>
            </div>

            <div className="telemetry-cell">
              <div className="telemetry-label">Prefill Ceiling / TTFT</div>
              <div className="telemetry-value">
                {activeEval.fitsInVram ? `${activeEval.prefillTokPerSec.toFixed(0)}` : 'OOM'}
              </div>
              <div className="telemetry-sub">
                {activeEval.fitsInVram
                  ? `tok/s · TTFT ${activeEval.ttftMs.toFixed(0)} ms`
                  : 'Reduce ctx or quant'}
              </div>
            </div>

            <div className="telemetry-cell">
              <div className="telemetry-label">Ridge Point</div>
              <div className="telemetry-value">{activeEval.ridgePointFlopPerByte.toFixed(1)}</div>
              <div className="telemetry-sub">
                FLOP/B · AI {activeEval.decodeAiFlopPerByte.toFixed(1)}
              </div>
            </div>

            <div className="telemetry-cell">
              <div className="telemetry-label">Effective Aggregate</div>
              <div className="telemetry-value">{activeEval.effectiveBwGBs.toFixed(0)}</div>
              <div className="telemetry-sub">
                GB/s · {activeEval.effectiveTflops.toFixed(0)} TF
              </div>
            </div>
          </div>

          <VramBar evaluation={activeEval} />
          <RooflineChart evaluations={evaluations} activeId={active.id} />

          {/* Side-by-Side Comparison Matrix */}
          <div style={{ marginTop: 20 }}>
            <div className="pane-header" style={{ marginBottom: 4, paddingBottom: 8 }}>
              <h3 className="pane-title" style={{ fontSize: 13 }}>
                <span className="coord-prefix">MATRIX //</span>
                Side-by-Side Scenarios ({evaluations.length}/4)
              </h3>
              <span className="pane-subtitle">Theoretical physical ceilings (zero vendor inflation)</span>
            </div>
            <div className="tufte-table-wrap">
              <table className="tufte-table">
                <thead>
                  <tr>
                    <th>Scenario</th>
                    <th>Hardware</th>
                    <th className="num">VRAM</th>
                    <th className="num">Ridge</th>
                    <th className="num">Decode (tok/s)</th>
                    <th className="num">Prefill (tok/s)</th>
                    <th>Regime</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluations.map((ev) => (
                    <tr
                      key={ev.input.id}
                      className={`clickable ${ev.input.id === active.id ? 'selected-row' : ''}`}
                      onClick={() => onSelect(ev.input.id)}
                    >
                      <td>
                        <strong>{ev.input.name}</strong>
                      </td>
                      <td style={{ color: 'var(--ink-2)' }}>
                        {ev.input.gpuCount}x {ev.hardware.gpuModel.replace('NVIDIA ', '')}
                      </td>
                      <td className="num">
                        {ev.vramUsedGiB.toFixed(1)}/{ev.vramTotalGiB.toFixed(0)}G
                      </td>
                      <td className="num">{ev.ridgePointFlopPerByte.toFixed(1)}</td>
                      <td className="num">
                        {ev.fitsInVram ? ev.decodeTotalTokPerSec.toFixed(1) : 'OOM'}
                      </td>
                      <td className="num">
                        {ev.fitsInVram ? ev.prefillTokPerSec.toFixed(0) : 'OOM'}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            ev.decodeBottleneck === 'OOM'
                              ? 'badge-crit'
                              : ev.decodeBottleneck === 'COMPUTE'
                                ? 'badge-ok'
                                : 'badge-accent'
                          }`}
                        >
                          {ev.decodeBottleneck}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Concurrency Scaling Sweep */}
          <div style={{ marginTop: 20 }}>
            <div className="pane-header" style={{ marginBottom: 4, paddingBottom: 8 }}>
              <h3 className="pane-title" style={{ fontSize: 13 }}>
                <span className="coord-prefix">SWEEP //</span>
                Concurrency Scaling ({active.name})
              </h3>
              <span className="pane-subtitle atelier-tabular">
                Context = {active.contextLength.toLocaleString('en-US')} tok · KV = {active.kvPrecision}
              </span>
            </div>
            <div className="tufte-table-wrap">
              <table className="tufte-table">
                <thead>
                  <tr>
                    <th className="num">C</th>
                    <th className="num">VRAM Used</th>
                    <th className="num">Decode AI</th>
                    <th className="num">Total tok/s</th>
                    <th className="num">Per-User tok/s</th>
                    <th>Regime</th>
                  </tr>
                </thead>
                <tbody>
                  {activeEval.concurrencySweep.map((pt) => (
                    <tr
                      key={pt.concurrency}
                      className={pt.concurrency === active.concurrency ? 'selected-row' : ''}
                    >
                      <td className="num">C={pt.concurrency}</td>
                      <td className="num">
                        {pt.vramUsedGiB.toFixed(1)} / {activeEval.vramTotalGiB.toFixed(0)} GiB
                      </td>
                      <td className="num">{pt.decodeAiFlopPerByte.toFixed(1)}</td>
                      <td className="num">
                        {pt.fitsInVram ? pt.totalDecodeTokPerSec.toFixed(1) : 'OOM'}
                      </td>
                      <td className="num">
                        {pt.fitsInVram ? pt.perUserTokPerSec.toFixed(1) : 'OOM'}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            pt.bottleneck === 'OOM'
                              ? 'badge-crit'
                              : pt.bottleneck === 'COMPUTE'
                                ? 'badge-ok'
                                : 'badge-muted'
                          }`}
                        >
                          {pt.bottleneck}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* RIGHT CONFIGURATION RAIL */}
        <aside className="matrix-pane recessed">
          <div className="pane-header">
            <h3 className="pane-title">
              <span className="coord-prefix">CFG //</span>
              Scenario Parameters
            </h3>
            {scenarios.length > 1 && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onRemove(active.id)}
                title="Remove this scenario"
              >
                Remove
              </button>
            )}
          </div>

          <div className="form-grid">
            <label className="field full">
              <span className="field-label">Scenario Label</span>
              <input
                className="input"
                type="text"
                value={active.name}
                onChange={(e) => updateField('name', e.target.value)}
              />
            </label>

            <label className="field full">
              <span className="field-label">
                <span>Hardware Target (AWS EC2 / On-Prem)</span>
                <span className="atelier-tabular">{hw.platform === 'AWS_EC2' ? 'AWS EC2' : 'ON-PREM'}</span>
              </span>
              <select
                className="select"
                value={active.hardwareId}
                onChange={(e) => updateField('hardwareId', e.target.value)}
              >
                <optgroup label="AWS EC2 GPU Instances">
                  {HARDWARE_CATALOG.filter((h) => h.platform === 'AWS_EC2').map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label} — {h.vramPerGpuGiB}G · {h.bwPerGpuGBs} GB/s
                    </option>
                  ))}
                </optgroup>
                <optgroup label="On-Prem GPUs">
                  {HARDWARE_CATALOG.filter((h) => h.platform === 'ON_PREM').map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label} — {h.vramPerGpuGiB}G · {h.bwPerGpuGBs} GB/s
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                <span>GPU Count</span>
                <span className="atelier-tabular">{active.gpuCount}x</span>
              </span>
              <select
                className="select"
                value={active.gpuCount}
                onChange={(e) => updateField('gpuCount', Number(e.target.value))}
              >
                {hw.allowedGpuCounts.map((cnt) => (
                  <option key={cnt} value={cnt}>
                    {cnt} GPU{cnt > 1 ? 's' : ''} ({cnt * hw.vramPerGpuGiB} GiB)
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                <span>KV Cache Precision</span>
                <span className="atelier-tabular">{active.kvPrecision}</span>
              </span>
              <select
                className="select"
                value={active.kvPrecision}
                onChange={(e) => updateField('kvPrecision', e.target.value as KvPrecision)}
              >
                <option value="FP16">FP16 (2.0 B/elem)</option>
                <option value="INT8">INT8 / FP8 (1.0 B/elem)</option>
                <option value="INT4">INT4 (0.5 B/elem)</option>
              </select>
            </label>

            <label className="field full">
              <span className="field-label">
                <span>Model Preset (Dense &amp; MoE)</span>
                <span className="atelier-tabular">{activeEval.model.architecture}</span>
              </span>
              <select
                className="select"
                value={active.modelId}
                onChange={(e) => updateField('modelId', e.target.value)}
              >
                {MODEL_PRESETS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.totalParamsB}B / {m.activeParamsB}B act)
                  </option>
                ))}
              </select>
            </label>

            <label className="field full">
              <span className="field-label">
                <span>Weight Precision (bits/weight)</span>
                <span className="atelier-tabular">{active.weightBits.toFixed(1)} bpw</span>
              </span>
              <select
                className="select"
                value={
                  WEIGHT_BIT_PRESETS.some((p) => Math.abs(p.bits - active.weightBits) < 0.05)
                    ? active.weightBits
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    updateField('weightBits', Number(e.target.value));
                  }
                }}
              >
                {WEIGHT_BIT_PRESETS.map((p) => (
                  <option key={p.bits} value={p.bits}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom ({active.weightBits.toFixed(1)} bpw)</option>
              </select>
              <input
                className="range-input"
                type="range"
                min={2.0}
                max={16.0}
                step={0.5}
                value={active.weightBits}
                onChange={(e) => updateField('weightBits', Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span className="field-label">
                <span>Context Length</span>
                <span className="atelier-tabular">{active.contextLength.toLocaleString('en-US')}</span>
              </span>
              <select
                className="select"
                value={active.contextLength}
                onChange={(e) => updateField('contextLength', Number(e.target.value))}
              >
                {CONTEXT_OPTIONS.map((ctx) => (
                  <option key={ctx} value={ctx}>
                    {ctx >= 1024 ? `${ctx / 1024}K (${ctx.toLocaleString('en-US')})` : ctx}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                <span>Concurrent Streams (C)</span>
                <span className="atelier-tabular">C={active.concurrency}</span>
              </span>
              <input
                className="input atelier-tabular"
                type="number"
                min={1}
                max={256}
                value={active.concurrency}
                onChange={(e) => updateField('concurrency', Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          </div>

          {/* Hardware Spec Telemetry Well */}
          <div className="vram-bar-block" style={{ marginTop: 18, marginBottom: 0 }}>
            <div className="telemetry-label">SELECTED SILICON &amp; MODEL NOTES</div>
            <p style={{ fontSize: 12, color: 'var(--ink-2)', margin: '6px 0 8px' }}>{hw.notes}</p>
            <p style={{ fontSize: 12, color: 'var(--ink-2)', margin: '0 0 10px' }}>
              {activeEval.model.notes}
            </p>
            <div className="atelier-tabular" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
              PER-GPU: {hw.vramPerGpuGiB} GiB · {hw.bwPerGpuGBs} GB/s · {hw.fp16TflopsPerGpu.toFixed(1)}{' '}
              TFLOPS · {hw.tdpPerGpuW}W TDP · {hw.interconnect}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
