# AI Workbench Roadmap

更新时间：2026-09-09

## Creator Center v1 当前路线

2026-09-12 当前状态：Bilibili Source — abandoned / removed；Xiaohongshu Source Adapter — abandoned / discontinued / removed。浏览器辅助采集的本地控制不稳定，继续投入不符合当前优先级。Creator 平台无关基础能力保留，当前暂无正式外部平台 Source Adapter，等待用户重新选择数据源；不继续排查或开发任何平台。代码恢复至 `creator-platform-neutral-foundation-v1.0`，Tag 不变。见 [清理记录](docs/change-records/creator-v1/xiaohongshu-discontinued.md)。

### Historical / Superseded — 以下小红书计划与 Phase 1.2 状态已终止，不是 active / blocked / pending 任务

2026-09-12 当前 Gate：Phase 1.2 搜索会话同步 + Discovery 样本隔离。本地开发已开展；下一步是恢复页面内容同步并通过无滚动真实 A → B → A，之后才允许本轮真实 Preview 导入。正式更新按钮、调度、多账号和 Production 仍未授权。见 [Phase 1.2](docs/change-records/creator-v1/phase-1-2.md)。下文检查点时期“等待下一次确认”已由本轮授权取代，保留历史记录。

用户已验收平台无关化清理，授权独立 Annotated Tag 检查点 `creator-platform-neutral-foundation-v1.0` 与 feature 分支推送。此检查点不代表产品整体完成或真实数据验收；小红书 Adapter 仍等待下一次确认。见 [检查点记录](docs/change-records/creator-v1/source-neutral-cleanup.md)。

2026-09-11 当前方向：B站退出 v1 数据源，进行本地平台无关化清理；保留 Creator 通用链路，不改数据库及其他 Center。小红书为下一数据源方向，但本轮不实现采集器。清理版本尚未部署，原 Preview 验收状态保持；真实外部数据尚未写入。见 [当前契约](docs/creator-center/README.md)。

最新治理同步（2026-09-11）：Preview 已部署且 READY；Owner 登录、Creator 页面及空历史读取已验证。RPC 数据库追加／读取／最小权限测试已通过；网站真实外部平台数据写入尚未完成，不能认定 Creator Center 已完成。Production 未修改。依据：[Preview 应用验收记录](docs/change-records/creator-v1/preview-app-preparation.md)。

以下 2026-09-09 / 2026-09-10 准备状态为 Historical / Superseded，保留阶段事实；以本段及后续验收记录为当前状态。

2026-09-10 最新：Preview 定向权限修复完成，数据库验收与全回归通过；service_role 仅 SELECT + RPC EXECUTE，测试数据残留 0，原 16 表 schema 未变。网站真实导入前仍需核对独立 Preview 应用配置与 Owner 登录；未导入真实数据、未操作 Production。见 [最小权限验收](docs/change-records/creator-v1/least-privilege-acceptance.md)。此前权限阻塞与准备状态保留为 Historical / Superseded。

2026-09-09：人工 Observation MVP 本地实现已获用户验收。当前仅准备第一批真实数据；[采样说明](docs/creator-center/FIRST_BATCH.md) 和空白模板已建立。已找到独立 Preview 项目，但项目暂停且浏览器控制超时，迁移尚未执行，框架漏洞升级需独立确认，详见 [准备状态](docs/creator-center/ACCEPTANCE_PREPARATION.md)。

用户独立授权 Discovery → Planning → Creation Assist 的人工 B站 Observation MVP；不启动历史 Phase 3 通用引擎路线。此前 Weibo 授权源、Bilibili 自动 Collector 均为 Historical / Superseded，本阶段采用人工表单／JSON 输入。

本地已实现角色与候选、Snapshot、24h/3d/7d 趋势、四榜与数据依据 Brief。下一步是在明确的非生产验收环境应用 additive migration、导入用户真实样本并积累可比历史；目前不宣称真实趋势验收完成，不部署或封板。详见 [Creator Center](docs/creator-center/README.md)。

后续只记录方向：获准的可替换输入来源、更多实体表达、30d、跨平台验证。Analytics、Competitors、Review、Publishing、MultiPost、浏览器自动化与账号数据继续冻结，不属于当前实现。后文 Art Center 是独立绘画／素材工作流的未来设想，不替代此趋势 MVP。

## Cron / API 当前状态澄清（2026-09-08）

