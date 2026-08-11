# AI 工作台项目状态

更新时间：2026-08-12

## 当前稳定基线

- 稳定分支：`main`
- 稳定 Commit：`82919c26939866ea1d79321bf8f7fd2bf282a135`
- 稳定 Tag：`ai-workbench-v1.0`（Phase 1 整体稳定基线）
- Production：`https://ai-workbench-sooty.vercel.app`
- Phase 1（Unified Auth Foundation）：已完成、已合并、已部署并封板
- Phase 2.1（AI Intelligence Center）：Active，Task 2.1.2-B 与 Task 2.1.3-A～G 已冻结；Task 2.1.3-H Persistence Extension 的 H-0～H-5 Implementation 已完成并通过人工确认，Final Audit Round 2 已通过，Freeze 已授权

## 当前 Phase 2.1 开发状态

- Current Phase：Phase 2.1 AI Intelligence Center
- Completed：
  - `ai-intelligence-foundation-v2.1.1`
  - `ai-intelligence-ingestion-engine-v2.1.2`
  - Task 2.1.2-B GitHub Ingestion Coverage & Orchestration（已冻结）
  - Task 2.1.3-A Semantic Contract Freeze
  - Task 2.1.3-B Taxonomy Registry
  - Task 2.1.3-C Classifier
  - Task 2.1.3-D Growth Calculator
  - Task 2.1.3-E Ranking Engine
  - Task 2.1.3-F Snapshot / Publication Contract
  - Task 2.1.3-G Manifest / Publication Layer（Completed / Accepted / Frozen）
  - Task 2.1.3-H-0 Pre-Implementation Audit（Completed / Accepted）
  - Task 2.1.3-H-1 Schema（Completed / Accepted）
  - Task 2.1.3-H-2 Migration / Database Types（Completed / Accepted）
  - Task 2.1.3-H-3 Base Persistence Repository（Completed / Accepted）
  - Task 2.1.3-H-4 Lifecycle / Transaction / Recovery（Completed / Accepted）
  - Task 2.1.3-H-5 End-to-End Intelligence Persistence Integration（Completed / Accepted）
- Current Branch：`feature/ai-intelligence-ingestion-v2.1.2`
- Current Status：Task 2.1.2-B Frozen；Task 2.1.3-A～G Completed / Accepted / Frozen；Task 2.1.3-H-0～H-5 Completed / Accepted
- Implementation Phase：COMPLETE
- Final Audit：COMPLETED / PASS（Round 2）
- Release Blockers：NONE（P1-1 / P1-2 CLOSED）
- Current Activity：Task 2.1.3-H Freeze
- Freeze Status：AUTHORIZED
- Next Milestone：NOT AUTHORIZED
- Not Started：
  - Scheduler
  - Cron
  - API
  - UI
  - Legacy Backfill

Task 2.1.3-H-4 已完成并通过人工确认：

- JSONB Capacity Gate
- Manifest Lifecycle
- Atomic Transaction
- Publication State Separation
- Last Known Good
- Explicit Recovery
- Server-only Transaction RPC

## 已封板模块

| 模块 | 当前版本 | Git Tag | Commit ID | 状态 |
| --- | --- | --- | --- | --- |
| Hospital Center（医院挂号） | v1.0 | `hospital-v1.0` | `894e5d9b54db6b8a0c026b1ddbc8e2bd88646e3b` | 已封板 |
| Finance Center（金融中心） | v1.0 | `finance-v1.0` | `b658533d9a50a2c3f6d9da43f0d1f934881280e5` | 已封板 |
| AI Discovery Center（AI 发现中心） | v1.0 | `ai-discovery-v1.0` | `45a81249739e4d9565fc75fb89d72843121b7193` | 已封板 |
| Platform Auth Foundation（统一认证基础） | v1.0 | `platform-auth-v1.0` | `d39f623a3ec7343223bca09c2960c82f7e4ddac4` | 已封板，Production 已验证 |
| Phase 1 整体稳定基线 | v1.0 | `ai-workbench-v1.0` | `82919c26939866ea1d79321bf8f7fd2bf282a135` | 已封板 |
| AI Intelligence Foundation | v2.1.1 | `ai-intelligence-foundation-v2.1.1` | `83a2b9213fb91db6f501b6ab5bf0daf7a060036d` | 已封板 |
| GitHub Ingestion Engine | v2.1.2 | `ai-intelligence-ingestion-engine-v2.1.2` | `35e14967f7872d95a38b199b9fcba2d7bb24e898` | Task 2.1.2-A 已封板 |

