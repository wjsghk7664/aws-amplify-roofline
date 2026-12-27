import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SCENARIOS,
  type PersistenceMode,
  type SavedAuditRecord,
  appendAuditRecord,
  clearAuditHistory,
  initializeAmplifyBridge,
  loadAuditHistory,
  loadScenarios,
  saveScenarios,
} from './lib/amplifyStore';
import { type ScenarioInput, evaluateScenario } from './lib/rooflineEngine';
import { ScenarioBench } from './components/ScenarioBench';
import { ForensicsDesk } from './components/ForensicsDesk';
import { TcoSimulator } from './components/TcoSimulator';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { EmptyPanel, ErrorPanel, LoadingPanel } from './components/StatePanels';

type ModuleTab = 'bench' | 'forensics' | 'tco';
type UiStateMode = 'LIVE' | 'LOADING' | 'EMPTY' | 'ERROR';

export function App() {
  const [tab, setTab] = useState<ModuleTab>('bench');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [uiState, setUiState] = useState<UiStateMode>('LOADING');
  const [errorMsg, setErrorMsg] = useState<string>(
    'Amplify AppSync GraphQL endpoint unreachable (simulated diagnostic preview).'
  );
  const [persistenceMode, setPersistenceMode] = useState<PersistenceMode>('LOCAL_SANDBOX');
  const [scenarios, setScenarios] = useState<ScenarioInput[]>(DEFAULT_SCENARIOS);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(DEFAULT_SCENARIOS[0].id);
  const [auditHistory, setAuditHistory] = useState<SavedAuditRecord[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Apply ATELIER SILICON polarity to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-sig', 'silicon');
    document.documentElement.setAttribute('data-mode', theme);
  }, [theme]);

  // Bootstrap Amplify bridge + load persisted workspace records
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mode = await initializeAmplifyBridge();
        const [loadedScenarios, loadedAudits] = await Promise.all([
          loadScenarios(),
          loadAuditHistory(),
        ]);
        if (!active) return;
        setPersistenceMode(mode);
        setScenarios(loadedScenarios);
        if (loadedScenarios.length > 0) {
          setActiveScenarioId(loadedScenarios[0].id);
          setUiState('LIVE');
        } else {
          setUiState('EMPTY');
        }
        setAuditHistory(loadedAudits);
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setUiState('ERROR');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K, 1/2/3 tabs, T theme)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput || paletteOpen) return;

      if (e.key === '1') setTab('bench');
      else if (e.key === '2') setTab('forensics');
      else if (e.key === '3') setTab('tco');
      else if (e.key.toLowerCase() === 't') {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen]);

  const evaluations = useMemo(() => scenarios.map((s) => evaluateScenario(s)), [scenarios]);

  const handleUpdateScenario = (updated: ScenarioInput) => {
    setScenarios((prev) => {
      const next = prev.map((s) => (s.id === updated.id ? updated : s));
      void saveScenarios(next);
      return next;
    });
  };

  const handleAddScenario = () => {
    if (scenarios.length >= 4) return;
    const nextIdx = scenarios.length + 1;
    const created: ScenarioInput = {
      id: `scn-custom-${Date.now()}`,
      name: `Scenario 0${nextIdx} · AWS g6.xlarge`,
      hardwareId: 'aws-g6-xlarge',
      gpuCount: 1,
      modelId: 'llama-3.1-8b',
      weightBits: 4.5,
      kvPrecision: 'FP16',
      contextLength: 8192,
      concurrency: 8,
    };
    const next = [...scenarios, created];
    setScenarios(next);
    setActiveScenarioId(created.id);
    setUiState('LIVE');
    void saveScenarios(next);
  };

  const handleRemoveScenario = (id: string) => {
    const next = scenarios.filter((s) => s.id !== id);
    setScenarios(next);
    void saveScenarios(next);
    if (next.length === 0) {
      setUiState('EMPTY');
    } else if (activeScenarioId === id) {
      setActiveScenarioId(next[0].id);
    }
  };

  const handleLoadDefaults = () => {
    setScenarios(DEFAULT_SCENARIOS);
    setActiveScenarioId(DEFAULT_SCENARIOS[0].id);
    setUiState('LIVE');
    void saveScenarios(DEFAULT_SCENARIOS);
  };

  const handleSaveAudit = async (record: SavedAuditRecord) => {
    const next = await appendAuditRecord(record);
    setAuditHistory(next);
  };

  const handleClearAudits = async () => {
    await clearAuditHistory();
    setAuditHistory([]);
  };

  const commands: PaletteCommand[] = useMemo(
    () => [
      {
        id: 'nav-bench',
        group: 'Module',
        label: 'Open 01 // Multi-Scenario Roofline Bench',
        shortcut: '1',
        run: () => {
          setTab('bench');
          setUiState(scenarios.length > 0 ? 'LIVE' : 'EMPTY');
        },
      },
      {
        id: 'nav-forensics',
        group: 'Module',
        label: 'Open 02 // Hardware Gate & NVRM Xid Forensics',
        shortcut: '2',
        run: () => {
          setTab('forensics');
          setUiState('LIVE');
        },
      },
      {
        id: 'nav-tco',
        group: 'Module',
        label: 'Open 03 // 36-Month AWS vs On-Prem TCO Simulator',
        shortcut: '3',
        run: () => {
          setTab('tco');
          setUiState('LIVE');
        },
      },
      {
        id: 'theme-toggle',
        group: 'Appearance',
        label: `Switch ATELIER SILICON Polarity (${theme === 'dark' ? 'Stone Light' : 'Carbon Dark'})`,
        shortcut: 'T',
        run: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
      },
      {
        id: 'load-defaults',
        group: 'Workspace',
        label: 'Restore 3 Reference AWS + On-Prem Scenarios',
        run: handleLoadDefaults,
      },
      {
        id: 'state-live',
        group: 'UI State',
        label: 'Inspect LIVE Operational State',
        run: () => setUiState(scenarios.length > 0 || tab !== 'bench' ? 'LIVE' : 'EMPTY'),
      },
      {
        id: 'state-loading',
        group: 'UI State',
        label: 'Inspect LOADING Structural Skeleton State',
        run: () => setUiState('LOADING'),
      },
      {
        id: 'state-empty',
        group: 'UI State',
        label: 'Inspect EMPTY Zero-State Panel',
        run: () => setUiState('EMPTY'),
      },
      {
        id: 'state-error',
        group: 'UI State',
        label: 'Inspect ERROR Diagnostic Recovery State',
        run: () => {
          setErrorMsg('Amplify DataSync timeout (504) — local physics calculators remain operational.');
          setUiState('ERROR');
        },
      },
    ],
    [theme, scenarios.length, tab]
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <span className="coord-prefix">01 // SILICON</span>
          <h1 className="brand-title">Roofline Studio</h1>
          <span className="brand-sub">AI Infrastructure Sizing · Hardware Gate · 36M TCO</span>
        </div>

        <nav className="nav-tabs" aria-label="Primary modules">
          <button
            type="button"
            className={`nav-tab ${tab === 'bench' ? 'active' : ''}`}
            onClick={() => {
              setTab('bench');
              if (uiState !== 'LIVE' && scenarios.length > 0) setUiState('LIVE');
            }}
          >
            <span className="nav-tab-idx">01</span>
            Cluster Bench
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'forensics' ? 'active' : ''}`}
            onClick={() => {
              setTab('forensics');
              if (uiState === 'EMPTY') setUiState('LIVE');
            }}
          >
            <span className="nav-tab-idx">02</span>
            Hardware Gate
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'tco' ? 'active' : ''}`}
            onClick={() => {
              setTab('tco');
              if (uiState === 'EMPTY') setUiState('LIVE');
            }}
          >
            <span className="nav-tab-idx">03</span>
            36M TCO
          </button>
        </nav>

        <div className="topbar-actions">
          <span className="status-chip" title="AWS Amplify Gen 2 persistence bridge status">
            <span
              className={`status-dot ${persistenceMode === 'LOCAL_SANDBOX' ? 'local' : ''}`}
            />
            {persistenceMode === 'AMPLIFY_CLOUD' ? 'AMPLIFY SYNC' : 'LOCAL SANDBOX'}
          </span>

          <button
            type="button"
            className="btn"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            title="Toggle Carbon Dark / Anodized Stone Light (T)"
          >
            {theme === 'dark' ? 'Stone Light' : 'Carbon Dark'}
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => setPaletteOpen(true)}
            title="Open Command Palette (Ctrl+K / Cmd+K)"
          >
            Command <span className="kbd">⌘K</span>
          </button>
        </div>
      </header>

      {/* Operational State Strip */}
      <div className="state-strip">
        <div className="state-strip-left">
          <span className="coord-prefix">#WORKPLACE-EFFICIENCY</span>
          <span>
            AWS Amplify Basic Plan ($0/mo) Ready · First-Principles Physics Engine · Zero External
            Telemetry Leakage
          </span>
        </div>
        <div className="state-pills" role="group" aria-label="Operational state switcher">
          {(['LIVE', 'LOADING', 'EMPTY', 'ERROR'] as UiStateMode[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`state-pill ${uiState === st ? 'active' : ''}`}
              onClick={() => setUiState(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <main>
        {uiState === 'LOADING' && <LoadingPanel />}
        {uiState === 'EMPTY' && (
          <EmptyPanel onLoadDefaults={handleLoadDefaults} onAddBlank={handleAddScenario} />
        )}
        {uiState === 'ERROR' && (
          <ErrorPanel
            errorMessage={errorMsg}
            onRecover={() => setUiState(scenarios.length > 0 || tab !== 'bench' ? 'LIVE' : 'EMPTY')}
          />
        )}
        {uiState === 'LIVE' && tab === 'bench' && (
          <ScenarioBench
            scenarios={scenarios}
            evaluations={evaluations}
            activeId={activeScenarioId}
            onSelect={setActiveScenarioId}
            onUpdate={handleUpdateScenario}
            onAdd={handleAddScenario}
            onRemove={handleRemoveScenario}
          />
        )}
        {uiState === 'LIVE' && tab === 'forensics' && (
          <ForensicsDesk
            history={auditHistory}
            onSaveAudit={handleSaveAudit}
            onClearHistory={handleClearAudits}
          />
        )}
        {uiState === 'LIVE' && tab === 'tco' && <TcoSimulator />}
      </main>

      <footer className="footer-bar">
        <span>ROOFLINE STUDIO · SKIN 01 ATELIER SILICON · AWS AMPLIFY GEN 2 SCHEMA READY</span>
        <span>SHORTCUTS: [⌘K] PALETTE · [1/2/3] MODULES · [T] LIGHT/DARK</span>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
      />
    </div>
  );
}
