# AI 工作台项目状态

更新时间：2026-09-09

## Creator Center v1 当前开发状态

2026-09-12 当前状态：Bilibili Source — abandoned / removed；Xiaohongshu Source Adapter — abandoned / discontinued / removed。浏览器辅助采集的本地控制不稳定，继续投入不符合当前优先级。Creator 平台无关基础能力保留，当前暂无正式外部平台 Source Adapter，等待用户重新选择数据源；不继续排查或开发任何平台。代码恢复至 `creator-platform-neutral-foundation-v1.0`，Tag 不变。见 [清理记录](docs/change-records/creator-v1/xiaohongshu-discontinued.md)。

### Historical / Superseded — 以下小红书计划与 Phase 1.2 状态已终止，不是 active / blocked / pending 任务

2026-09-12：用户授权 Phase 1.2。本地新增搜索会话拒绝旧结果校验与独立 `discovery_sample` 输入/展示；严格窗口算法不变，无数据库迁移。真实 A → B → A 尚未通过，未导入真实数据、未部署本轮 Preview。基线仍为 `creator-platform-neutral-foundation-v1.0`，本轮改动未提交；验证结果见 [Phase 1.2](docs/change-records/creator-v1/phase-1-2.md)。以下“等待小红书授权”为检查点时的 Historical 状态，已被本轮有限授权取代，不能解释为完整采集器已完成。

用户已验收平台无关化清理，授权独立 Annotated Tag 检查点 `creator-platform-neutral-foundation-v1.0` 与 feature 分支推送。此检查点不代表产品整体完成或真实数据验收；小红书 Adapter 仍等待下一次确认。见 [检查点记录](docs/change-records/creator-v1/source-neutral-cleanup.md)。

2026-09-11 当前方向：B站退出 v1 数据源，进行本地平台无关化清理；保留 Creator 通用链路，不改数据库及其他 Center。小红书为下一数据源方向，但本轮不实现采集器。清理版本尚未部署，原 Preview 验收状态保持；真实外部数据尚未写入。见 [当前契约](docs/creator-center/README.md)。

最新治理同步（2026-09-11）：Preview 已部署且 READY；Owner 登录、Creator 页面及空历史读取已验证。RPC 数据库追加／读取／最小权限测试已通过；网站真实外部平台数据写入尚未完成，不能认定 Creator Center 已完成。Production 未修改。依据：[Preview 应用验收记录](docs/change-records/creator-v1/preview-app-preparation.md)。

以下 2026-09-09 / 2026-09-10 准备状态为 Historical / Superseded，保留阶段事实；以本段及后续验收记录为当前状态。

2026-09-10 最新：Preview 定向权限修复完成，数据库验收与全回归通过；service_role 仅 SELECT + RPC EXECUTE，测试数据残留 0，原 16 表 schema 未变。网站真实导入前仍需核对独立 Preview 应用配置与 Owner 登录；未导入真实数据、未操作 Production。见 [最小权限验收](docs/change-records/creator-v1/least-privilege-acceptance.md)。此前权限阻塞与准备状态保留为 Historical / Superseded。

- 2026-09-09 用户已通过人工 Observation MVP **本地实现验收**，不扩功能、不打 Tag。真实数据验收准备见 [准备状态](docs/creator-center/ACCEPTANCE_PREPARATION.md)：Supabase 登录已完成，已找到独立 ai-workbench-preview 项目；该项目暂停且浏览器控制超时，恢复尚未确认，未执行迁移；依赖 7 项已评估，Next 跨次版本升级暂停，未改依赖。