## Phase 1：Unified Auth Foundation

已完成：

- 使用 Supabase Auth 的 Email + Password 登录方式。
- 建立基于 Cookie Session 的 Supabase Browser Client 与 Server Client。
- 建立独立的 server-only Admin Client，隔离 Service Role 使用范围。
- 使用 server-only `OWNER_USER_ID` 校验唯一 Workbench Owner，不以邮箱作为最终授权依据。
- 建立统一登录、退出、找回密码、Auth Callback 和重设密码流程。
- 禁止网站公开注册；当前唯一账户由 Supabase 管理端维护。
- Preview 与 Production Auth 流程均已验证，包括登录、Cookie Session、Owner 判断、退出和密码恢复。
- 创建并推送 `platform-auth-v1.0` 封板 Tag。
- 完成 Phase 1 文档同步，并以 `ai-workbench-v1.0` 固定整体稳定基线。

本阶段未修改数据库结构或 RLS Policy。

## 当前边界

Phase 1 只完成统一认证基础设施。全站页面、API、Server Action、Cron 的完整 Owner 访问保护，以及 Hospital Center 独立登录逻辑清理，属于 Phase 2 及后续阶段，当前尚未实施。

## 下一阶段

### Phase 2.1：AI Intelligence Center v1.0

状态：Active。Foundation 与 Task 2.1.2-A GitHub API Ingestion Engine 已完成并封板；Task 2.1.2-B 与 Task 2.1.3-A～G 已冻结；Task 2.1.3-H-0～H-5 Implementation 已完成并通过人工确认；Final Audit Round 2 已通过，P1-1 / P1-2 已关闭，Freeze 已授权。

- Phase 1 已完成并封板。
- Phase 2 架构规划与治理规则已完成。
- `AI_INTELLIGENCE_CENTER_V1_ARCHITECTURE.md` 已确认为 AI Intelligence Center v1.0 权威架构规格。
- `AI_INTELLIGENCE_CENTER_V1_DEVELOPMENT_TASK_BREAKDOWN.md` 已确认开发任务拆分与执行顺序。
- `ai-intelligence-foundation-v2.1.1` 已冻结 Database、Types、RPC、Persistence、Owner Isolation 与 Security Boundary。
- `ai-intelligence-ingestion-engine-v2.1.2` 已冻结 Task 2.1.2-A GitHub API Client、Acquisition、Persistence Integration、Ingestion Lifecycle 与 Explicit Recovery Path。
- Task 2.1.2-B GitHub Ingestion Coverage & Orchestration 已冻结。
- Task 2.1.3-A～F 已完成 Semantic Contract、Taxonomy、Classifier、Growth、Ranking 与 Snapshot Contract，并通过人工确认。
- Task 2.1.3-G Manifest / Publication Layer 已完成、验收并冻结。
- Task 2.1.3-H Persistence Extension 的 H-0 Pre-Implementation Audit、H-1 Schema、H-2 Migration / Database Types、H-3 Base Persistence Repository、H-4 Lifecycle / Transaction / Recovery 与 H-5 End-to-End Intelligence Persistence Integration 已完成并通过人工确认。
- H-4 已冻结 JSONB Capacity Gate、Manifest Lifecycle、Atomic Transaction、Publication State Separation、Last Known Good、Explicit Recovery 与 server-only Transaction RPC 能力。
- Final Audit Remediation Round 1 已完成并通过人工确认；P1-1 Owner Isolation 与 P1-2 Transaction-owned Snapshot Persistence 已关闭。
- Final Audit Round 2 结果为 PASS；当前已授权活动为 Task 2.1.3-H Freeze。
- 下一 Milestone 未授权。
- Task 2.1.3-H Freeze 已授权；Scheduler、Cron、API、UI 与 Legacy Backfill 尚未开始。

Task 2.1.3-H-1～H-5 仅实施已授权的 Snapshot / Manifest Persistence Extension 与 server-side Integration；现有 `github_ai_rankings`、`ai_discovery_snapshots`、Ingestion Engine、B-1～B-6、Classifier、Growth、Ranking Algorithm、Snapshot Contract、Manifest Contract、Owner Isolation、Browser Write Boundary 与 Legacy Compatibility Boundary 保持不变。Foundation Tag 与 Ingestion Engine Tag 保持不变；Task 2.1.3-H Freeze Tag 仅由本次已授权 Freeze 流程创建。
