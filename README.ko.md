# Roofline Studio

[English](README.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**AWS Amplify(`#workplace-efficiency`)를 위해 설계된 하드웨어 물리 기반 AI 인프라 사이징, 36개월 AWS vs 온프레미스 TCO 워크스페이스 및 결정론적 GPU 장애 진단 워크벤치입니다.**

## 왜 Roofline Studio인가

AI 엔지니어링 및 플랫폼 팀은 GPU VRAM 산정, 클라우드와 온프레미스 간 36개월 총소유비용(TCO) 비교, 그리고 현장에서 수집한 `nvidia-smi` 및 Linux `dmesg` 로그 진단을 서로 다른 스프레드시트와 메모장에 흩어놓고 작업하는 경우가 많습니다. Roofline Studio는 이 세 가지 핵심 업무를 제1원리 하드웨어 물리 모델과 **월 $0 AWS Amplify Basic Plan** 기준에 맞춘 Amplify Gen 2 데이터 스키마 기반의 단일 키보드 중심 워크벤치로 통합합니다.

## 핵심 모듈

### 01 // 멀티 시나리오 클러스터 사이징 & Roofline 벤치
- 최대 **4개의 배포 시나리오**를 나란히 비교합니다. **AWS EC2 GPU 인스턴스**(`g5.xlarge` A10G, `g6.xlarge` L4, `p3.2xlarge` V100, `p4d.24xlarge` 8x A100, `p5.48xlarge` 8x H100)와 **온프레미스 GPU**(`RTX 5090`, `RTX 4090`, `RTX 3090`, `V100 SXM2`, `B200 SXM`)를 모두 지원합니다.
- **Dense**(`Llama-3.1-8B`, `Qwen2.5-32B`, `Llama-3.3-70B`) 및 **MoE**(`Qwen3-30B-A3B`, `Mixtral-8x22B`, MLA 압축 KV 캐시를 반영한 `DeepSeek-R1 671B-A37B`)의 전체/활성 파라미터 분리를 정확히 계산합니다.
- 가중치 비트폭(`bpw`), `FP16`/`INT8`/`INT4` KV 캐시, 런타임 오버헤드 및 여유/OOM 한계를 시각화하는 VRAM 분해 막대, 동시성 스윕(`C=1..64`), 그리고 **Tufte 스타일 Log-Log Roofline Ridge-Point SVG 차트**를 제공합니다.

### 02 // 하드웨어 게이트 & NVRM Xid 포렌식 데스크
- 실제 `nvidia-smi --query-gpu=... --format=csv` 출력 또는 Linux 커널 `dmesg` `NVRM: Xid` 로그를 붙여넣으면 즉시 결정론적 **PASS / WARN / FAIL** 판정을 내립니다.
- 기본/정격 TDP 미만의 전력 제한, 활성 `sw_power_cap`/`hw_slowdown`/`hw_thermal_slowdown`/`hw_power_brake_slowdown` 플래그, 비정상 유휴 전력, 온도 임계치, PCIe 세대/레인 폭 저하, 그리고 공식 NVRM Xid 코드(`13`, `31`, `43`, `45`, `48`, `63`, `64`, `74`, `79`, `92`, `94`, `95`, `119`, `120`)별 즉각 실행 가능한 조치 런북을 출력합니다.
- 진단 이력을 AWS Amplify Gen 2 Data 브리지에 저장하며, 오프라인 또는 로컬 실행 시 자동으로 로컬 워크스페이스 저장소로 폴백합니다.

### 03 // 36개월 AWS vs 온프레미스 TCO 및 손익분기 시뮬레이터
- 가동률 슬라이더, AWS Savings Plan 할인율, PUE가 반영된 지역별 산업용 전기요금(**미국 산업용**, **EU 상업용**, **한국 KEPCO 고압**), 그리고 Roofline 물리 처리량 기반 100만 디코드 토큰당 추정 비용을 포함한 36개월 누적 손익분기 SVG 차트를 제공합니다.
- 사내 품의 및 아키텍처 리뷰에 바로 첨부할 수 있는 **Markdown** 및 **JSON** 엔지니어링 스펙 시트를 원클릭 복사·다운로드할 수 있습니다.

### 인터페이스 및 워크플로 완성도
- **ATELIER SILICON** 디자인 시스템 적용: Carbon Dark / Anodized Stone Light 듀얼 극성 OKLCH 표면, `IBM Plex Sans` + `Pretendard` + `JetBrains Mono`(`tabular-nums`), 헤어라인 매트릭스 레이아웃.
- 키보드 중심 단축키: `Cmd+K` / `Ctrl+K` 커맨드 팔레트, `1`/`2`/`3` 모듈 전환, `T` 라이트/다크 전환.
- **LIVE**, **LOADING**(구조적 스켈레톤), **EMPTY**(실행 가능한 제로 스테이트), **ERROR**(진단 원인 및 원클릭 복구) 4대 운영 상태 완비.

## 아키텍처 및 AWS Amplify Gen 2 스키마

| 계층 | 파일 | 역할 |
|---|---|---|
| 백엔드 진입점 | `amplify/backend.ts` | Cognito Auth + AppSync/DynamoDB Data 등록 |
| 인증 | `amplify/auth/resource.ts` | 이메일 로그인 및 게스트 평가 권한 |
| 데이터 스키마 | `amplify/data/resource.ts` | `ClusterPlan`, `HardwareAuditRun`, `TcoScenario` 타입 모델 |
| 빌드 명세 | `amplify.yml` | Amplify Hosting Gen 2 백엔드 + Vite 프론트엔드 파이프라인 |
| 저장소 브리지 | `src/lib/amplifyStore.ts` | 배포 시 `amplify_outputs.json` 자동 연결, 로컬 실행 시 자동 로컬 폴백 |

## 로컬 설치, 테스트 및 빌드

```bash
npm install
npm test
npm run build
npm run dev
```

AWS Amplify Gen 2 클라우드 샌드박스 실행 시(AWS CLI 자격 증명 구성 필요):

```bash
npx ampx sandbox
```

## 해커톤 제출 문서

- [AWS Builder Center 아티클 (`#workplace-efficiency`)](docs/BUILDER_CENTER_ARTICLE.md)
- [AWS Agent Toolkit 증빙 및 배포 가이드](docs/AGENT_TOOLKIT_PROOF_GUIDE.md)
- [데모 영상 스크립트 (<2:45)](docs/DEMO_VIDEO_SCRIPT.md)

## 라이선스

MIT License — [LICENSE](LICENSE) 참조.
