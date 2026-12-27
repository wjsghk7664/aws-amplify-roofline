# Roofline Studio: Turning GPU Capacity Spreadsheets, Incident Logs, and 36-Month TCO Models into One $0/mo AWS Amplify Workbench

**Category Tag**: `#workplace-efficiency`

## 1. Overview

Roofline Studio is a full-stack web application built with Vite, React, TypeScript, and AWS Amplify Gen 2 (`amplify/backend.ts`, Amazon Cognito auth, and typed AppSync/DynamoDB data models). It brings together three recurring engineering workflows that normally live in disconnected spreadsheets and terminal scratchpads:

1. **Multi-Scenario Cluster Sizing and Roofline Bench**: Side-by-side comparison of up to four deployment configurations across AWS EC2 GPU instances (`g5.xlarge`, `g6.xlarge`, `p3.2xlarge`, `p4d.24xlarge`, `p5.48xlarge`) and on-premises GPUs (`RTX 5090`, `RTX 4090`, `RTX 3090`, `V100 SXM2`, `B200 SXM`). It separates total parameters from active parameters for sparse MoE models, calculates exact GQA and Multi-head Latent Attention (MLA) KV-cache memory in FP16, INT8, and INT4, and plots every scenario on a log-log Roofline Ridge-Point SVG chart.
2. **Hardware Gate and NVRM Xid Forensics Desk**: A deterministic parser for raw `nvidia-smi` CSV snapshots and Linux `dmesg` `NVRM: Xid` kernel logs. It returns a clear `PASS`, `WARN`, or `FAIL` hardware gate verdict, highlights power-limit caps, active hardware slowdown bits, abnormal idle draw, and PCIe lane width drops, and pairs every detected NVRM Xid code (`13`, `31`, `48`, `63`, `64`, `74`, `79`, `92`, `94`, `95`, `119`, `120`) with a concrete CLI remediation runbook.
3. **36-Month AWS vs. On-Prem TCO and Payback Simulator**: An interactive cumulative break-even curve combining editable EC2 hourly rates, Savings Plan discounts, nonlinear GPU power draw (`18%` idle plus `72%` load scaling) adjusted by facility PUE, regional industrial electricity tariffs (US Industrial, EU Commercial, South Korea KEPCO HV), and one-click Markdown and JSON engineering spec exports.

## 2. The Problem and Why It Matters

Teams deploying open-weight language models spend a surprising amount of engineering time repeating the same manual arithmetic before and after provisioning GPUs. Sizing mistakes are expensive in both directions: under-estimating KV-cache growth at 16K or 32K context across concurrent requests triggers out-of-memory failures during load testing, while over-provisioning multi-GPU instances without checking the memory-bandwidth ridge point wastes thousands of dollars per month.

On the operational side, a single degraded host can silently poison benchmark runs or production latency. A rented or racked GPU with a software power cap below rated TDP, a PCIe x16 card trained down to x8, or a single uncorrectable double-bit ECC fault (`Xid 48`) or bus drop (`Xid 79`) is easy to miss when engineers eyeball raw console output under deadline pressure. Putting physical capacity math, pre-flight hardware gate parsing, and 36-month TCO modeling in a single workspace cuts review friction across infrastructure engineers, SREs, and finance reviewers.

## 3. My Honest "Aha" Moment

My first prototype treated hardware sizing and incident forensics as separate pages with completely different assumptions. While testing the Roofline math against sparse Mixture-of-Experts architectures like `Qwen3-30B-A3B` and `DeepSeek-R1 671B-A37B`, I caught an easy modeling trap: total parameter count governs whether weights fit in VRAM, while *active* parameter count per token governs decode memory traffic and arithmetic intensity. Separating `totalParamsB` from `activeParamsB` and adding exact MLA latent KV dimension support (`61 layers x 576 latent dims`) made the VRAM bar and the decode roofline line up with real silicon behavior immediately.

