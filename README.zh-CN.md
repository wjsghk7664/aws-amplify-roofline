# Roofline Studio

[English](README.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**面向 AWS Amplify (`#workplace-efficiency`) 构建的硬件物理优先 AI 基础设施容量规划、36 个月 AWS 与本地部署 TCO 工作区及确定性 GPU 故障诊断工作台。**

## 为什么构建 Roofline Studio

AI 工程与平台团队常常需要在零散的电子表格和终端笔记之间反复切换，以核算 GPU 显存占用、评估云实例与本地硬件的 36 个月总拥有成本（TCO），并排查原始 `nvidia-smi` 或 Linux `dmesg` 故障日志。Roofline Studio 将这三项核心日常工作流整合进单一键盘优先工作台，基于第一性原理硬件物理模型与兼容 **AWS Amplify Basic Plan（$0/月）** 的 Amplify Gen 2 数据架构运行。

## 核心模块

### 01 // 多场景集群容量规划与 Roofline 基准台
- 支持最多 **4 套部署方案** 并排对比，覆盖 **AWS EC2 GPU 实例**（`g5.xlarge` A10G、`g6.xlarge` L4、`p3.2xlarge` V100、`p4d.24xlarge` 8x A100、`p5.48xlarge` 8x H100）与 **本地部署 GPU**（`RTX 5090`、`RTX 4090`、`RTX 3090`、`V100 SXM2`、`B200 SXM`）。
- 精确区分 **稠密模型**（`Llama-3.1-8B`、`Qwen2.5-32B`、`Llama-3.3-70B`）与 **MoE 稀疏模型**（`Qwen3-30B-A3B`、`Mixtral-8x22B`、包含 MLA 压缩 KV 缓存建模的 `DeepSeek-R1 671B-A37B`）的总参数与激活参数。
- 提供精确的显存拆分条（按位宽 `bpw` 计算的权重、`FP16`/`INT8`/`INT4` KV 缓存、运行时开销与余量/OOM 告警）、并发扩展扫描（`C=1..64`）以及 **Tufte 风格对数坐标 Roofline 脊点 SVG 图表**。

### 02 // 硬件门禁与 NVRM Xid 故障取证台
- 粘贴真实 `nvidia-smi --query-gpu=... --format=csv` 遥测或 Linux 内核 `dmesg` `NVRM: Xid` 日志，立即生成确定性 **PASS / WARN / FAIL** 判定。
- 自动检测低于默认/额定 TDP 的功耗上限、处于激活状态的 `sw_power_cap`/`hw_slowdown`/`hw_thermal_slowdown`/`hw_power_brake_slowdown` 降频标志、空载高功耗异常、温度阈值、PCIe 代际/通道宽度降级，以及官方 NVRM Xid 故障码（`13`、`31`、`43`、`45`、`48`、`63`、`64`、`74`、`79`、`92`、`94`、`95`、`119`、`120`）与可执行处置手册。
- 通过 AWS Amplify Gen 2 Data 桥接保存审计历史记录；在离线或本地独立运行时自动无感回退至本地存储。

### 03 // 36 个月 AWS 与本地部署 TCO 及回本模拟器
- 交互式 36 个月累计成本 SVG 盈亏平衡曲线，支持负载利用率滑块、AWS Savings Plan 折扣、含 PUE 的区域电价（**美国工业电价**、**欧盟商业电价**、**韩国 KEPCO 高压电价**）以及基于 Roofline 物理上限估算的每百万解码 Token 成本。
- 一键复制或下载 **Markdown** 与 **JSON** 工程规格单，直接用于采购和架构评审。

### 界面与操作体验
- **ATELIER SILICON** 设计体系：Carbon Dark 与 Anodized Stone Light 双极性 OKLCH 表面、`IBM Plex Sans` + `Pretendard` + `JetBrains Mono`（`tabular-nums` 等宽数字）以及细线矩阵排版。
- 键盘优先操作：`Cmd+K` / `Ctrl+K` 命令面板、`1`/`2`/`3` 模块切换、`T` 深浅色切换。
- 完整覆盖 **LIVE**、**LOADING**（结构骨架）、**EMPTY**（可操作零状态）与 **ERROR**（诊断信息与一键恢复）四种运行状态。

## 架构与 AWS Amplify Gen 2 模型

| 层级 | 文件 | 职责 |
|---|---|---|
| 后端入口 | `amplify/backend.ts` | 注册 Cognito Auth 与 AppSync/DynamoDB Data |
| 认证 | `amplify/auth/resource.ts` | 邮箱登录与访客评估权限 |
| 数据模型 | `amplify/data/resource.ts` | 强类型 `ClusterPlan`、`HardwareAuditRun`、`TcoScenario` |
| 构建配置 | `amplify.yml` | Amplify Hosting Gen 2 后端与 Vite 前端流水线 |
| 持久化桥接 | `src/lib/amplifyStore.ts` | 部署后自动接入 `amplify_outputs.json`，本地运行时无缝回退 |

## 本地安装、测试与构建

```bash
npm install
npm test
npm run build
npm run dev
```

启动 AWS Amplify Gen 2 本地云沙箱（需先配置 AWS CLI 凭证）：

```bash
npx ampx sandbox
```

## 黑客松提交文档

- [AWS Builder Center 文章 (`#workplace-efficiency`)](docs/BUILDER_CENTER_ARTICLE.md)
- [AWS Agent Toolkit 验证与部署指南](docs/AGENT_TOOLKIT_PROOF_GUIDE.md)
- [演示视频脚本 (<2:45)](docs/DEMO_VIDEO_SCRIPT.md)

## 许可证

MIT License — 详见 [LICENSE](LICENSE)。
