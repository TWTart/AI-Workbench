# Creator Center v1 — C2/C3/C4 实施变更记录

日期：2026-09-09。Milestone：Creator Center v1 第一阶段。当前分支：`feature/creator-center-v1`。

状态：本地实现与技术验证完成，真实数据验收待完成；不是 Release / Freeze Report。未部署、未 Push、未 Merge main、未创建 Tag。当前整体功能、算法、输入协议、Reuse Matrix 延续与风险的单一说明入口为 [Creator Center](../../creator-center/README.md)。

## 目标、任务与提交

目标：按用户最新授权，以人工提供的 B站 Observation 跑通 Character → Snapshot → Trend → Planning → Creation Assist，保留未来替换来源的边界，不实现自动 Collector。

| Task / Subtask | 实施提交 | 交付与影响层 |
| --- | --- | --- |
| C2 / C2-A 输入；C2-B 实体；C2-C 统计与 Brief | `20631caeeabf88c164128753f23631285fabbd6e` | Service/domain、依赖：严格 JSON、通用输入映射、角色候选／别名、24h/3d/7d 纯规则算法、四榜、幂等 service 和领域测试。 |
| C3 / C3-A additive schema；C3-B Owner API | `4de9165cf6fa0e683fb6ae223a077d1264bda4ee` | Database/API/service：不可变 artifact、Owner 事务锁和 revision 检查、专属 RPC/repository、受保护读写 API、隔离 SQL 与 API 测试。 |
| C4 / C4-A 页面与导航 | `de5bd40964aa553803dad669b36550fb9ee00494` | Frontend：受保护页面、人工表单／JSON 预览、四榜／筛选／历史／详情／Brief，现有主题与导航接入。 |
| C5 / 状态与交付记录 | 包含本记录的后续文档提交 | Documentation：同步 ARCHITECTURE / PROJECT_STATUS / ROADMAP，历史 preflight 标记被用户最新人工输入方向取代，保存本记录。 |

C1 的治理修复／前置审计记录和 Hash 保留在 [preflight](preflight.md)，没有改写原始事实或历史 Tag。本记录在实施提交 Hash 确定后建立。

## 实际文件清单

修改：

- `package.json`
- `package-lock.json`（新增 Zod 4.5.4；npm 去重原 eslint-plugin-react-hooks 的间接 Zod，未批量升级既有依赖）
- `src/lib/supabase/database.types.ts`（仅新增 Creator 表／RPC 类型）
- `src/modules/registry.ts`（预留模块替换为 Creator 入口）
- `src/app/(protected)/page.tsx`（Creator 章节名称）
- `ARCHITECTURE.md`
- `PROJECT_STATUS.md`
- `ROADMAP.md`
- `docs/change-records/creator-v1/preflight.md`（保留历史内容并澄清当前授权）

新增：

- `src/features/creator-center/input.ts`
- `src/features/creator-center/entities.ts`
- `src/features/creator-center/trend.ts`
- `src/features/creator-center/service.ts`
- `src/features/creator-center/repository.ts`
- `src/features/creator-center/creator-center.tsx`
- `src/features/creator-center/creator.test.ts`
- `src/features/creator-center/migration.integration.test.ts`
- `src/app/api/creator-center/route.ts`
- `src/app/api/creator-center/route.test.ts`
- `src/app/(protected)/creator-center/page.tsx`
- `supabase/migrations/202609090001_creator_observation_artifacts.sql`
- `docs/creator-center/README.md`
- `docs/change-records/creator-v1/implementation.md`

删除：None。无未解释工作区文件，未覆盖用户其他未提交工作。

## 分层与安全影响

- Frontend：复用 WorkbenchShell/protected layout 与现有色彩、排版、边框等 tokens。新模块 UI 独立；没有修改 Hospital、Finance 或 AI Dashboard 内部文件。
- API：新增 `/api/creator-center` GET / POST；Owner-only，POST 同源 JSON，实际请求体 256 KB 上限，严格输入校验；错误不返回凭据或基础设施异常原文。既有 API Contract 不变。
- Service：新增纯函数领域逻辑与小型导入事务协调；输入映射把平台标识转成通用 contentId/sourceUrl，测试覆盖无 Bilibili 标识的未来来源。没有外部 Collector／LLM 调用或账号行为。
- Database：新增一表一函数、PK/unique/check/FK、Owner advisory lock、RLS/grants；详见下一节。既有数据与表语义不变。
- Infrastructure：None（没有部署、Cron、Worker、Queue、环境配置文件变更）。新增依赖在 package 文件中可追踪。没有新平台 Key、Cookie、OAuth 或付费服务。
- Auth / Security：复用现有 Owner 鉴权与 server-only client，不修改 Supabase Auth。服务端凭据没有进入客户端源码、日志或提交。

## Database Migration 与操作记录

迁移 `202609090001_creator_observation_artifacts.sql` 新建不可变 `creator_observation_artifacts`，同时保存原始批次和当时 Snapshot，避免半写入与多表同步。`append_creator_observation` 在同一事务中按 Owner 锁定、核对 revision 后追加；最大 1000 批，超限明确停止，不删历史。没有回填／数据迁移。Types 已手工同步新契约。