当前每日 Cron 已在最终 `ai-intelligence-center-personal-v1.0` Release 中启用；`vercel.json` 配置内部刷新入口 `/api/internal/ai-discovery/github-refresh`，与 Owner 只读 API 分离。当前架构见 `ARCHITECTURE.md`，验收历史见 `docs/change-records/ai-intelligence-center-personal-v1.0-release.md`。早期阶段“Cron 尚未开始 / 自动调度未授权”属于 Historical / Superseded，不能解释为当前状态；Worker、Queue、额外 Pipeline Coordinator 及未授权的未来阶段不因此开放。此次仅澄清文档，未改变实现、部署配置或历史 Tag，未重新验证线上运行状态。

## 当前稳定版本

### 1. Hospital Center

- 状态：v1.0 已封板
- Tag：`hospital-v1.0`

### 2. Finance Center

- 状态：v1.0 已封板
- Tag：`finance-v1.0`

### 3. AI Discovery Center

- 状态：AI Intelligence Center Personal v1.0 Completed / Accepted / Frozen
- 历史 Tag：`ai-discovery-v1.0`、`ai-intelligence-dashboard-v1.0`
- 最终 Tag：`ai-intelligence-center-personal-v1.0`
- 当前能力：Owner-only GitHub AI 八分类排行、每类 Top 10、每日 Published Snapshot、历史 Snapshot、基础排名变化和 Vercel Cron 更新

### 4. Platform Auth Foundation

- 状态：Phase 1 Completed
- Tag：`platform-auth-v1.0`
- 当前能力：Supabase Auth、Cookie Session、Single-Owner `OWNER_USER_ID` 校验、登录、退出、密码找回与重设

## Unified Auth 实施路线

### Phase 1：Auth 基础设施

状态：Completed。

已完成统一认证客户端、Single-Owner 身份校验、登录和密码恢复基础流程，并完成 Preview 与 Production 验证。

### Phase 2.1：AI Intelligence Center v1.0

状态：Completed / Frozen。Task 2.1.3-H-0～H-5 Completed / Accepted；Final Audit Round 2 PASS；Freeze Complete。

- Phase Status：Phase 2.1 AI Intelligence Center — Completed / Frozen
- Completed：
  - `ai-intelligence-foundation-v2.1.1`
  - `ai-intelligence-ingestion-engine-v2.1.2`
  - Task 2.1.2-B GitHub Ingestion Coverage & Orchestration（已冻结）
  - Task 2.1.3-A～F Repository Intelligence Contracts and Engines（已完成并通过人工确认）
  - Task 2.1.3-G Manifest / Publication Layer（Completed / Accepted / Frozen）
  - Task 2.1.3-H-0 Pre-Implementation Audit（Completed / Accepted）
  - Task 2.1.3-H-1 Schema（Completed / Accepted）
  - Task 2.1.3-H-2 Migration / Database Types（Completed / Accepted）
  - Task 2.1.3-H-3 Base Persistence Repository（Completed / Accepted）
  - Task 2.1.3-H-4 Lifecycle / Transaction / Recovery（Completed / Accepted）
  - Task 2.1.3-H-5 End-to-End Intelligence Persistence Integration（Completed / Accepted）
- Current Branch：`feature/ai-intelligence-ingestion-v2.1.2`
- Current Status：Task 2.1.2-B Frozen；Task 2.1.3-A～H Completed / Accepted / Frozen；Final Audit Round 2 PASS
- Release Blockers：NONE（P1-1 / P1-2 CLOSED）
- Freeze Tag：`ai-intelligence-ingestion-v2.1.3`
- Freeze Target：`58048cb95706d8d62d05e33357680591f4eeb125`
- Current Activity：AI Intelligence Center Personal v1.0 Production acceptance passed and final freeze completed
- Not Started：
  - Worker
  - Queue
  - Pipeline Coordinator
  - Legacy Backfill

Task 2.1.3-H Persistence Extension 已完成 H-0 Pre-Implementation Audit、H-1 Schema、H-2 Migration / Database Types、H-3 Base Persistence Repository、H-4 Lifecycle / Transaction / Recovery 与 H-5 End-to-End Intelligence Persistence Integration，并全部通过人工确认。Final Audit Remediation Round 1 已关闭 P1-1 与 P1-2；Final Audit Round 2 结果为 PASS，无剩余 Release Blocker。Task 2.1.3-H Freeze 已完成。

