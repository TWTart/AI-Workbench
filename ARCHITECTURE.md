# AI 工作台架构

工作台采用“壳层 + 独立功能模块”的结构：

- `src/app`：路由和页面组合，不放业务数据访问逻辑。
- `src/modules`：工作台模块清单与统一元数据契约。
- `src/components`：跨模块复用的布局和通用 UI。
- `src/features/<module>`：模块自有的组件、服务端逻辑、领域类型。
- `src/lib/supabase`：唯一的 Supabase 客户端封装位置。
- `supabase/migrations`：可追踪、可重复执行的数据库变更。

## 共享视觉层（2026-09-08）

- `src/components/layout/workbench-shell.tsx`：受保护页面的统一导航壳层，仍在 Owner 校验成功后渲染。
- `src/components/layout/auth-scene.tsx`：登录与密码恢复页面的共享背景和面板。
- `src/components/ui/crest.tsx`：原创 SVG 导航与章节徽章。
- `src/app/globals.css`：米白、深蓝、金色的手册主题；使用 `ink`、`muted`、`panel`、`accent`、`line` 等语义化色彩，业务组件不依赖具体色值。
- `public/journey-landscape.svg`：本地原创矢量背景，无外部游戏素材或新增运行依赖。

本次仅调整呈现层，Center 数据服务、权限、排名、定时任务和数据库契约沿用原实现。

新增模块时，在 `src/features` 创建独立目录，并在 `src/modules/registry.ts` 注册其页面元数据；不应修改其他模块内部代码。

## Creator Center v1 — 平台无关输入（2026-09-11）

2026-09-12 当前状态：Bilibili Source — abandoned / removed；Xiaohongshu Source Adapter — abandoned / discontinued / removed。浏览器辅助采集的本地控制不稳定，继续投入不符合当前优先级。Creator 平台无关基础能力保留，当前暂无正式外部平台 Source Adapter，等待用户重新选择数据源；不继续排查或开发任何平台。代码恢复至 `creator-platform-neutral-foundation-v1.0`，Tag 不变。见 [清理记录](docs/change-records/creator-v1/xiaohongshu-discontinued.md)。

### Historical / Superseded — 以下小红书计划与 Phase 1.2 状态已终止，不是 active / blocked / pending 任务

2026-09-12 Phase 1.2 本地增量：新增独立 Discovery 输入与搜索会话一致性校验，复用实体、Brief 和既有 JSONB/RPC；Discovery 不进入正式 Trend Engine。无 schema 变更。真实 A → B → A 被浏览器内容状态不同步阻塞，未写入或部署 Preview。详情见 [Phase 1.2 记录](docs/change-records/creator-v1/phase-1-2.md)。下段是平台无关检查点的历史状态，保留。

当前本地架构：获准输入 → 通用 Source/Normalization → Character/IP/Alias/Candidate → Snapshot/Trend → Ranking/Planning/Brief。B站专属映射已移除，小红书 Adapter 待下一轮确认后开发；未创建 Collector/扩展/Helper。

输入契约 creator-observation-v2，平台与内容/作者 ID 分离，来源 URL 可空，指标各自保留未知状态。既有 24h/3d/7d 算法边界不扩展。Owner API、通用 JSON artifact 表与 append RPC 不变，无迁移。详见 [Creator 单一说明](docs/creator-center/README.md)。

既有 Preview 已 READY，Owner 页面和空历史读取验证成功，RPC 数据库测试通过，真实平台数据写入尚未完成；不是产品完成。本轮本地清理未部署，Production 未修改。

### Historical / Superseded：先前人工输入架构

### Creator Center v1（2026-09-09，本地人工 Observation MVP）

用户已将第一数据输入明确调整为人工提供的 B站 Observation；自动 Collector 方案为 Historical / Superseded。当前架构为人工录入／JSON → 输入校验与通用 Observation 映射 → 独立 Character / Candidate / Trend 规则 → 不可变输入与 Snapshot → 四榜 / Planning / Creation Assist。

- `src/features/creator-center`：输入、实体、纯趋势算法、导入 service、repository 与 UI；具体契约、算法、限制见 [Creator Center](docs/creator-center/README.md)。
- `/creator-center` 与 `/api/creator-center` 沿用现有 Owner 保护；读取不采集，写入只接受人工 JSON，不请求 B站或其他外部内容。
- `creator_observation_artifacts` 与专属 append RPC 为 additive migration；已于 2026-09-10 单独应用到独立 Preview；service_role 默认权限问题已由 202609100001 定向迁移修复并验收（表 SELECT + RPC EXECUTE），未应用到 Production。
- 直接复用壳层、设计 tokens、Supabase clients、鉴权和测试基础设施；未抽取或修改 AI Intelligence 冻结 Ranking / Pipeline / Contract，未更改 Cron。
- 不启用历史 Phase 3 通用引擎方案，不修改 Hospital、Finance、Auth 业务；没有 Local Worker、浏览器自动化、发布或账号分析。