- 当前工作分支：`feature/creator-center-v1`。AI Release 段落中的分支／Hash 是该模块历史冻结记录，不代表当前 Creator 工作分支。
- 当前授权：人工提供 B站固定搜索 Observation，支持人工表单与 JSON 导入；先前自动 Collector 方案为 Historical / Superseded。
- 本地实现：角色／IP／别名、保守 Candidate 发现、不可变 Snapshot、版本化 24h/3d/7d 趋势、四榜、Planning 与证据 Brief。
- 验收状态：本地代码验证；尚无用户提供的连续真实批次，不能认定真实趋势核心验收已完成。无新增 Release / Freeze Tag。
- 数据库：新增 additive migration，仅在隔离本地 PostgreSQL 验证；未应用到现有 Supabase、Preview 或 Production。
- 交付说明及限制：[Creator Center](docs/creator-center/README.md)；提交、测试与回滚：[变更记录](docs/change-records/creator-v1/implementation.md)。
- 冻结边界：AI Intelligence 业务、Contract、Cron 与 API 不变；Hospital、Finance、Auth 不变。没有生产部署、GitHub push 或 main 合并。
- 历史 Phase 3 通用引擎仍未授权；本次是用户独立授权的 Creator 领域 MVP，不开启通用引擎路线。

## 治理澄清（2026-09-08）

经用户确认，当前 Cron / API 状态以最终 `ai-intelligence-center-personal-v1.0` Release / Freeze、当前实现与部署配置为依据：每日 Cron 已启用，Owner 只读入口与 Internal Cron refresh 入口已分离，见 `ARCHITECTURE.md`。下文旧阶段的未开始 / 未授权状态保留为 Historical / Superseded，不代表当前调度授权。此次仅同步文档，未改变代码、Contract、数据库、部署配置或历史 Tag，也未重新验证线上运行状态。

## 本地界面改版（2026-09-08，待视觉验收）

- 用户授权：将现有网站调整为原神游戏 UI 氛围。
- 实现：星旅手册主题，统一导航、章节首页、认证页、医院表单、金融卡片及 AI 榜单视觉。
- 分支：`feature/ai-intelligence-ingestion-v2.1.2`。
- 边界：仅呈现层；不扩展冻结 AI 业务能力，不修改 API、数据库、Migration、权限与调度。
- 状态：本地改版完成，尚未部署或创建新 Tag，历史稳定基线保持原样。
- 验证与限制：见 `docs/UI_JOURNAL_THEME_CHANGE.md`。

## 当前稳定基线

- 稳定分支：`main`
- 稳定 Commit：`82919c26939866ea1d79321bf8f7fd2bf282a135`
- 稳定 Tag：`ai-workbench-v1.0`（Phase 1 整体稳定基线）
- Production：`https://ai-workbench-sooty.vercel.app`
- Phase 1（Unified Auth Foundation）：已完成、已合并、已部署并封板
- Phase 2.1（AI Intelligence Center）：Completed / Frozen，Task 2.1.3-H 已由 `ai-intelligence-ingestion-v2.1.3` 正式冻结

## AI Intelligence Center Personal v1.0 Release 状态

- Product Direction：AI Intelligence Center Personal（个人 GitHub AI 分类排行榜）
- Current Mode：Completion Mode / AI module development stopped after release
- Current Phase：AI Intelligence Center Personal v1.0 Release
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
  - Task 2.1.3-H Freeze（Completed / Frozen）
  - `ai-intelligence-ingestion-v2.1.3`
  - Task 2.2.1 GitHub Source Adapter（Completed / Accepted）
  - Task 2.2.2 Scheduler Design Audit（Completed / Accepted）
  - Task 2.2.2 Governance Resolution（Completed / Accepted）
  - Task 2.2.2-P1 Claim Schema Design（Completed / Accepted）
  - Task 2.2.2-P1 Migration Implementation（Completed / Accepted）
  - Task 2.2.2 Claim Control Plane Design（Completed / Accepted）
  - Task 2.2.2 Claim Control Plane Implementation（Completed / Accepted）
  - Task 2.2.2 Scheduler Runtime Implementation（Completed / Accepted）
  - Task 2.2.2 Pipeline Execution（Completed / Accepted）
  - Task 2.2.3 Source Artifact Persistence（Completed / Accepted）
  - Task 2.2.4 Dashboard API Design（Completed / Accepted；Design Only）
  - Task 2.2.5 Category Projection / Taxonomy Design（Completed / Accepted；Design Only）
  - Task 2.2.6 Category Projection Implementation（Completed / Accepted）
  - Task 2.2.7 Dashboard API Implementation（Completed / Accepted）
  - Task 2.2.8 Dashboard UI Implementation（Completed / Accepted / Frozen）
  - Phase 2.2 AI Discovery Dashboard v1.0（Completed / Accepted / Frozen）
  - Task 2.3-A Semantic Bundle v2（Completed / Accepted / Frozen）
  - Task 2.3-B Registry Attribution v2（Completed / Accepted / Frozen）