Task 2.1.3-H-1～H-5 仅增加已授权的 Snapshot / Manifest Persistence Extension 与 server-side Integration。现有 `github_ai_rankings`、`ai_discovery_snapshots`、Ingestion Engine、B-1～B-6、Classifier、Growth、Ranking Algorithm、Snapshot Contract、Manifest Contract、Owner Isolation、Browser Write Boundary 与 Legacy Compatibility Boundary 保持不变。Foundation Tag、Ingestion Engine Tag 与 Task 2.1.3-H Freeze Tag 均保持不变。后续实施必须严格遵循 `AI_INTELLIGENCE_CENTER_V1_ARCHITECTURE.md`、`docs/AI_INTELLIGENCE_PHASE_2_DEVELOPMENT_RULES.md`、`docs/DEVELOPMENT_CHANGE_TRACKING_RULES.md` 与 `docs/AI_INTELLIGENCE_MILESTONE_2_1_3_SEMANTIC_CONTRACT.md`。

### Phase 2.2：AI Intelligence Data Pipeline

- Architecture：Completed / Proposed
- Architecture Document：`AI_INTELLIGENCE_PHASE_2_2_ARCHITECTURE.md`
- Implementation：Completed / Accepted / Frozen
- Task 2.2.1 GitHub Source Adapter：Completed / Accepted
- Task 2.2.1 Implementation Commit：`96258452a1b83afb14fdeb56b9de366f0c273a75`
- Task 2.2.1 Change Record Commit：`bab1baeec56e89f11add9317f27c8350545ffaa2`
- Task 2.2.4 Dashboard API Design / Implementation Planning：Completed / Accepted（Design Only）
- Task 2.2.4 Design Report：`docs/AI_INTELLIGENCE_TASK_2_2_4_DASHBOARD_API_DESIGN.md`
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
- Task 2.2.2-P1 Implementation Commit：`42ada9c7f5b2c67fe0fedef677a5dfcd72140169`
- Task 2.2.2-P1 Original Change Record Commit：`e3084cd47e08fae61a2b7b9ab5d493352d01d51c`
- Task 2.2.2 Claim Control Plane Implementation Commit：`a613be232cf00d43707f5f3e228e986ba6d2b99a`
- Task 2.2.2 Claim Control Plane Original Change Record Commit：`ed7f86190845905cf78bf04460b88f40edd1e334`
- Task 2.2.2 Scheduler Runtime Implementation Commit：`5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0`
- Task 2.2.2 Scheduler Runtime Original Change Record Commit：`c409266ee24f3273735ca269645ca4661bec98e9`
- Task 2.2.2 Pipeline Execution Implementation Commit：`2c714b8abb6aa3799103a6a49fb8de4a37c29b1a`
- Task 2.2.2 Pipeline Execution Original Change Record Commit：`8ff62bc46bf0048c779bc92b2cf74ba0bfce59f1`
- Task 2.2.3 Source Artifact Persistence Implementation Commit：`9ed48759e2b4cdd4dce6d3714259384dcc47a52a`
- Task 2.2.3 Source Artifact Persistence Original Change Record Commit：`ef02f838551546337f4ffef79d3eb1cbd9737132`
- P1 已完成边界：`github_ai_daily_pipeline_claims` table、constraints、indexes、Owner foreign key、RLS/grants、forward-only Migration 与规则要求的新表 Database Types 同步。
- Claim Control Plane Implementation：Completed / Accepted；已完成固定 Claim RPC、Claim Repository、server-only execution boundary、`SECURITY DEFINER` RPC、Fencing validation、Recovery transition 与 PostgreSQL concurrency tests。
- Scheduler Runtime Implementation：Completed / Accepted。
- Pipeline Execution：Completed / Accepted。
- Source Artifact Persistence：Completed / Accepted。
- Dashboard API Design：Completed / Accepted（Design Only）。
- Category Projection / Taxonomy Design：Completed / Accepted（Design Only）。
- Category Projection Implementation：Completed / Accepted；Taxonomy v1、Classifier v1 和 Projection v1 已固定为八类只读 Top10 展示投影，不修改冻结 Ranking 或 Snapshot 语义。
- Dashboard API Implementation：Completed / Accepted；Owner-only、server-only、read-only。
- Dashboard UI Implementation：Completed / Accepted / Frozen；只读消费 Task 2.2.7 Dashboard API。
- Daily Cron：Enabled，`0 0 * * *` 调用现有 server-only refresh endpoint。
- Worker、Queue 与额外 Pipeline Coordinator：Not Started / Not Authorized。
- Production Acceptance：Phase 2 migrations applied；首次 Production Pipeline published successfully；8 category Dashboard and read-only APIs passed。
- Final Release：`ai-intelligence-center-personal-v1.0`；AI module development stopped after freeze。

### Phase 2.3：AI Intelligence Contract Extension

