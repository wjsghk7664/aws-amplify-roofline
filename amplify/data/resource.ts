import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
  ClusterPlan: a
    .model({
      name: a.string().required(),
      hardwareId: a.string().required(),
      gpuCount: a.integer().required(),
      modelId: a.string().required(),
      weightBits: a.float().required(),
      kvPrecision: a.enum(['FP16', 'INT8', 'INT4']),
      contextLength: a.integer().required(),
      concurrency: a.integer().required(),
      vramUsedGiB: a.float().required(),
      vramTotalGiB: a.float().required(),
      decodeTokPerSec: a.float().required(),
      prefillTokPerSec: a.float().required(),
      bottleneck: a.enum(['MEMORY', 'COMPUTE', 'OOM']),
      notes: a.string(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.guest().to(['read', 'create', 'delete']),
    ]),

  HardwareAuditRun: a
    .model({
      hostLabel: a.string().required(),
      inputFormat: a.enum(['NVIDIA_SMI_CSV', 'DMESG_XID', 'MIXED']),
      verdict: a.enum(['PASS', 'WARN', 'FAIL']),
      gpuName: a.string(),
      findingsCount: a.integer().required(),
      summary: a.string().required(),
      rawExcerpt: a.string().required(),
      findingsJson: a.string().required(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.guest().to(['read', 'create', 'delete']),
    ]),

  TcoScenario: a
    .model({
      label: a.string().required(),
      awsHardwareId: a.string().required(),
      onPremHardwareId: a.string().required(),
      gpuCount: a.integer().required(),
      utilizationPct: a.float().required(),
      tariffRegion: a.enum(['US_INDUSTRIAL', 'EU_AVG', 'KR_KEPCO']),
      pue: a.float().required(),
      aws36mUsd: a.float().required(),
      onPrem36mUsd: a.float().required(),
      paybackMonths: a.float(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.guest().to(['read', 'create', 'delete']),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
