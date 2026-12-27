# Roofline Studio — Demo Video Script (< 2:45, Faceless Screen Capture)

- **Target Runtime**: `2:30` (strictly under `2:45`)
- **Format**: `1920x1080` 60fps screen capture, Carbon Dark (`ATELIER SILICON`) default with a brief switch to Anodized Stone Light to showcase dual-polarity craft.
- **Audio**: Clean narration (no loud background music, crisp voiceover).

---

## Shot List & Narration

### Shot 1 (0:00 – 0:25) — Problem & Workspace Overview
- **On Screen**: Open Roofline Studio live on the AWS Amplify URL. Hover slowly across the sticky topbar (`01 // SILICON`, `Roofline Studio`, `AMPLIFY SYNC`, `⌘K`) and the 3 loaded reference scenarios (`AWS g5.xlarge`, `RTX 5090`, `AWS p5.48xlarge`).
- **Narration**:
  > "AI infrastructure engineers usually juggle three separate spreadsheets and terminal tabs: GPU memory sizing, raw `nvidia-smi` incident logs, and 36-month cloud versus on-prem cost models. Roofline Studio puts all three into a single AWS Amplify Basic Plan workbench powered by first-principles hardware physics."

### Shot 2 (0:25 – 1:05) — Module 01: Multi-Scenario Cluster Sizing & Roofline Bench
- **On Screen**:
  1. Click `S01` (`AWS g5.xlarge · Qwen2.5-32B`), point to the VRAM Breakdown Bar (`Weights`, `KV Cache INT8`, `Headroom`) and the Log-Log Roofline Ridge-Point SVG chart showing the Decode (`C=4`) and Prefill markers.
  2. Switch `KV Cache Precision` from `INT8` to `FP16` and bump `Concurrency` to `16` to trigger a live **OOM** warning in the VRAM bar and chart.
  3. Click `S03` (`AWS p5.48xl · DeepSeek-R1 671B-A37B`) to highlight MoE active-parameter split (`671B total / 37B active` + MLA compressed KV cache) and scroll briefly over the `C=1..64` concurrency sweep table.
- **Narration**:
  > "In the Cluster Bench, I can compare up to four AWS EC2 and on-prem configurations side by side. Every metric comes from physical bounds: total weights determine whether a model fits in VRAM, while active parameters and KV-cache traffic determine the decode roofline. Changing concurrency or KV precision immediately updates the VRAM headroom bar, the log-log ridge-point chart, and the concurrency sweep from C equals 1 to 64."

### Shot 3 (1:05 – 1:45) — Module 02: Hardware Gate & NVRM Xid Forensics Desk
- **On Screen**:
  1. Press `2` (or click `02 Hardware Gate`). Show the preloaded throttled RTX 5090 CSV returning `FAIL` with `POWER_LIMIT_CAPPED`, `ACTIVE_THROTTLE_FLAG`, `THERMAL_CRITICAL`, and `PCIE_WIDTH_DEGRADED` (`x8 vs x16`).
  2. Click `Sample: dmesg Xid 48/79` to show instant kernel Xid decoding (`XID_48`, `XID_64`, `XID_79`) with copyable remediation commands (`kubectl cordon`, `nvidia-smi -q -d ROW_REMAPPER`).
  3. Click `Save Audit to Workspace History`, then click `Sample: Healthy H100` to show a clean `PASS` verdict.
- **Narration**:
  > "Before trusting a rented or racked GPU, engineers switch to the Hardware Gate desk. Paste raw `nvidia-smi` CSV output or Linux `dmesg` NVRM Xid logs, and Roofline Studio immediately issues a deterministic pass, warn, or fail verdict. Here it catches a 420-watt power cap and an x8 PCIe link drop, or decodes fatal Xid 48 and Xid 79 faults with exact CLI remediation commands, and saves the audit run into workspace history backed by our Amplify Gen 2 data schema."

### Shot 4 (1:45 – 2:15) — Module 03: 36-Month TCO & Payback Simulator
- **On Screen**:
  1. Press `3` (`03 36M TCO`). Slide `Fleet Utilization Duty Cycle` from `65%` down to `25%` and up to `85%`, watching the SVG break-even intersection (`BREAK-EVEN M...`) move dynamically.
  2. Switch `Power Tariff Region` from `US Industrial` to `EU Commercial` and `KR KEPCO HV`.
  3. Click `Copy Engineering Spec (MD)` and briefly flash the `Download .json` button.
- **Narration**:
  > "Finally, the 36-month TCO simulator models AWS EC2 hourly rates and Savings Plan discounts against on-prem CapEx, facility PUE, and regional industrial electricity tariffs in the US, EU, and Korea. Moving the utilization slider shows the exact payback month, and one click exports a ready-to-share Markdown or JSON engineering spec sheet."

### Shot 5 (2:15 – 2:30) — Keyboard Craft, Dual Polarity & $0/mo Amplify Wrap-Up
- **On Screen**:
  1. Press `Ctrl+K` / `Cmd+K` to open the Command Palette, filter `Stone Light`, press Enter to flip to Anodized Stone Light mode.
  2. Click `LOADING` -> `EMPTY` -> `ERROR` -> `LIVE` briefly on the operational state strip.
  3. Return to Carbon Dark `LIVE` view showing the Roofline chart.
- **Narration**:
  > "With a `Cmd+K` command palette, Carbon Dark and Anodized Stone Light modes, complete loading, empty, and error states, and zero idle server costs on the AWS Amplify Basic Plan, Roofline Studio turns daily GPU planning and triage into a two-minute workflow. Thanks for watching."