- Contract Extension Design：Completed / Historical
- Task 2.3-A Semantic Bundle v2：Completed / Accepted / Frozen
- Frozen in Task 2.3-A：Canonical Field Matrix、Canonical Ordering、Canonical Serialization、SHA-256 Digest Rule、v1 Compatibility 与 unknown/unsupported version fail-closed 规则
- Implementation Commit：`d0e9973d485e2b1a9db229e2fa66980800c71bd6`
- Original Change Record Commit：`ba572290b75760957f630c57496722a9d6258725`
- Task 2.3-B Registry Attribution v2：Completed / Accepted / Frozen
- Task 2.3-B Implementation Commit：`3daef132846de58af4708e543c76d6d036d5fc1f`
- Task 2.3-B Original Change Record Commit：`c4a0f9a49e510e81fe898515108395fc920aabfe`
- Task 2.3-B 已冻结：Attribution Contract、Registry Provenance、Version Binding、Deterministic Serialization、Digest 与 v1 Compatibility Rules
- Task 2.3-C Registry Signal Mapping v1：Stopped Before Implementation
- Classifier v2、Snapshot v2 与 Manifest v2：Cancelled in Phase 2.3 / Not Implemented
- Enterprise-oriented Phase 2.3 Extension Route：Closed
- Next Phase 2.3 Gate：None
- Frozen Boundary：H-0～H-5、B-1～B-6、v1 Contracts、Ranking v1、Owner Isolation、Browser Write Boundary、Release Tags 与 Production Supabase 保持不变

### Phase 3：Personal Intelligence Engine（Deferred）

- Status：Planning artifact retained / implementation not authorized
- Architecture：`PERSONAL_INTELLIGENCE_ENGINE_PHASE_3_ARCHITECTURE.md`
- Architecture Status：Proposed / Planning Only
- Implementation Status：Not Authorized
- Position：个人 AI Workbench 的统一智能情报引擎，不是企业级数据治理平台
- Domains：
  - AI Intelligence：AI 工具排行、新项目发现、热门趋势
  - Finance Intelligence：股票排行、行业热度、公司和市场趋势
  - Creator Intelligence：创作者排行、爆款内容、赛道竞争和机会发现
- Core Flow：Adapter → Normalization → Metrics → Score → Ranking → Trend → Dashboard
- Shared Concepts：Entity / Metric / Snapshot / Score / Ranking / Trend
- Governing Rules：`docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md`
- Architecture Decision：统一底层逻辑引擎 + AI / Finance / Creator 独立领域模块
- Proposed Order：
  - Phase 3-A：Minimum Shared Engine，以现有 AI 纵向链路验证最小通用契约与 Trend
  - Phase 3-B：AI Intelligence Completion，完善个人 AI 日报、趋势与机会发现
  - Phase 3-C：Finance Pilot 优先，其后仅选择一个 Creator 平台进行 Pilot
- Next Activity：None for AI module；Hospital Center requires a separate authorization
- Implementation Authorization：None
- Database / Source / Scheduler / API / UI Authorization：None
- Prohibited Direction：enterprise governance、multi-tenant permissions、complex lineage/audit、excessive version compatibility、distributed architecture without measured need

## AI Discovery 后续规划

后续可规划 Hugging Face 热门模型、AI 工具网站、Skills、MCP Servers、Agent 工具和开源项目收藏；这些能力不属于当前 v1.0 范围，尚未进入开发。

## 未来规划 Center

### 1. AI Center

目标：作为 AI 能力管理中心。

未来可能包含：

- Codex 项目管理
- 本地模型管理
- API Key 管理
- 模型状态监控
- AI 工具调用
- Agent 管理

当前状态：未开发。

### 2. Art Center

目标：作为个人创作中心。

未来可能包含：

- 插画项目管理
- AI 绘图流程
- 素材管理
- Eagle 素材库
- 风格模型管理
- 创作流程记录

当前状态：未开发。

### 3. Blender Center

目标：作为 3D 场景与模型管理中心。

未来可能包含：

- Blender 项目管理
- 3D 场景库
- 模型文件管理
- 渲染任务管理
- AI 辅助建模流程

当前状态：未开发。

### 4. Video Center

目标：作为视频生产中心。

未来可能包含：

- 视频素材管理
- 自动剪辑流程
- FFmpeg 工作流
- 视频生成
- 发布流程管理

当前状态：未开发。

### 5. Settings Center

目标：作为系统配置中心。

未来可能包含：

- 用户设置
- 主题管理
- API 配置
- 权限管理
- 系统状态

当前状态：未开发。

## 开发原则

所有未来 Center 必须遵循：

1. 独立模块开发。
2. 使用 Feature 分支。
3. 完成后独立 Tag 封板。
4. 不影响已有 Center。
5. UI 与业务逻辑解耦。
6. 支持未来扩展。
