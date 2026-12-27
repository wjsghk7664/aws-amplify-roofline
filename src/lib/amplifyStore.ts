import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';
import type { ScenarioInput } from './rooflineEngine';
import type { AuditInputFormat, AuditVerdict, AuditFinding } from './forensicsParser';

export interface SavedAuditRecord {
  id: string;
  createdAt: string;
  hostLabel: string;
  inputFormat: AuditInputFormat;
  verdict: AuditVerdict;
  gpuName: string;
  findingsCount: number;
  summary: string;
  rawExcerpt: string;
  findings: AuditFinding[];
}

export type PersistenceMode = 'AMPLIFY_CLOUD' | 'LOCAL_SANDBOX';

const STORAGE_KEYS = {
  scenarios: 'roofline_studio_v1_scenarios',
  audits: 'roofline_studio_v1_audits',
};

let persistenceMode: PersistenceMode = 'LOCAL_SANDBOX';
let amplifyClient: ReturnType<typeof generateClient<Schema>> | null = null;

/**
 * Attempts to configure AWS Amplify from optional generated `amplify_outputs.json`
 * when deployed on AWS Amplify Hosting / Gen 2 sandbox. Gracefully stays in
 * local sandbox persistence when run offline or before backend provisioning.
 */
export async function initializeAmplifyBridge(): Promise<PersistenceMode> {
  try {
    const res = await fetch('/amplify_outputs.json', { cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const outputs = await res.json();
        if (outputs && typeof outputs === 'object' && outputs.data) {
          Amplify.configure(outputs);
          amplifyClient = generateClient<Schema>();
          persistenceMode = 'AMPLIFY_CLOUD';
          return persistenceMode;
        }
      }
    }
  } catch {
    // Offline or standalone Vite mode — keep local persistence seamlessly.
  }
  persistenceMode = 'LOCAL_SANDBOX';
  return persistenceMode;
}

export function getPersistenceMode(): PersistenceMode {
  return persistenceMode;
}

export const DEFAULT_SCENARIOS: ScenarioInput[] = [
  {
    id: 'scn-aws-g5',
    name: 'AWS g5.xlarge · Qwen2.5-32B',
    hardwareId: 'aws-g5-xlarge',
    gpuCount: 1,
    modelId: 'qwen-2.5-32b',
    weightBits: 4.5,
    kvPrecision: 'INT8',
    contextLength: 8192,
    concurrency: 4,
  },
  {
    id: 'scn-onprem-5090',
    name: 'RTX 5090 · Qwen2.5-32B',
    hardwareId: 'onprem-rtx-5090',
    gpuCount: 1,
    modelId: 'qwen-2.5-32b',
    weightBits: 4.5,
    kvPrecision: 'FP16',
    contextLength: 8192,
    concurrency: 4,
  },
  {
    id: 'scn-aws-p5',
    name: 'AWS p5.48xl · DeepSeek-R1',
    hardwareId: 'aws-p5-48xlarge',
    gpuCount: 8,
    modelId: 'deepseek-r1-671b',
    weightBits: 4.0,
    kvPrecision: 'FP16',
    contextLength: 16384,
    concurrency: 16,
  },
];

export async function loadScenarios(): Promise<ScenarioInput[]> {
  if (amplifyClient && persistenceMode === 'AMPLIFY_CLOUD') {
    try {
      const { data } = await amplifyClient.models.ClusterPlan.list();
      if (data && data.length > 0) {
        return data.slice(0, 4).map((item) => ({
          id: item.id,
          name: item.name,
          hardwareId: item.hardwareId,
          gpuCount: item.gpuCount,
          modelId: item.modelId,
          weightBits: item.weightBits,
          kvPrecision: (item.kvPrecision ?? 'FP16') as ScenarioInput['kvPrecision'],
          contextLength: item.contextLength,
          concurrency: item.concurrency,
        }));
      }
    } catch {
      // Fallback to localStorage on network/auth failure
    }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.scenarios);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SCENARIOS;
}

export async function saveScenarios(scenarios: ScenarioInput[]): Promise<void> {
  try {
    window.localStorage.setItem(STORAGE_KEYS.scenarios, JSON.stringify(scenarios));
  } catch {
    // ignore quota errors
  }
}

export async function loadAuditHistory(): Promise<SavedAuditRecord[]> {
  if (amplifyClient && persistenceMode === 'AMPLIFY_CLOUD') {
    try {
      const { data } = await amplifyClient.models.HardwareAuditRun.list();
      if (data && data.length > 0) {
        return data.map((item) => ({
          id: item.id,
          createdAt: item.createdAt ?? new Date().toISOString(),
          hostLabel: item.hostLabel,
          inputFormat: (item.inputFormat ?? 'NVIDIA_SMI_CSV') as AuditInputFormat,
          verdict: (item.verdict ?? 'WARN') as AuditVerdict,
          gpuName: item.gpuName ?? 'Unknown GPU',
          findingsCount: item.findingsCount,
          summary: item.summary,
          rawExcerpt: item.rawExcerpt,
          findings: JSON.parse(item.findingsJson || '[]'),
        }));
      }
    } catch {
      // Fallback to localStorage
    }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.audits);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function appendAuditRecord(record: SavedAuditRecord): Promise<SavedAuditRecord[]> {
  if (amplifyClient && persistenceMode === 'AMPLIFY_CLOUD') {
    try {
      await amplifyClient.models.HardwareAuditRun.create({
        hostLabel: record.hostLabel,
        inputFormat: record.inputFormat,
        verdict: record.verdict,
        gpuName: record.gpuName,
        findingsCount: record.findingsCount,
        summary: record.summary,
        rawExcerpt: record.rawExcerpt,
        findingsJson: JSON.stringify(record.findings),
      });
    } catch {
      // keep local write below
    }
  }
  const existing = await loadAuditHistory();
  const next = [record, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(STORAGE_KEYS.audits, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function clearAuditHistory(): Promise<void> {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.audits);
  } catch {
    // ignore
  }
}