The second realization came while wiring the AWS Amplify Gen 2 persistence layer. Infrastructure engineers often want to open a sizing tool during an incident or air-gapped planning meeting without creating an account first, yet still want team-shared audit records once deployed on Amplify Hosting. Building a thin bridge (`src/lib/amplifyStore.ts`) that dynamically checks for `amplify_outputs.json` at startup and falls back cleanly to browser `localStorage` meant the exact same codebase runs at full fidelity locally, in static previews, and in a live Amplify Gen 2 stack with zero configuration errors.

## 4. A Practical Community Tip for AWS Amplify Builders

If you are building a data-driven workplace tool with AWS Amplify Gen 2 (`@aws-amplify/backend`) and the Agent Toolkit for AWS (`aws/agent-toolkit-for-aws`), keep your deterministic calculation and log-parsing engines in pure, dependency-free TypeScript modules under `src/lib/` and run Vitest unit tests against them before touching UI wiring. Then bind your Amplify `a.schema(...)` models (`ClusterPlan`, `HardwareAuditRun`, `TcoScenario`) behind a small persistence adapter that reads `amplify_outputs.json` only when present.

Two practical benefits show up right away:
- Your CI pipeline and local `npm test` run in under a second with zero AWS credentials required.
- For GPU incident triage, standardize a single copyable `nvidia-smi --query-gpu=... --format=csv` command that pulls `power.limit`, `power.default_limit`, all four `clocks_event_reasons.*` flags, and both `pcie.link.gen/width` current and max columns in one paste. Catching a power-capped or x8-degraded node in five seconds saves hours of debugging downstream.

## 5. What I Learned and What I Would Do Differently

Working strictly with first-principles formulas forced me to be transparent about every modeling assumption. Instead of hiding multi-GPU communication overhead, Roofline Studio explicitly surfaces the interconnect efficiency factor (`NVLink` vs. `PCIe Gen5/Gen4/Gen3`) right beneath the Roofline plot and clearly marks cloud hourly rates and on-prem CapEx baselines as reference inputs.

What I would do differently in a second iteration:
- Add direct upload and batch parsing for multi-node `nvidia-smi -q -x` XML dumps and multi-host CSV bundles so SREs can audit an entire 8-node cluster in one drop instead of pasting per host.
- Add organization-level Amplify Auth groups (`allow.group('infra-reviewers')`) on top of the current owner/guest authorization rules so procurement and platform teams can review saved `TcoScenario` and `HardwareAuditRun` snapshots in shared folders.
- Support custom JSON model profile imports directly from a Hugging Face `config.json` file so newly released architectures work without editing the catalog.

## 6. Exact Operating Cost on AWS Amplify Basic Plan ($0/month)

Roofline Studio is engineered to cost **$0.00/month** to host and evaluate on the **AWS Amplify Basic Plan** (Free Tier):

- **Frontend Hosting & Global CDN (AWS Amplify Hosting)**: Static Vite bundle (`dist/` verified at `431.3 KB` total uncompressed across HTML/CSS/JS, `131.3 KB` gzipped). Fits comfortably within the AWS Amplify free-tier build minutes, storage, and monthly data transfer allowance for team and hackathon usage.
- **Compute Cost**: **$0.00/month**. All Roofline physics, `nvidia-smi` / `dmesg` parsing, SVG rendering, and 36-month TCO math execute deterministically client-side in the browser, eliminating idle GPU servers or Lambda cold-start overhead.
- **Backend Persistence (AWS Amplify Gen 2 Auth + AppSync + DynamoDB)**: `ClusterPlan`, `HardwareAuditRun`, and `TcoScenario` store compact JSON records (~1-4 KB per item). For individual and small-team engineering workspaces (hundreds of scenarios and audit logs per month), Amazon Cognito MAUs, AWS AppSync queries/mutations, and DynamoDB on-demand read/write units remain inside the AWS Free Tier envelope (**$0/month**).
- **Zero External Paid APIs**: No third-party LLM API keys or paid SaaS dependencies are required to run any feature.

---

*Built for the AWS Amplify Your Ideas Hackathon under `#workplace-efficiency`.*
