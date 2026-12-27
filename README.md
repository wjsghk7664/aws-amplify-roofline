# Roofline Studio

[English](README.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**Hardware-first AI infrastructure planning, 36-month AWS vs. on-prem TCO workspace, and deterministic GPU incident diagnostic bench built for AWS Amplify (`#workplace-efficiency`).**

## Why Roofline Studio

AI engineering and platform teams spend hours reconciling scattered spreadsheets for GPU memory sizing, cloud vs. hardware capex trade-offs, and raw `nvidia-smi` or Linux `dmesg` incident logs. Roofline Studio puts all three daily workflows into one keyboard-first workbench backed by first-principles hardware physics and an AWS Amplify Gen 2 data schema designed to operate within the **$0/month AWS Amplify Basic Plan**.

## Core Modules

### 01 // Multi-Scenario Cluster Sizing & Roofline Bench
- Compare up to **4 saved deployment scenarios** side by side across **AWS EC2 GPU instances** (`g5.xlarge` A10G, `g6.xlarge` L4, `p3.2xlarge` V100, `p4d.24xlarge` 8x A100, `p5.48xlarge` 8x H100) and **on-prem GPUs** (`RTX 5090`, `RTX 4090`, `RTX 3090`, `V100 SXM2`, `B200 SXM`).
- Models both **Dense** (`Llama-3.1-8B`, `Qwen2.5-32B`, `Llama-3.3-70B`) and **MoE** (`Qwen3-30B-A3B`, `Mixtral-8x22B`, `DeepSeek-R1 671B-A37B` with MLA compressed KV cache) parameter topologies.
- Exact VRAM breakdown (model weights by bits-per-weight, `FP16`/`INT8`/`INT4` KV cache, runtime overhead, and headroom/OOM margin), concurrency sweep (`C=1..64`), and an interactive **Tufte Log-Log Roofline Ridge-Point SVG chart**.

### 02 // Hardware Gate & NVRM Xid Forensics Desk
- Paste raw `nvidia-smi --query-gpu=... --format=csv` telemetry or Linux kernel `dmesg` `NVRM: Xid` logs for an immediate deterministic **PASS / WARN / FAIL** verdict.
- Flags power-limit caps below default/rated TDP, active `sw_power_cap`/`hw_slowdown`/`hw_thermal_slowdown`/`hw_power_brake_slowdown` bits, abnormal idle power draw, thermal limits, PCIe generation/lane-width degradation, and official NVRM Xid codes (`13`, `31`, `43`, `45`, `48`, `63`, `64`, `74`, `79`, `92`, `94`, `95`, `119`, `120`) with concrete remediation commands.
- Persists audit runs to workspace history via the AWS Amplify Gen 2 Data bridge (with automatic local sandbox fallback when offline).

### 03 // 36-Month AWS vs. On-Prem TCO & Payback Simulator
- Interactive cumulative 36-month SVG break-even chart with duty-cycle utilization slider, AWS Savings Plan discount, PUE-adjusted regional electricity tariffs (**US Industrial**, **EU Commercial**, **KR KEPCO HV**), and roofline-derived estimated cost per 1M decode tokens.
- One-click copy or download of **Markdown** and **JSON** engineering spec sheets for procurement reviews.

### Interface & Workflow Craft
- **ATELIER SILICON** design system: dual-polarity Carbon Dark and Anodized Stone Light OKLCH surfaces, `IBM Plex Sans` + `Pretendard` + `JetBrains Mono` with `tabular-nums`, and hairline matrices.
- Full keyboard navigation: `Cmd+K` / `Ctrl+K` Command Palette, `1`/`2`/`3` module hotkeys, `T` light/dark toggle.
- Complete **LIVE**, **LOADING** (structural skeleton), **EMPTY** (actionable zero-state), and **ERROR** (diagnostic recovery) states.

## Architecture & AWS Amplify Gen 2 Schema

| Layer | File | Purpose |
|---|---|---|
| Backend entry | `amplify/backend.ts` | Registers Cognito Auth + AppSync/DynamoDB Data |
| Auth | `amplify/auth/resource.ts` | Email login + guest evaluation access |
| Data schema | `amplify/data/resource.ts` | Typed `ClusterPlan`, `HardwareAuditRun`, `TcoScenario` models |
| Build spec | `amplify.yml` | Amplify Hosting Gen 2 backend + Vite frontend pipeline |
| Persistence bridge | `src/lib/amplifyStore.ts` | Auto-connects to `amplify_outputs.json` when deployed; falls back seamlessly to local workspace persistence |

## Local Setup, Tests & Build

```bash
npm install
npm test
npm run build
npm run dev
```

To run an AWS Amplify Gen 2 cloud sandbox locally (requires configured AWS CLI credentials):

```bash
npx ampx sandbox
```

## Hackathon Submission Docs

- [AWS Builder Center Article (`#workplace-efficiency`)](docs/BUILDER_CENTER_ARTICLE.md)
- [AWS Agent Toolkit Proof & Deploy Guide](docs/AGENT_TOOLKIT_PROOF_GUIDE.md)
- [Demo Video Script (<2:45)](docs/DEMO_VIDEO_SCRIPT.md)

## License

MIT License — see [LICENSE](LICENSE).