- Current Branch：`feature/ai-intelligence-ingestion-v2.1.2`
- Current Status：COMPLETED / ACCEPTED / FROZEN
- AI Module Mode：READ ONLY / NO FURTHER EXPANSION
- Next Development Target：Hospital Center
- Current Task：AI Intelligence Center Personal v1.0 Release completed
- Production Deployment：`https://ai-workbench-sooty.vercel.app`
- Production Database：Phase 2 existing migration chain applied; no new migration or schema design
- Production Pipeline：GitHub Acquisition → Source Artifact → Ingestion → Published Manifest → Ranking Snapshot completed
- Production Dashboard：8 category views verified; each category displays Top 10 or the actual count when fewer than 10 exist
- Daily Snapshot：Vercel Cron enabled at `0 0 * * *` for `/api/internal/ai-discovery/github-refresh`
- Implementation Authorization：CLOSED / AI module frozen
- Phase 2.1 Implementation：COMPLETE
- Final Audit：COMPLETED / PASS（Round 2）
- Release Blockers：NONE（P1-1 / P1-2 CLOSED）
- Task 2.1.3-H Freeze Status：COMPLETED / FROZEN
- Freeze Tag：`ai-intelligence-ingestion-v2.1.3`
- Freeze Target：`58048cb95706d8d62d05e33357680591f4eeb125`
- Current Activity：AI Intelligence Center remains read-only；next development target is Hospital Center
- Not Started：
  - Worker
  - Queue
  - Pipeline Coordinator
  - Legacy Backfill
  - Personal Intelligence Engine Phase 3 implementation

Production acceptance evidence：

- Deployment：`dpl_7dQwgYP1guRhpD5SAy2NdkQgxcZn` / READY
- Daily Claim：`89b0e85f-bed9-4c41-b3e9-45e04754ba35` / succeeded
- Ingestion Run：`d2ba6b89-c827-4dbd-9613-849e1a84247d` / succeeded
- Published Manifest：`e9907fc1-374c-48cb-9554-23ea34d09a9f` / published / complete / eligible
- Ranking Snapshot：`affec673-34f5-462b-9706-d5b84bd210a5`
- Repository / Metrics：679 / 679
- Category results：Agent 10、LLM 9、Coding AI 10、Image AI 10、Video AI 10、Audio AI 3、Framework 2、Developer Tools 5
- Dashboard Rankings API / Snapshots API：Production HTTP 200
- Regression：62 test files / 724 tests PASS；TypeScript、ESLint、Production Build、`git diff --check` PASS

Task 2.3-A 已冻结：

- Semantic Bundle v2：`github-ai-semantic-bundle-v2`
- Canonical Field Matrix
- Canonical Ordering
- Canonical Serialization：`github-ai-canonical-json-v1`
- Digest Algorithm：SHA-256，64 位小写十六进制
- v1 Compatibility：历史数据不改写、不重算 Digest、不补造 Attribution
- Unknown / unsupported version：fail closed
- Implementation Commit：`d0e9973d485e2b1a9db229e2fa66980800c71bd6`
- Original Change Record Commit：`ba572290b75760957f630c57496722a9d6258725`

Task 2.3-B 已冻结：