权限：anon/authenticated 无直接表权限或 RPC EXECUTE；service_role 有 SELECT/INSERT/EXECUTE，无 UPDATE/DELETE。表外键指向原 auth.users，未改变 Auth 表。函数 search_path 为空，拒绝空 Owner／revision；JSON check 明确拒绝缺失摘要，避免 SQL NULL check 漏检。

操作人：本任务 Codex；环境：临时本机 PostgreSQL，使用独立 Unix socket 与新建测试 roles/auth.users；目的：迁移、事务、权限验证；结果：4 项通过，实例在测试结束后关闭。**未连接或迁移现有 Supabase／Preview／Production，未导入线上 Observation。**

后续 forward 验收：在负责人明确的非生产数据库按已有迁移流程执行新增 SQL，确认新表/RPC/grants，再通过该环境的 Owner 页面导入真实数据、重复提交、读历史。不得将本机测试通过记为已完成 Supabase 部署。

## 测试与回归结果

2026-09-09 最终代码检查：

| 检查 | 结果与范围 |
| --- | --- |
| `npm test` | PASS：64 files / 784 tests；另 1 PostgreSQL suite 的 4 tests 默认跳过，需要独立启动数据库。原基线 724 tests 保持通过，新增 50 domain + 10 API tests。 |
| `CREATOR_PG_TEST=1 npx vitest run src/features/creator-center/migration.integration.test.ts` | PASS：4 tests。首次沙箱执行因本地 PostgreSQL 共享内存限制无法启动，获准在隔离本地环境运行后通过；没有绕用线上数据库。 |
| `npm run lint` | PASS。开发中首次 React effect lint 失败已修复为取消安全的异步回调读取。 |
| `npm run typecheck` | PASS，最终 build 后另行运行通过。 |
| `npm run build` | PASS；含 `/creator-center`、`/api/creator-center`，既有路由保留。仅本机构建，无部署。 |
| `git diff --check` / staged review | PASS；提交前逐批核对文件清单和差异。 |
| 冻结边界差异 | 相对 Creator 开始前 `af0b5c5bdf3b38c68adbe7fb9a61774e404125ab`，AI Intelligence、AI Discovery、Hospital、Finance、Auth、Supabase admin、vercel.json 无代码差异；仅全局模块注册／章节名与 additive Database Types 扩展。 |
| 可见 Edge UI | PASS：现有 Owner 保护下打开 Creator 页面，确认统一设计、导航、存储未配置错误和无数据状态。未向现有数据库提交 Fixture；未声称完成有真实数据的 UI 端到端验收。 |
| npm audit（联网） | NOT CLEAN：既有依赖链 7 项（2 moderate、4 high、1 critical），Zod 未列出；没有执行自动升级。上线前需独立审查处理。 |

领域测试包含同名不同 IP、同 IP alias 冲突、未预置候选与跨日升级、普通名／作者／CP 排除、重复标题／内容／run、并发重试、历史不足／缺日、未知字段／作者／时间／指标、负数／未来数据、单视频巨量播放、单作者洪泛、广泛作者增长、低基线、冷却阶段、热度与速度分别排序、Top10 截断、记录算法版本、证据 Brief、未来输入映射和失败后恢复。

**不适用**：外部平台 API Rate Limit／Collector Retry／自动调度测试。本版没有自动平台访问，failed/partial 是用户提供的采样状态；持久化故障有安全错误与有界重试测试。**未完成**：真实历史数据对算法参数的验证、生产访问和生产回归、完整有数据的浏览器流程、容量上限压测。默认跳过的 SQL 测试已单独通过，不能与这些尚未完成事项混淆。

## 已知限制与下一步

尚无用户提供的可比真实批次，不能回答具体哪个角色“真的变火”或宣称 Creator 原始完整验收已完成。需在非生产验收环境配置新增表后，导入真实 Observation 并积累 2 / 6 / 14 日数据，以分别验证 24h / 3d / 7d 增长。

当前是严格样本内分析、保守称谓规则、新手动确认实体，以及基于标题的规则 Brief。不是全网趋势、完整 NER、官方热点原因认证或 LLM 自主判断。固定截断搜索偏差、人工资料质量、内容年龄差异和字面别名漏匹配仍会影响结果。容量 1000 批且当前读取历史为有界全量；不能宣称无限长期容量。详细风险见主文档。

## 回滚方法

未部署情况下：按依赖逆序 revert `de5bd40964aa553803dad669b36550fb9ee00494` → `4de9165cf6fa0e683fb6ae223a077d1264bda4ee` → `20631caeeabf88c164128753f23631285fabbd6e`；按需要另行 revert 本文档提交并保留 preflight 历史。使用新提交回滚，不 reset / rewrite history，不移动 Tag。

迁移未应用到共享环境，因此本次代码回退无线上数据影响。若将来已应用迁移，应用回退时保留新增表和数据，不自动 DROP；任何清理需另行授权、备份与数据风险审查。勿回退用户已确认的 Cron/API 治理修复或既有 UI 基线。