当前状态：Preview 已部署且 READY；Owner 登录、Creator 页面及空历史读取已验证。RPC 数据库追加／读取／最小权限测试已通过；网站真实外部平台数据写入尚未完成，不能认定 Creator Center 已完成。Production 未修改。依据：[Preview 应用验收记录](docs/change-records/creator-v1/preview-app-preparation.md)。 未冻结。

Historical / Superseded（2026-09-09）：当时为本地实现、未部署，真实历史数据验收待完成。没有用户样本或存储未配置时显示明确空态；不生成示例榜单冒充真实结果。

## Finance Center

金融中心采用“页面壳层 + Widget 注册表 + 数据服务适配器”的内部结构：

- `components`：页面壳层、Widget 布局和独立信息卡片。
- `widgets/registry.ts`：金融 Widget 的唯一组合入口；新增品类时注册新的独立 Widget。
- `services`：数据源接口、供应方适配器和用例服务，UI 不直接依赖第三方接口。
- `types`：模块自有的数据与 Widget 契约。

当前公开参考汇率供应方通过服务端适配器接入。未来替换为实时行情服务时，只替换或注入新的供应方实现，不改动 Widget UI。

## AI Discovery Center

### 当前架构：AI Intelligence Center Personal v1.0

当前状态以 `ai-intelligence-center-personal-v1.0` 最终 Release / Freeze、当前实现和 `vercel.json` 为依据。业务领域逻辑位于 `src/features/ai-intelligence-center`，展示层位于 `src/features/ai-discovery-center`。

- Owner / user-facing read path：受保护页面 `/ai-discovery` 展示八分类 Dashboard；浏览器读取 `/api/ai-discovery/dashboard/rankings` 与 `/api/ai-discovery/dashboard/snapshots`，查询已发布榜单及历史 Snapshot，不触发采集。
- Legacy read path：`/api/ai-discovery/github-trending` 保留为 Owner-only 只读兼容入口，不承担定时刷新。
- Internal Cron refresh path：`/api/internal/ai-discovery/github-refresh` 经服务端 Cron 鉴权后调用 `runGithubAiPersonalDailyRefresh`，执行既有 Acquisition → Source Artifact → Ingestion → Published Manifest → Ranking Snapshot 链路。
- 当前部署配置：`vercel.json` 为内部刷新入口配置 `0 0 * * *`。凭据保持 server-only，冻结 Ranking / Snapshot / Manifest / Owner Isolation Contract 不变。

本节于 2026-09-08 经用户确认同步文档；不修改业务、API、数据库或调度配置。Release 验收依据见 `docs/change-records/ai-intelligence-center-personal-v1.0-release.md`；本次未重新验证线上运行状态。

### Historical / Superseded：AI Discovery v1.0 架构

以下保留早期 Widget、单入口与旧快照表的历史描述，不再作为当前 Dashboard 或刷新路径的架构定义。

AI 发现中心沿用“页面壳层 + Widget 注册表 + 服务适配器”结构：

- `components`：Center 页面壳、Widget 网格、榜单和项目卡片。
- `widgets/registry.ts`：AI Discovery Widget 的唯一组合入口。
- `services/github-discovery-provider.ts`：GitHub REST API 适配器，仅在服务端读取 Token。
- `services/discovery-ranking.ts`：独立排名算法，综合 Star 总量、Star 增长、活跃度和 AI 关键词匹配度。
- `services/discovery-snapshot-repository.ts`：每日候选池快照的只读查询和服务端写入。
- `types`：模块自有的项目、API 响应和 Widget 契约。

浏览器只访问本站 `/api/ai-discovery/github-trending`。普通请求读取 Supabase 最新快照；携带有效 Cron 鉴权的 Vercel 定时请求才会调用 GitHub、计算排名并写入当天快照。

`ai_discovery_snapshots` 是跨用户共享的公共发现数据：anon 和 authenticated 角色只读，写入仅允许服务端 Service Role。每日保存完整候选池并向页面返回排名前十，以便下一日计算候选仓库的 Star 增长。