- Registry Attribution v2 Contract
- Registry Provenance Model
- Version Binding Rules
- Deterministic Serialization Rules
- Domain-separated SHA-256 Digest Rules
- v1 Compatibility and unknown/unsupported-version fail-closed behavior
- Implementation Commit：`3daef132846de58af4708e543c76d6d036d5fc1f`
- Original Change Record Commit：`c4a0f9a49e510e81fe898515108395fc920aabfe`

Phase 2.3 路线收口：

- Task 2.3-C Registry Signal Mapping v1：Stopped Before Implementation
- Classifier Contract v2 / Snapshot Contract v2 / Manifest Contract v2：Cancelled in the Phase 2.3 enterprise-oriented route
- 无 Task 2.3-C Implementation Commit，无 Schema / Migration / RPC / Persistence / Preview / Production 变化
- 后续开发依据：`docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md`

Personal Intelligence Engine 长期领域：

- AI Intelligence：GitHub、Hugging Face 与 AI 项目发现、排名和趋势
- Finance Intelligence：股票、财报、新闻与市场数据的个人投资分析
- Creator Intelligence：B 站、小红书、抖音、YouTube 与 X 的内容、创作者和赛道趋势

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
| AI Intelligence Persistence Integration | v2.1.3 | `ai-intelligence-ingestion-v2.1.3` | `58048cb95706d8d62d05e33357680591f4eeb125` | Task 2.1.3-H 已封板 |
| AI Intelligence Center Personal | v1.0 | `ai-intelligence-center-personal-v1.0` | 本次 Release Freeze Commit | Completed / Accepted / Frozen |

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

状态：Completed / Frozen。Foundation、Task 2.1.2-A～B 与 Task 2.1.3-A～H 已完成；Final Audit Round 2 已通过，P1-1 / P1-2 已关闭，Task 2.1.3-H 已由 `ai-intelligence-ingestion-v2.1.3` 正式冻结。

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
- Final Audit Round 2 结果为 PASS；Task 2.1.3-H Freeze 已完成。
- Freeze Tag：`ai-intelligence-ingestion-v2.1.3`；Target：`58048cb95706d8d62d05e33357680591f4eeb125`。
- Historical / Superseded（当时阶段状态）：Task 2.2.3 Source Artifact Persistence、Task 2.2.7 Dashboard API 与 Task 2.2.8 Dashboard UI 已完成并通过人工验收；Phase 2.2 AI Discovery Dashboard 已完成并验收；Cron 与 Legacy Backfill 尚未开始。Cron 状态已被最终 Personal v1.0 Release 的正式启用取代；Legacy Backfill 未因此获得授权。

Task 2.1.3-H-1～H-5 仅实施已授权的 Snapshot / Manifest Persistence Extension 与 server-side Integration；现有 `github_ai_rankings`、`ai_discovery_snapshots`、Ingestion Engine、B-1～B-6、Classifier、Growth、Ranking Algorithm、Snapshot Contract、Manifest Contract、Owner Isolation、Browser Write Boundary 与 Legacy Compatibility Boundary 保持不变。Foundation Tag、Ingestion Engine Tag 与 Task 2.1.3-H Freeze Tag 均保持不变。

### Phase 2.2：AI Intelligence Data Pipeline

状态：Architecture Completed / Proposed；Implementation 已启动。

