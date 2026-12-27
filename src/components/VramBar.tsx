import type { ScenarioEvaluation } from '../lib/rooflineEngine';

interface VramBarProps {
  evaluation: ScenarioEvaluation;
}

export function VramBar({ evaluation }: VramBarProps) {
  const denom = Math.max(evaluation.vramTotalGiB, evaluation.vramUsedGiB, 1);
  const wPct = (evaluation.weightsGiB / denom) * 100;
  const kvPct = (evaluation.kvCacheGiB / denom) * 100;
  const ovPct = (evaluation.activationOverheadGiB / denom) * 100;

  return (
    <div className="vram-bar-block">
      <div className="vram-bar-header">
        <span className="telemetry-label" style={{ margin: 0 }}>
          VRAM FOOTPRINT · {evaluation.input.gpuCount}x {evaluation.hardware.vramPerGpuGiB} GiB (
          {evaluation.vramTotalGiB.toFixed(1)} GiB TOTAL)
        </span>
        <span
          className={`badge ${
            !evaluation.fitsInVram
              ? 'badge-crit'
              : evaluation.vramUtilizationPct > 88
                ? 'badge-warn'
                : 'badge-ok'
          }`}
        >
          {evaluation.fitsInVram
            ? `${evaluation.vramUsedGiB.toFixed(1)} / ${evaluation.vramTotalGiB.toFixed(1)} GiB (${evaluation.vramUtilizationPct.toFixed(1)}%)`
            : `OOM +${Math.abs(evaluation.vramHeadroomGiB).toFixed(1)} GiB`}
        </span>
      </div>

      <div className="vram-track" role="img" aria-label="VRAM memory allocation breakdown">
        <div
          className="vram-seg-weights"
          style={{ width: `${wPct.toFixed(2)}%` }}
          title={`Weights: ${evaluation.weightsGiB.toFixed(2)} GiB`}
        />
        <div
          className="vram-seg-kv"
          style={{ width: `${kvPct.toFixed(2)}%` }}
          title={`KV Cache: ${evaluation.kvCacheGiB.toFixed(2)} GiB`}
        />
        <div
          className={evaluation.fitsInVram ? 'vram-seg-overhead' : 'vram-seg-oom'}
          style={{ width: `${ovPct.toFixed(2)}%` }}
          title={`Activations & Runtime: ${evaluation.activationOverheadGiB.toFixed(2)} GiB`}
        />
      </div>

      <div className="vram-legend">
        <span className="vram-legend-item">
          <span className="swatch" style={{ background: 'var(--ink-2)' }} />
          Weights {evaluation.weightsGiB.toFixed(2)} GiB ({evaluation.input.weightBits.toFixed(1)}{' '}
          bpw)
        </span>
        <span className="vram-legend-item">
          <span className="swatch" style={{ background: 'var(--accent)' }} />
          KV Cache {evaluation.kvCacheGiB.toFixed(2)} GiB ({evaluation.input.kvPrecision},{' '}
          {(evaluation.kvBytesPerToken / 1024).toFixed(1)} KiB/tok)
        </span>
        <span className="vram-legend-item">
          <span
            className="swatch"
            style={{ background: evaluation.fitsInVram ? 'var(--blue-side)' : 'var(--crit)' }}
          />
          Runtime {evaluation.activationOverheadGiB.toFixed(2)} GiB
        </span>
        <span className="vram-legend-item">
          Headroom{' '}
          <strong style={{ color: evaluation.fitsInVram ? 'var(--ok)' : 'var(--crit)' }}>
            {evaluation.vramHeadroomGiB >= 0
              ? `+${evaluation.vramHeadroomGiB.toFixed(2)}`
              : evaluation.vramHeadroomGiB.toFixed(2)}{' '}
            GiB
          </strong>
        </span>
      </div>
    </div>
  );
}
