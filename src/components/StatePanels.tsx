interface LoadingPanelProps {
  label?: string;
}

export function LoadingPanel({ label = 'Synchronizing workspace telemetry and Amplify schema...' }: LoadingPanelProps) {
  return (
    <div className="state-panel" role="status" aria-live="polite">
      <div className="pane-header" style={{ marginBottom: 14 }}>
        <span className="coord-prefix">STATE // LOADING</span>
        <span className="pane-subtitle atelier-tabular">{label}</span>
      </div>
      <div className="telemetry-matrix">
        {[0, 1, 2, 3].map((i) => (
          <div className="telemetry-cell" key={i}>
            <div className="skeleton-line" style={{ width: '55%' }} />
            <div className="skeleton-line" style={{ width: '80%', height: 20 }} />
          </div>
        ))}
      </div>
      <div className="skeleton-block" />
      <div className="skeleton-line" style={{ width: '92%' }} />
      <div className="skeleton-line" style={{ width: '74%' }} />
    </div>
  );
}

interface EmptyPanelProps {
  onLoadDefaults: () => void;
  onAddBlank: () => void;
}

export function EmptyPanel({ onLoadDefaults, onAddBlank }: EmptyPanelProps) {
  return (
    <div className="state-panel">
      <div className="empty-state">
        <span className="coord-prefix">STATE // EMPTY WORKSPACE</span>
        <h2 className="pane-title" style={{ marginTop: 8, marginBottom: 8, fontSize: 18 }}>
          No Deployment Scenarios Saved Yet
        </h2>
        <p style={{ color: 'var(--ink-2)', margin: '0 0 18px' }}>
          Create up to four AWS EC2 or on-prem GPU cluster configurations to compare theoretical
          roofline bounds, VRAM headroom, and concurrency scaling side-by-side.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-accent" onClick={onLoadDefaults}>
            Load 3 Reference Scenarios
          </button>
          <button type="button" className="btn" onClick={onAddBlank}>
            Create Single Blank Scenario
          </button>
        </div>
      </div>
    </div>
  );
}

interface ErrorPanelProps {
  errorMessage: string;
  onRecover: () => void;
}

export function ErrorPanel({ errorMessage, onRecover }: ErrorPanelProps) {
  return (
    <div className="state-panel" role="alert">
      <div className="error-state">
        <span className="coord-prefix" style={{ color: 'var(--crit)' }}>
          STATE // DIAGNOSTIC FAULT
        </span>
        <h2 className="pane-title" style={{ marginTop: 8, marginBottom: 8, fontSize: 18 }}>
          Workspace Evaluation Interrupted
        </h2>
        <p style={{ color: 'var(--ink-2)', margin: 0 }}>
          A backend sync or parameter validation fault occurred. Local deterministic calculators remain
          available and your workspace can recover in one click.
        </p>
        <div className="error-box">{errorMessage}</div>
        <button type="button" className="btn btn-accent" onClick={onRecover}>
          Recover Workspace &amp; Resume Live Mode
        </button>
      </div>
    </div>
  );
}