- Architecture：`AI_INTELLIGENCE_PHASE_2_2_ARCHITECTURE.md`（Completed / Proposed）
- Task 2.2.1 GitHub Source Adapter：Completed / Accepted
- Implementation Commit：`96258452a1b83afb14fdeb56b9de366f0c273a75`
- Change Record Commit：`bab1baeec56e89f11add9317f27c8350545ffaa2`
- Task 2.2.4 Dashboard API Design / Implementation Planning：Completed / Accepted（Design Only）
- Design Report：`docs/AI_INTELLIGENCE_TASK_2_2_4_DASHBOARD_API_DESIGN.md`
- Task 2.2.5 Category Projection / Taxonomy Design：Completed / Accepted（Design Only）
- Task 2.2.5 Design Report：`docs/AI_INTELLIGENCE_TASK_2_2_5_CATEGORY_PROJECTION_TAXONOMY_DESIGN.md`
- Task 2.2.6 Category Projection Implementation：Completed / Accepted
- Task 2.2.6 Implementation Commit：`8e09dc2d1233d2d7a0a5a42a9f14f1020c431f0f`
- Task 2.2.6 Original Change Record Commit：`01d91b5917e7ab8f84a4e8a8d2d855e86896db66`
- Task 2.2.7 Dashboard API Implementation：Completed / Accepted
- Task 2.2.7 Implementation Commit：`db7f465c2c5c551468bbb68c1673d5e20b01b505`
- Task 2.2.7 Original Change Record Commit：`79084e24969f0418794bc4d9d6613012b83e1108`
- Task 2.2.8 Dashboard UI Implementation：Completed / Accepted / Frozen
- Task 2.2.8 Implementation Commit：`edd96e95fdda407cc2137bf34ee44f040df61ba5`
- Task 2.2.8 Original Change Record Commit：`262ebe6abfeb236c8b105b3f5988cadea5480927`
- Task 2.2.8 Acceptance Governance Commit：本次 acceptance governance documentation commit；不可变 Hash 记录于 Dashboard UI Acceptance Governance Sync Report
- Phase 2.2 AI Discovery Dashboard v1.0：Completed / Accepted / Frozen
- Dashboard Release Tag：`ai-intelligence-dashboard-v1.0`
- Dashboard Release Target：本次 Release Freeze documentation commit；不可变 Hash 记录于 AI Intelligence Dashboard v1.0 Release Freeze Report
- Task 2.2.2 Scheduler Design Audit：Completed / Accepted
- Task 2.2.2 Governance Resolution：Completed / Accepted
- Task 2.2.2-P1 Claim Schema Design：Completed / Accepted
- Task 2.2.2-P1 Migration Implementation：Completed / Accepted
- Task 2.2.2 Claim Control Plane Design：Completed / Accepted
- Task 2.2.2 Claim Control Plane Implementation：Completed / Accepted
- Task 2.2.2 Scheduler Runtime Implementation：Completed / Accepted
- Task 2.2.2 Pipeline Execution：Completed / Accepted
- Task 2.2.3 Source Artifact Persistence：Completed / Accepted
- P1 Implementation Commit：`42ada9c7f5b2c67fe0fedef677a5dfcd72140169`
- P1 Original Change Record Commit：`e3084cd47e08fae61a2b7b9ab5d493352d01d51c`
- Claim Control Plane Implementation Commit：`a613be232cf00d43707f5f3e228e986ba6d2b99a`
- Claim Control Plane Original Change Record Commit：`ed7f86190845905cf78bf04460b88f40edd1e334`
- Scheduler Runtime Implementation Commit：`5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0`
- Scheduler Runtime Original Change Record Commit：`c409266ee24f3273735ca269645ca4661bec98e9`
- Pipeline Execution Implementation Commit：`2c714b8abb6aa3799103a6a49fb8de4a37c29b1a`
- Pipeline Execution Original Change Record Commit：`8ff62bc46bf0048c779bc92b2cf74ba0bfce59f1`
- Source Artifact Persistence Implementation Commit：`9ed48759e2b4cdd4dce6d3714259384dcc47a52a`
- Source Artifact Persistence Original Change Record Commit：`ef02f838551546337f4ffef79d3eb1cbd9737132`
- P1 已完成边界：新增 `github_ai_daily_pipeline_claims` 及其 table、constraints、indexes、Owner foreign key、RLS/grants、forward-only Migration 和 Migration 规则要求的新表 Database Types 同步。
- Claim Control Plane 已完成并通过人工验收；固定 Claim RPC、Claim Repository、server-only execution boundary、`SECURITY DEFINER` RPC、Fencing validation、Recovery transition 与 PostgreSQL concurrency tests 已纳入受控边界。
- Scheduler Runtime Implementation 已完成并通过人工验收；Execution Context、Claim lifecycle coordination 与 Owner/Fence/Attempt/Execution Identity validation 已纳入受控边界。
- Pipeline Execution、Source Artifact Persistence、Task 2.2.6 Category Projection、Task 2.2.7 Dashboard API 与 Task 2.2.8 Dashboard UI 已完成并通过人工验收。
- Category Projection Taxonomy v1、Classifier v1 与 Projection v1 保持不变；Dashboard API 只读、Owner-only 边界与 Dashboard UI read-only 消费边界已验收。
- Historical / Superseded（Dashboard v1.0 冻结时）：Phase 2.2 AI Discovery Dashboard v1.0 已完成、通过人工验收并正式冻结；Cron、Worker、Queue、Pipeline Coordinator 与自动调度仍未授权。后续 Personal v1.0 Release 已正式启用每日 Cron；Worker、Queue 与额外 Pipeline Coordinator 仍未授权。
- Phase 2.2 Architecture 总体状态继续为 `Proposed / Not Authorized for Implementation`；当前没有下一 Gate 获得授权。

