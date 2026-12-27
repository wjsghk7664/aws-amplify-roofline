import type { ScenarioEvaluation } from '../lib/rooflineEngine';

interface RooflineChartProps {
  evaluations: ScenarioEvaluation[];
  activeId: string;
}

const LOG_X_MIN = -0.3; // ~0.5 FLOP/B
const LOG_X_MAX = 3.5; // ~3,162 FLOP/B
const LOG_Y_MIN = 0.0; // 1 TFLOPS
const LOG_Y_MAX = 4.5; // ~31,622 TFLOPS

const W = 680;
const H = 290;
const PAD = { top: 26, right: 24, bottom: 40, left: 54 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function mapX(ai: number): number {
  const lx = Math.log10(Math.max(0.5, ai));
  const clamped = Math.min(LOG_X_MAX, Math.max(LOG_X_MIN, lx));
  return PAD.left + ((clamped - LOG_X_MIN) / (LOG_X_MAX - LOG_X_MIN)) * PLOT_W;
}

function mapY(tflops: number): number {
  const ly = Math.log10(Math.max(1, tflops));
  const clamped = Math.min(LOG_Y_MAX, Math.max(LOG_Y_MIN, ly));
  return PAD.top + PLOT_H - ((clamped - LOG_Y_MIN) / (LOG_Y_MAX - LOG_Y_MIN)) * PLOT_H;
}

export function RooflineChart({ evaluations, activeId }: RooflineChartProps) {
  const active = evaluations.find((e) => e.input.id === activeId) ?? evaluations[0];
  if (!active) return null;

  const xTicks = [1, 10, 100, 1000];
  const yTicks = [1, 10, 100, 1000, 10000];

  // Build active hardware roofline polyline on log-log scale
  const xMinVal = 10 ** LOG_X_MIN;
  const xMaxVal = 10 ** LOG_X_MAX;
  const ridge = active.ridgePointFlopPerByte;

  const yAtMin = Math.min(active.effectiveTflops, (active.effectiveBwGBs * xMinVal) / 1000);
  const yAtRidge = active.effectiveTflops;
  const x0 = mapX(xMinVal);
  const y0 = mapY(yAtMin);
  const xRidge = mapX(ridge);
  const yRidge = mapY(yAtRidge);
  const xEnd = mapX(xMaxVal);

  const secondaryColors = ['var(--ink-3)', 'var(--blue-side)', 'var(--ok)', 'var(--warn)'];

  return (
    <div className="chart-well">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Log-Log Roofline Ridge-Point Chart"
        style={{ display: 'block' }}
      >
        {/* Subtle Tufte hairline axes & minimal decade ticks */}
        {xTicks.map((t) => {
          const x = mapX(t);
          return (
            <g key={`x-${t}`}>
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
                {t}
              </text>
            </g>
          );
        })}

        {yTicks.map((t) => {
          const y = mapY(t);
          return (
            <g key={`y-${t}`}>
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
                {t >= 1000 ? `${t / 1000}k` : t}
              </text>
            </g>
          );
        })}

        {/* Axis framing (L-frame only) */}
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

        {/* Secondary comparison rooflines (subtle dashed) */}
        {evaluations
          .filter((ev) => ev.input.id !== active.input.id)
          .map((ev, idx) => {
            const r = ev.ridgePointFlopPerByte;
            const yStart = Math.min(ev.effectiveTflops, (ev.effectiveBwGBs * xMinVal) / 1000);
            const col = secondaryColors[idx % secondaryColors.length];
            return (
              <polyline
                key={`roof-${ev.input.id}`}
                fill="none"
                stroke={col}
                strokeWidth="1.25"
                strokeDasharray="4 4"
                opacity="0.6"
                points={`${mapX(xMinVal)},${mapY(yStart)} ${mapX(r)},${mapY(ev.effectiveTflops)} ${xEnd},${mapY(ev.effectiveTflops)}`}
              />
            );
          })}

        {/* Active scenario hardware roofline */}
        <polyline
          fill="none"
          stroke="var(--ink-1)"
          strokeWidth="2"
          points={`${x0},${y0} ${xRidge},${yRidge} ${xEnd},${yRidge}`}
        />

        {/* Vertical dashed ridge drop line */}
        <line
          x1={xRidge}
          x2={xRidge}
          y1={yRidge}
          y2={PAD.top + PLOT_H}
          stroke="var(--hairline-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <circle cx={xRidge} cy={yRidge} r="3.5" fill="var(--ink-1)" />
        <text
          x={Math.min(xRidge + 6, PAD.left + PLOT_W - 145)}
          y={Math.max(yRidge - 8, PAD.top + 10)}
          fill="var(--ink-1)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          RIDGE {ridge.toFixed(1)} FLOP/B · {active.effectiveTflops.toFixed(0)} TF
        </text>

        {/* Direct label on memory slope */}
        <text
          x={PAD.left + 8}
          y={Math.min(y0 - 10, PAD.top + PLOT_H - 12)}
          fill="var(--ink-2)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          BW {active.effectiveBwGBs.toFixed(0)} GB/s
        </text>

        {/* Operating points for active scenario: Decode & Prefill */}
        {active.fitsInVram ? (
          <>
            <circle
              cx={mapX(active.decodeAiFlopPerByte)}
              cy={mapY(active.decodeAchievableTflops)}
              r="5.5"
              fill="var(--accent)"
              stroke="var(--surface-0)"
              strokeWidth="1.5"
            />
            <text
              x={mapX(active.decodeAiFlopPerByte) + 9}
              y={mapY(active.decodeAchievableTflops) + 4}
              fill="var(--accent)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-mono)"
            >
              DECODE C={active.input.concurrency} ({active.decodeAiFlopPerByte.toFixed(1)} FLOP/B)
            </text>

            <rect
              x={mapX(active.prefillAiFlopPerByte) - 4.5}
              y={mapY(active.prefillAchievableTflops) - 4.5}
              width="9"
              height="9"
              fill="var(--ok)"
              stroke="var(--surface-0)"
              strokeWidth="1.5"
            />
            <text
              x={PAD.left + PLOT_W - 6}
              y={Math.min(mapY(active.prefillAchievableTflops) + 18, PAD.top + PLOT_H - 8)}
              textAnchor="end"
              fill="var(--ok)"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-mono)"
            >
              PREFILL ({active.prefillAiFlopPerByte.toFixed(0)} FLOP/B)
            </text>
          </>
        ) : (
          <text
            x={PAD.left + PLOT_W / 2}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            fill="var(--crit)"
            fontSize="12"
            fontWeight="600"
            fontFamily="var(--font-mono)"
          >
            OOM — VRAM EXCEEDED ({active.vramUsedGiB.toFixed(1)} / {active.vramTotalGiB.toFixed(1)} GiB)
          </text>
        )}

        {/* Axis Titles */}
        <text
          x={PAD.left + PLOT_W / 2}
          y={H - 6}
          textAnchor="middle"
          fill="var(--ink-2)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
        >
          ARITHMETIC INTENSITY (FLOP / BYTE · LOG10)
        </text>
        <text
          x={14}
          y={PAD.top + PLOT_H / 2}
          textAnchor="middle"
          fill="var(--ink-2)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
          transform={`rotate(-90 14 ${PAD.top + PLOT_H / 2})`}
        >
          TFLOPS (FP16 · LOG10)
        </text>
      </svg>
      <div className="chart-caption atelier-tabular">
        <span>
          SOLID: {active.input.name} ({active.hardware.interconnect}, η=
          {(active.interconnectEfficiency * 100).toFixed(0)}%)
        </span>
        <span>DASHED: OTHER SAVED SCENARIOS</span>
      </div>
    </div>
  );
}
