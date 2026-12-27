import { useState } from 'react';
import {
  FORENSICS_SAMPLES,
  type HardwareAuditResult,
  analyzeHardwareLogs,
} from '../lib/forensicsParser';
import type { SavedAuditRecord } from '../lib/amplifyStore';

interface ForensicsDeskProps {
  history: SavedAuditRecord[];
  onSaveAudit: (record: SavedAuditRecord) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

const SMI_CMD =
  'nvidia-smi --query-gpu=name,power.limit,power.default_limit,power.draw,utilization.gpu,memory.used,memory.total,temperature.gpu,clocks_event_reasons.sw_power_cap,clocks_event_reasons.hw_slowdown,clocks_event_reasons.hw_thermal_slowdown,clocks_event_reasons.hw_power_brake_slowdown,pcie.link.gen.current,pcie.link.gen.max,pcie.link.width.current,pcie.link.width.max --format=csv';

export function ForensicsDesk({ history, onSaveAudit, onClearHistory }: ForensicsDeskProps) {
  const [hostLabel, setHostLabel] = useState(FORENSICS_SAMPLES.throttledCloud5090.hostLabel);
  const [rawText, setRawText] = useState(FORENSICS_SAMPLES.throttledCloud5090.payload);
  const [result, setResult] = useState<HardwareAuditResult>(() =>
    analyzeHardwareLogs(FORENSICS_SAMPLES.throttledCloud5090.payload)
  );
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const runAnalysis = (text = rawText) => {
    const parsed = analyzeHardwareLogs(text);
    setResult(parsed);
    setSavedNotice(null);
  };

  const loadSample = (key: keyof typeof FORENSICS_SAMPLES) => {
    const sample = FORENSICS_SAMPLES[key];
    setHostLabel(sample.hostLabel);
    setRawText(sample.payload);
    setResult(analyzeHardwareLogs(sample.payload));
    setSavedNotice(null);
  };

  const handleSave = async () => {
    const rec: SavedAuditRecord = {
      id: `audit-${Date.now()}`,
      createdAt: new Date().toISOString(),
      hostLabel: hostLabel.trim() || 'unnamed-host',
      inputFormat: result.inputFormat,
      verdict: result.verdict,
      gpuName: result.gpuName,
      findingsCount: result.findings.length,
      summary: result.summary,
      rawExcerpt: rawText.slice(0, 600),
      findings: result.findings,
    };
    await onSaveAudit(rec);
    setSavedNotice(`Saved audit for ${rec.hostLabel} (${rec.verdict})`);
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(SMI_CMD);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const verdictBadgeClass =
    result.verdict === 'PASS'
      ? 'badge-ok'
      : result.verdict === 'WARN'
        ? 'badge-warn'
        : 'badge-crit';

  return (
    <div className="asymmetric-grid">
      {/* LEFT 60%: VERDICT, TELEMETRY TABLE & REMEDIATION RUNBOOK */}
      <section className="matrix-pane">
        <div className="pane-header">
          <h2 className="pane-title">
            <span className="coord-prefix">02 //</span>
            Hardware Gate &amp; NVRM Xid Forensics
          </h2>
          <span className={`badge ${verdictBadgeClass}`}>GATE VERDICT: {result.verdict}</span>
        </div>

        <div className="telemetry-matrix">
          <div className="telemetry-cell">
            <div className="telemetry-label">Gate Verdict</div>
            <div
              className="telemetry-value"
              style={{
                color:
                  result.verdict === 'PASS'
                    ? 'var(--ok)'
                    : result.verdict === 'WARN'
                      ? 'var(--warn)'
                      : 'var(--crit)',
              }}
            >
              {result.verdict}
            </div>
            <div className="telemetry-sub">{result.inputFormat}</div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">Detected Silicon</div>
            <div className="telemetry-value" style={{ fontSize: 13.5 }}>
              {result.gpuName}
            </div>
            <div className="telemetry-sub">{result.gpus.length} CSV row(s)</div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">Findings</div>
            <div className="telemetry-value">{result.findings.length}</div>
            <div className="telemetry-sub">
              {result.findings.filter((f) => f.severity === 'FATAL' || f.severity === 'CRITICAL').length}{' '}
              disqualifying
            </div>
          </div>

          <div className="telemetry-cell">
            <div className="telemetry-label">Host Target</div>
            <div className="telemetry-value" style={{ fontSize: 13.5 }}>
              {hostLabel || 'unnamed'}
            </div>
            <div className="telemetry-sub">Deterministic parser</div>
          </div>
        </div>

        <div
          className="vram-bar-block"
          style={{
            borderLeft: `3px solid ${
              result.verdict === 'PASS'
                ? 'var(--ok)'
                : result.verdict === 'WARN'
                  ? 'var(--warn)'
                  : 'var(--crit)'
            }`,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-1)' }}>{result.summary}</div>
        </div>

        {/* Parsed GPU Telemetry Matrix */}
        {result.gpus.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div className="telemetry-label" style={{ marginBottom: 4 }}>
              PARSED NVIDIA-SMI TELEMETRY
            </div>
            <div className="tufte-table-wrap">
              <table className="tufte-table">
                <thead>
                  <tr>
                    <th>GPU</th>
                    <th className="num">Limit / Def</th>
                    <th className="num">Draw</th>
                    <th className="num">Util</th>
                    <th className="num">Temp</th>
                    <th className="num">PCIe Link</th>
                    <th>Slowdown</th>
                  </tr>
                </thead>
                <tbody>
                  {result.gpus.map((g) => {
                    const anySlowdown =
                      g.swPowerCap || g.hwSlowdown || g.hwThermalSlowdown || g.hwPowerBrakeSlowdown;
                    return (
                      <tr key={g.gpuIndex}>
                        <td>
                          <strong>#{g.gpuIndex}</strong> {g.name}
                        </td>
                        <td className="num">
                          {g.powerLimitW !== null ? `${g.powerLimitW.toFixed(0)}W` : '—'} /{' '}
                          {g.powerDefaultLimitW !== null ? `${g.powerDefaultLimitW.toFixed(0)}W` : '—'}
                        </td>
                        <td className="num">
                          {g.powerDrawW !== null ? `${g.powerDrawW.toFixed(1)}W` : '—'}
                        </td>
                        <td className="num">
                          {g.utilizationPct !== null ? `${g.utilizationPct.toFixed(0)}%` : '—'}
                        </td>
                        <td className="num">
                          {g.temperatureC !== null ? `${g.temperatureC.toFixed(0)} C` : '—'}
                        </td>
                        <td className="num">
                          Gen{g.pcieGenCurrent ?? '?'} x{g.pcieWidthCurrent ?? '?'}
                          {g.pcieGenMax ? ` (max G${g.pcieGenMax} x${g.pcieWidthMax ?? '?'})` : ''}
                        </td>
                        <td>
                          <span className={`badge ${anySlowdown ? 'badge-crit' : 'badge-ok'}`}>
                            {anySlowdown ? 'ACTIVE' : 'CLEAN'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Findings & Runbook */}
        <div className="pane-header" style={{ marginBottom: 8, paddingBottom: 8 }}>
          <h3 className="pane-title" style={{ fontSize: 13 }}>
            <span className="coord-prefix">RUNBOOK //</span>
            Diagnostic Findings ({result.findings.length})
          </h3>
          <button type="button" className="btn btn-accent" onClick={handleSave}>
            Save Audit to Workspace History
          </button>
        </div>

        {savedNotice && (
          <div style={{ fontSize: 12, color: 'var(--ok)', marginBottom: 10 }} className="atelier-tabular">
            {savedNotice}
          </div>
        )}

        {result.findings.length === 0 ? (
          <div className="finding-row" style={{ borderLeftColor: 'var(--ok)' }}>
            <div className="finding-title">All Hardware Gate Checks Passed</div>
            <p className="finding-detail" style={{ marginBottom: 0 }}>
              Power limit matches default specification, zero slowdown flags are active, thermals are
              within safe margin, and PCIe lane width is un-degraded.
            </p>
          </div>
        ) : (
          <div className="findings-list">
            {result.findings.map((f) => (
              <div key={f.id} className={`finding-row ${f.severity}`}>
                <div className="finding-head">
                  <span className="finding-title">{f.title}</span>
                  <span
                    className={`badge ${
                      f.severity === 'FATAL' || f.severity === 'CRITICAL'
                        ? 'badge-crit'
                        : f.severity === 'WARN'
                          ? 'badge-warn'
                          : 'badge-muted'
                    }`}
                  >
                    {f.severity} · {f.code}
                  </span>
                </div>
                <p className="finding-detail">{f.detail}</p>
                <div className="finding-runbook">ACTION: {f.runbook}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RIGHT 40%: INPUT CONSOLE & AUDIT HISTORY */}
      <aside className="matrix-pane recessed">
        <div className="pane-header">
          <h3 className="pane-title">
            <span className="coord-prefix">INGEST //</span>
            Telemetry &amp; dmesg Input
          </h3>
          <button type="button" className="btn" onClick={copyCommand}>
            {copiedCmd ? 'Copied Probe Cmd' : 'Copy nvidia-smi Cmd'}
          </button>
        </div>

        <div className="form-grid" style={{ marginBottom: 12 }}>
          <label className="field full">
            <span className="field-label">Host / Instance Identifier</span>
            <input
              className="input atelier-tabular"
              value={hostLabel}
              onChange={(e) => setHostLabel(e.target.value)}
              placeholder="e.g., p5-us-east-node-03"
            />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          <button
            type="button"
            className="btn"
            onClick={() => loadSample('healthyH100')}
          >
            Sample: Healthy H100
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => loadSample('throttledCloud5090')}
          >
            Sample: Capped RTX 5090
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => loadSample('dmesgXid79And48')}
          >
            Sample: dmesg Xid 48/79
          </button>
        </div>

        <label className="field full">
          <span className="field-label">
            <span>Paste nvidia-smi CSV or Linux dmesg NVRM output</span>
          </span>
          <textarea
            className="textarea"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste nvidia-smi CSV rows or NVRM: Xid lines..."
          />
        </label>

        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button type="button" className="btn btn-accent" onClick={() => runAnalysis(rawText)}>
            Run Deterministic Gate Audit
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setRawText('');
              runAnalysis('');
            }}
          >
            Clear
          </button>
        </div>

        {/* Saved Audit History */}
        <div style={{ marginTop: 22 }}>
          <div className="pane-header" style={{ marginBottom: 8, paddingBottom: 8 }}>
            <h3 className="pane-title" style={{ fontSize: 13 }}>
              <span className="coord-prefix">LOG //</span>
              Saved Audit History ({history.length})
            </h3>
            {history.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={onClearHistory}>
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--ink-3)', margin: 0 }}>
              No saved hardware audits yet. Run an inspection and click &ldquo;Save Audit to
              Workspace History&rdquo; to persist records (synced via Amplify Data when deployed, or
              local sandbox offline).
            </p>
          ) : (
            <div className="findings-list">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="slot-card"
                  onClick={() => {
                    setHostLabel(item.hostLabel);
                    setRawText(item.rawExcerpt);
                    setResult(analyzeHardwareLogs(item.rawExcerpt));
                  }}
                >
                  <div className="slot-head">
                    <span className="slot-name">{item.hostLabel}</span>
                    <span
                      className={`badge ${
                        item.verdict === 'PASS'
                          ? 'badge-ok'
                          : item.verdict === 'WARN'
                            ? 'badge-warn'
                            : 'badge-crit'
                      }`}
                    >
                      {item.verdict}
                    </span>
                  </div>
                  <div className="slot-meta">
                    {item.gpuName} · {item.findingsCount} finding(s) ·{' '}
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