### Phase 2.3：AI Intelligence Contract Extension

- Phase 2.3 Contract Extension Design：Completed / Historical
- Task 2.3-A Semantic Bundle v2：Completed / Accepted / Frozen
- Contract：`docs/AI_INTELLIGENCE_PHASE_2_3_SEMANTIC_BUNDLE_V2_CONTRACT.md`
- Governance Ledger：`docs/AI_INTELLIGENCE_PHASE_2_3_CONTRACT_EXTENSION_GOVERNANCE_LEDGER.md`
- Implementation Commit：`d0e9973d485e2b1a9db229e2fa66980800c71bd6`
- Original Change Record Commit：`ba572290b75760957f630c57496722a9d6258725`
- Task 2.3-B Registry Attribution v2：Completed / Accepted / Frozen
- Contract：`docs/AI_INTELLIGENCE_PHASE_2_3_REGISTRY_ATTRIBUTION_V2_CONTRACT.md`
- Implementation Commit：`3daef132846de58af4708e543c76d6d036d5fc1f`
- Original Change Record Commit：`c4a0f9a49e510e81fe898515108395fc920aabfe`
- Frozen in Task 2.3-B：Registry Attribution Contract、Registry Provenance Model、Version Binding、Serialization、Digest 与 v1 Compatibility Rules
- Task 2.3-C Registry Signal Mapping v1：Stopped Before Implementation
- Classifier v2、Snapshot v2 与 Manifest v2：Cancelled in Phase 2.3 / Not Implemented
- Phase 2.3 Enterprise-oriented Extension Route：Closed
- Next Phase 2.3 Gate：None
- Schema、Migration、Database Types、RPC、Persistence API、Preview / Production data：Unchanged / Not Authorized

### Phase 3：Personal Intelligence Engine（Deferred）

- Status：Planning artifact retained / implementation not authorized
- Architecture Document：`PERSONAL_INTELLIGENCE_ENGINE_PHASE_3_ARCHITECTURE.md`
- Document Status：Proposed / Planning Only / Not Authorized for Implementation
- Purpose：个人 AI Workbench 的数据采集、标准化、指标、评分、排名、趋势和 Dashboard 引擎
- Domains：AI Intelligence / Finance Intelligence / Creator Intelligence
- Shared Concepts：Entity / Metric / Snapshot / Score / Ranking / Trend
- Architecture Decision：统一底层逻辑引擎 + 独立领域模块；先复用冻结 AI 能力，再以真实领域用例验证共享边界
- Proposed Delivery Order：Phase 3-A Minimum Shared Engine → Phase 3-B AI Intelligence Completion → Phase 3-C Finance Pilot / Creator Pilot
- Governing Rules：`docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md`
- Implementation Authorization：None；AI Intelligence Center Personal v1.0 已冻结，不进入 Phase 3 implementation
- Schema / Migration / Database Types / RPC / Persistence API / API / UI Authorization：None
