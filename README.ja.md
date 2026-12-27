# Roofline Studio

[English](README.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**AWS Amplify (`#workplace-efficiency`) 向けに設計された、ハードウェア物理ベースの AI インフラサイジング、36 か月 AWS 対オンプレミス TCO ワークスペース、および決定論的 GPU 障害診断ワークベンチです。**

## Roofline Studio を作った理由

AI エンジニアリングおよびプラットフォーム運用チームは、GPU VRAM 見積もり、クラウドとオンプレミスの 36 か月総保有コスト（TCO）試算、そして現場の `nvidia-smi` や Linux `dmesg` 障害ログの切り分けを、別々の表計算シートやメモに分散させがちです。Roofline Studio はこれら 3 つの実務ワークフローを、第一原理のハードウェア物理モデルと **月額 $0 の AWS Amplify Basic Plan** に対応する Amplify Gen 2 データスキーマを備えた単一のキーボード中心ワークベンチへ統合します。

## 主要モジュール

### 01 // マルチシナリオ・クラスターサイジング & Roofline ベンチ
- 最大 **4 つの配備シナリオ** を並列比較できます。**AWS EC2 GPU インスタンス**（`g5.xlarge` A10G、`g6.xlarge` L4、`p3.2xlarge` V100、`p4d.24xlarge` 8x A100、`p5.48xlarge` 8x H100）と **オンプレミス GPU**（`RTX 5090`、`RTX 4090`、`RTX 3090`、`V100 SXM2`、`B200 SXM`）に対応します。
- **Dense**（`Llama-3.1-8B`、`Qwen2.5-32B`、`Llama-3.3-70B`）および **MoE**（`Qwen3-30B-A3B`、`Mixtral-8x22B`、MLA 圧縮 KV キャッシュを正確に反映した `DeepSeek-R1 671B-A37B`）の総パラメータ・活性パラメータ分離を計算します。
- 重みビット幅（`bpw`）、`FP16`/`INT8`/`INT4` KV キャッシュ、ランタイムオーバーヘッドと余剰/OOM を可視化する VRAM 内訳バー、同時実行数スイープ（`C=1..64`）、および **Tufte スタイル対数スケール Roofline リッジポイント SVG チャート** を備えています。

### 02 // ハードウェアゲート & NVRM Xid フォレンジクスデスク
- 実機の `nvidia-smi --query-gpu=... --format=csv` 出力や Linux カーネルの `dmesg` `NVRM: Xid` ログを貼り付けるだけで、即座に決定論的な **PASS / WARN / FAIL** 判定を行います。
- 定格/既定 TDP を下回る電力制限、有効な `sw_power_cap`/`hw_slowdown`/`hw_thermal_slowdown`/`hw_power_brake_slowdown` フラグ、アイドル時の異常消費電力、温度しきい値、PCIe 世代・レーン幅低下、および公式 NVRM Xid コード（`13`, `31`, `43`, `45`, `48`, `63`, `64`, `74`, `79`, `92`, `94`, `95`, `119`, `120`）ごとの具体的な対処ランブックを提示します。
- 診断履歴は AWS Amplify Gen 2 Data ブリッジへ保存され、オフラインやローカル実行時は自動的にローカルワークスペース保存へフォールバックします。

### 03 // 36 か月 AWS 対オンプレミス TCO・投資回収シミュレーター
- 稼働率スライダー、AWS Savings Plan 割引率、PUE を反映した地域別電力単価（**米国産業用**、**EU 商業用**、**韓国 KEPCO 高圧**）、および Roofline 物理上限に基づく 100 万デコードトークン当たり推定コストを備えた 36 か月累積損益分岐 SVG チャートを提供します。
- 稟議や設計レビューにそのまま貼り付けられる **Markdown** および **JSON** エンジニアリング仕様書をワンクリックでコピー・ダウンロードできます。

### インターフェースとワークフロー設計
- **ATELIER SILICON** デザインシステム：Carbon Dark / Anodized Stone Light のデュアル極性 OKLCH サーフェス、`IBM Plex Sans` + `Pretendard` + `JetBrains Mono`（`tabular-nums`）、ヘアラインマトリクス構成。
- キーボード操作：`Cmd+K` / `Ctrl+K` コマンドパレット、`1`/`2`/`3` モジュール切替、`T` ライト/ダーク切替。
- **LIVE**、**LOADING**（構造スケルトン）、**EMPTY**（実行可能なゼロ状態）、**ERROR**（原因表示とワンクリック復旧）の 4 運用状態を完備。

## アーキテクチャと AWS Amplify Gen 2 スキーマ

| レイヤー | ファイル | 役割 |
|---|---|---|
| バックエンド起点 | `amplify/backend.ts` | Cognito Auth + AppSync/DynamoDB Data の登録 |
| 認証 | `amplify/auth/resource.ts` | メール認証およびゲスト評価アクセス |
| データスキーマ | `amplify/data/resource.ts` | 型付き `ClusterPlan` / `HardwareAuditRun` / `TcoScenario` モデル |
| ビルド定義 | `amplify.yml` | Amplify Hosting Gen 2 バックエンド + Vite フロントエンド構築 |
| 永続化ブリッジ | `src/lib/amplifyStore.ts` | デプロイ時に `amplify_outputs.json` へ自動接続、ローカルではシームレスにフォールバック |

## ローカル構築・テスト・ビルド

```bash
npm install
npm test
npm run build
npm run dev
```

AWS Amplify Gen 2 クラウドサンドボックスの起動（AWS CLI 認証設定が必要）：

```bash
npx ampx sandbox
```

## ハッカソン提出ドキュメント

- [AWS Builder Center 記事 (`#workplace-efficiency`)](docs/BUILDER_CENTER_ARTICLE.md)
- [AWS Agent Toolkit 証明・デプロイガイド](docs/AGENT_TOOLKIT_PROOF_GUIDE.md)
- [デモ動画スクリプト (<2:45)](docs/DEMO_VIDEO_SCRIPT.md)

## ライセンス

MIT License — [LICENSE](LICENSE) を参照してください。
