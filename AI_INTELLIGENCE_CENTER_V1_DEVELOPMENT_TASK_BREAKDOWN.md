# 《AI Intelligence Center v1.0 Development Task Breakdown》

状态：Development Task Breakdown Confirmed  
阶段：Phase 2.1  
产品定位：GitHub AI Ecosystem Radar  
实现状态：尚未开始

本任务拆分严格依据 `AI_INTELLIGENCE_CENTER_V1_ARCHITECTURE.md`，不重新设计架构、不扩大产品范围。

---

# 1. 规格冻结

以下内容贯穿全部任务，不再讨论：

- 唯一数据源：GitHub API。
- 固定六类：AI Art、Video Generation、AI Coding、Agent、Automation、Skill Discovery。
- Skill Discovery 只是情报分类，不是独立 Skill Center。
- 不做本地 Skill 管理。
- 不引入 Hugging Face、RSS、新闻、社区或网页抓取。
- 不引入 LLM、向量数据库、语义搜索或复杂推荐。
- v1.0 不做收藏、评分、备注、日报和通知。
- 不扩展其他 Center。
- 保留 `ai_discovery_snapshots` 和旧读取链路。
- 新 AI Intelligence 数据模型独立建立。
- 读取切换必须经过并行验证，禁止破坏式迁移。

---

# 2. 任务总览

```text
Milestone 2.1.0 — Security Prerequisite
├── Task 2.1.0-A  自动测试基础
├── Task 2.1.0-B  Owner API 与 Cron 安全辅助层
├── Task 2.1.0-C  Supabase Session Refresh Proxy
├── Task 2.1.0-D  Protected Server Layout
├── Task 2.1.0-E  现有私人页面迁入 Protected Route Group
├── Task 2.1.0-F  AI Discovery 浏览器与 Cron 通道分离
└── Task 2.1.0-G  Finance API 保护与全站安全回归

Milestone 2.1.1 — GitHub Data Foundation
├── Task 2.1.1-A  Repository 与 Metrics 数据库基础
├── Task 2.1.1-B  Category、Ranking 与 Ingestion Run 数据库基础
├── Task 2.1.1-C  Supabase TypeScript 类型同步
├── Task 2.1.1-D  Repository 与 Metrics 持久化层
├── Task 2.1.1-E  Category、Ranking 与 Run 持久化层
└── Task 2.1.1-F  新旧数据系统兼容边界

Milestone 2.1.2 — GitHub Ingestion
├── Task 2.1.2-A  GitHub 数据契约与 Repository Normalization
├── Task 2.1.2-B  六分类 Search Profiles
├── Task 2.1.2-C  GitHub HTTP Client
├── Task 2.1.2-D  有界并发与 Repository ID 去重
├── Task 2.1.2-E  Rate Limit 与失败模型
├── Task 2.1.2-F  Repository Upsert
├── Task 2.1.2-G  Daily Metrics Upsert
└── Task 2.1.2-H  Ingestion Run 与 Cron 集成

Milestone 2.1.3 — Classification and Ranking
├── Task 2.1.3-A  固定分类配置与确定性分类器
├── Task 2.1.3-B  多分类结果持久化
├── Task 2.1.3-C  日增长指标计算
├── Task 2.1.3-D  分类内 Ranking Score
├── Task 2.1.3-E  Ranking 原子发布
└── Task 2.1.3-F  Shadow Run 与并行验证

Milestone 2.1.4 — Radar UI
├── Task 2.1.4-A  Radar 读取服务与 DTO
├── Task 2.1.4-B  Radar 与 Status API
├── Task 2.1.4-C  Category API
├── Task 2.1.4-D  Repository Detail API
├── Task 2.1.4-E  Radar 首页
├── Task 2.1.4-F  分类页
├── Task 2.1.4-G  Repository 详情页
└── Task 2.1.4-H  新读取链路切换与旧链路回退

Milestone 2.1.5 — Production Validation
├── Task 2.1.5-A  自动质量门禁
├── Task 2.1.5-B  Preview 数据库与 RLS 验证
├── Task 2.1.5-C  Preview Owner Security 验证
├── Task 2.1.5-D  Preview Cron 与 GitHub API 运行验证
├── Task 2.1.5-E  并行数据、读取切换与回滚演练
└── Task 2.1.5-F  Production 验证与发布准备
```

---

# 3. Milestone 2.1.0 — Security Prerequisite

## Task 2.1.0-A — 自动测试基础

1. **Task ID：** 2.1.0-A
2. **Task 名称：** 自动测试基础
3. **开发目标：** 为纯函数、服务层、API 安全辅助函数和数据处理建立可重复执行的测试环境。
4. **前置依赖：** 文档基线已提交；开发分支已从稳定代码基线创建。
5. **涉及的现有文件：** `package.json`、`package-lock.json`、`tsconfig.json`。
6. **预计新增文件：** `vitest.config.ts`、`src/test/setup.ts`、首个 smoke test。
7. **预计修改文件：** `package.json`、`package-lock.json`，必要时修改 `tsconfig.json`。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 间接涉及，为后续安全测试提供基础。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 新测试命令可稳定运行；示例测试通过；测试失败时返回非零退出码。
16. **自动测试 / 手动测试要求：** 自动执行测试、Lint 和 TypeScript 检查；无需浏览器测试。
17. **风险：** 测试依赖可能与 Next.js 16、React 19 或路径别名配置冲突。
18. **回滚方式：** 回退测试配置、依赖和 npm scripts，不影响业务代码。
19. **是否适合独立 Commit：** 是，建议 `test: establish phase 2.1 test foundation`。
20. **完成后是否可以安全进入下一个 Task：** 测试命令稳定通过后，可以进入 2.1.0-B。

## Task 2.1.0-B — Owner API 与 Cron 安全辅助层

1. **Task ID：** 2.1.0-B
2. **Task 名称：** Owner API 与 Cron 安全辅助层
3. **开发目标：** 建立统一的浏览器 API Owner 校验、401/403 映射和定时任务 Secret 验证方法。
4. **前置依赖：** 2.1.0-A。
5. **涉及的现有文件：** `src/lib/auth/owner.ts`、`src/lib/supabase/server.ts`、`src/lib/supabase/admin.ts`、现有 API Route。
6. **预计新增文件：** `src/lib/auth/api.ts`、`src/lib/auth/cron.ts` 及对应测试。
7. **预计修改文件：** 必要时小幅扩充 `src/lib/auth/owner.ts`，不改变既有登录语义。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是，提供共享安全边界。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是，核心任务。
13. **是否涉及 Cron：** 是，统一验证 `CRON_SECRET`，采用常量时间比较并 fail closed。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 匿名映射为 401；已登录非 Owner 映射为 403；Owner 通过；错误 Cookie、随机 Authorization 和缺失环境变量全部拒绝；传入的 service-role header 不被信任。
16. **自动测试 / 手动测试要求：** 自动测试所有身份分支和 Secret 边界；手动检查响应体不暴露内部堆栈或密钥。
17. **风险：** 将 Supabase 不可用错误误判成未登录；Secret 比较时长度差异处理不当。
18. **回滚方式：** 删除共享辅助层并恢复各 Route 的原有局部校验。
19. **是否适合独立 Commit：** 是，建议 `feat(auth): add owner api and cron guards`。
20. **完成后是否可以安全进入下一个 Task：** 401、403、Cron 拒绝测试全部通过后，可以进入 2.1.0-C。

## Task 2.1.0-C — Supabase Session Refresh Proxy

1. **Task ID：** 2.1.0-C
2. **Task 名称：** Supabase Session Refresh Proxy
3. **开发目标：** 在请求入口刷新 Supabase Cookie Session，同时避免把 Proxy 当成最终授权边界。
4. **前置依赖：** 2.1.0-B。
5. **涉及的现有文件：** `src/lib/supabase/server.ts`、认证 callback/login/reset 页面。
6. **预计新增文件：** `src/proxy.ts`、可能的 `src/lib/supabase/proxy.ts`、测试。
7. **预计修改文件：** 必要时同步 Supabase 客户端注释或共享配置。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 仅请求入口层，不替代 API 自身校验。
11. **是否涉及页面：** 是，负责早期导航和 Session 刷新。
12. **是否涉及 Auth / Owner Security：** 是。
13. **是否涉及 Cron：** 是，matcher 必须保证内部 Cron 不被登录重定向干扰。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** Session 可刷新；静态资源不受影响；callback/reset 路径可公开；API 不被 HTML 重定向；内部 Cron 可正常到达 Route Handler。
16. **自动测试 / 手动测试要求：** 自动测试 matcher；手动验证登录刷新、新标签页、过期 Session、Logout 后刷新、静态资源和 callback。
17. **风险：** matcher 过宽造成 API/Cron 被重定向；过窄导致新页面漏刷新。
18. **回滚方式：** 回退 `src/proxy.ts` 和 proxy helper，恢复原有请求路径。
19. **是否适合独立 Commit：** 是，建议 `feat(auth): add supabase session refresh proxy`。
20. **完成后是否可以安全进入下一个 Task：** Auth 页面、静态资源和 Cron 路径均无回归后，可以进入 2.1.0-D。

## Task 2.1.0-D — Protected Server Layout

1. **Task ID：** 2.1.0-D
2. **Task 名称：** Protected Server Layout
3. **开发目标：** 建立 `src/app/(protected)/layout.tsx`，在服务器端为私人页面执行 `requireOwner()`。
4. **前置依赖：** 2.1.0-C。
5. **涉及的现有文件：** `src/app/layout.tsx`、`src/lib/auth/owner.ts`。
6. **预计新增文件：** `src/app/(protected)/layout.tsx`，必要时增加安全错误展示组件。
7. **预计修改文件：** 原根 Layout 原则上保持全局 UI 职责，不承担 Owner 授权。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** 是，页面最终安全边界。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 匿名访问受保护页面跳到 `/login`；非 Owner 无法渲染页面；Owner 正常访问；授权逻辑完全在服务端执行。
16. **自动测试 / 手动测试要求：** 自动测试身份状态映射；手动使用匿名、Owner、非 Owner 三种会话验证。
17. **风险：** 错误处理导致重定向循环；Supabase 临时不可用时错误放行。
18. **回滚方式：** 删除 protected layout；尚未迁入 Route Group 的页面不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(auth): add protected owner layout`。
20. **完成后是否可以安全进入下一个 Task：** 三种身份行为符合预期后，可以进入 2.1.0-E。

## Task 2.1.0-E — 现有私人页面迁入 Protected Route Group

1. **Task ID：** 2.1.0-E
2. **Task 名称：** 现有私人页面迁入 Protected Route Group
3. **开发目标：** 将 Dashboard、Hospital、Finance、AI Discovery 页面迁入 `(protected)`，保持所有 URL 不变。
4. **前置依赖：** 2.1.0-D。
5. **涉及的现有文件：** `src/app/page.tsx`、`src/app/hospital-registration/**`、`src/app/finance-center/**`、`src/app/ai-discovery/**`。
6. **预计新增文件：** 无业务新文件；对应文件移动到 `src/app/(protected)/...`。
7. **预计修改文件：** 可能修正相对导入；Auth 页面继续保留在 Route Group 外。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 是，全部私人页面。
12. **是否涉及 Auth / Owner Security：** 是。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** `/`、Hospital、Finance、`/ai-discovery` URL 不变；匿名和非 Owner 无法访问；登录、forgot、callback、reset 仍公开。
16. **自动测试 / 手动测试要求：** 自动执行 build 检查路由冲突；手动逐页验证 URL、动态 Hospital 路由和页面刷新。
17. **风险：** Route Group 移动造成重复路由、相对路径失效或构建冲突。
18. **回滚方式：** 原路径逐文件移回；不涉及数据回滚。
19. **是否适合独立 Commit：** 是，建议 `refactor(auth): place private pages in protected route group`。
20. **完成后是否可以安全进入下一个 Task：** 全部现有页面 URL 和行为无回归后，可以进入 2.1.0-F。

## Task 2.1.0-F — AI Discovery 浏览器与 Cron 通道分离

1. **Task ID：** 2.1.0-F
2. **Task 名称：** AI Discovery 浏览器与 Cron 通道分离
3. **开发目标：** 拆除当前 `/api/ai-discovery/github-trending` 同时承担浏览器读取和 Cron 写入的混合职责。
4. **前置依赖：** 2.1.0-E。
5. **涉及的现有文件：** `src/app/api/ai-discovery/github-trending/route.ts`、`src/features/ai-discovery-center/services/github-discovery-service.ts`、`vercel.json`。
6. **预计新增文件：** `src/app/api/internal/ai-discovery/github-refresh/route.ts` 或等价 legacy internal route、测试。
7. **预计修改文件：** 旧浏览器 Route、`vercel.json`。
8. **是否涉及数据库：** 不改 Schema；仍可能读写 legacy snapshot。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是，旧读取 API 改为 Owner-only。
13. **是否涉及 Cron：** 是，只允许正确 `CRON_SECRET` 进入内部刷新。
14. **是否涉及 GitHub API：** 沿用现有 legacy provider，不新增来源。
15. **验收标准：** 普通浏览器不能通过参数或 Header 触发 service-role 写入；匿名读为 401；非 Owner 为 403；Owner 只能读；合法 Cron 只能调用 internal route。
16. **自动测试 / 手动测试要求：** 自动测试身份与 Secret 矩阵；手动测试 Vercel Cron 请求格式和旧 AI Discovery 页面读取。
17. **风险：** `vercel.json` 路径错误导致定时任务停摆；切分时误改 legacy 数据行为。
18. **回滚方式：** 恢复原 Cron 路径和旧 Route；不删除 legacy snapshot。
19. **是否适合独立 Commit：** 是，建议 `refactor(ai-discovery): separate owner read and cron refresh`。
20. **完成后是否可以安全进入下一个 Task：** 浏览器无法触发写入、合法 Cron 仍可运行后，可以进入 2.1.0-G。

## Task 2.1.0-G — Finance API 保护与全站安全回归

1. **Task ID：** 2.1.0-G
2. **Task 名称：** Finance API 保护与全站安全回归
3. **开发目标：** 为 `/api/finance/exchange-rate` 加入 Owner 校验，并完成 Milestone 级安全回归。
4. **前置依赖：** 2.1.0-F。
5. **涉及的现有文件：** `src/app/api/finance/exchange-rate/route.ts`、Finance 页面请求逻辑。
6. **预计新增文件：** API 测试和安全矩阵测试。
7. **预计修改文件：** Finance API Route，必要时统一错误响应。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 仅验证，不改变业务 UI。
12. **是否涉及 Auth / Owner Security：** 是。
13. **是否涉及 Cron：** 仅回归测试。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 匿名 401、非 Owner 403、Owner 正常；外部 Frankfurter 失败不暴露内部堆栈；全站私人页面和 API 均不可绕过登录。
16. **自动测试 / 手动测试要求：** 自动测试 API 身份分支与上游失败；手动执行匿名、非 Owner、伪造 Cookie、过期 Session、随机 Authorization 回归。
17. **风险：** Finance 客户端没有正确处理 401/403；错误响应兼容性变化。
18. **回滚方式：** 单独回退 Finance Route 改动；此前安全基础保持不变。
19. **是否适合独立 Commit：** 是，建议 `feat(finance): require owner for exchange rate api`。
20. **完成后是否可以安全进入下一个 Task：** Milestone 2.1.0 安全矩阵全部通过后，方可进入 2.1.1-A。

## Milestone 2.1.0 验收点

- 所有私人页面处于 protected Route Group。
- 页面授权由 Server Layout + `requireOwner()` 完成。
- 所有普通浏览器 API 要求 Owner。
- Cron 与普通浏览器通道分开。
- service role 只存在于服务器内部路径。
- 静态资源、Auth callback、登录和密码恢复流程无回归。

---

# 4. Milestone 2.1.1 — GitHub Data Foundation

## Task 2.1.1-A — Repository 与 Metrics 数据库基础

1. **Task ID：** 2.1.1-A
2. **Task 名称：** Repository 与 Metrics 数据库基础
3. **开发目标：** 建立 `github_ai_repositories` 和 `github_ai_repository_metrics` 两张独立新表。
4. **前置依赖：** Milestone 2.1.0 完成。
5. **涉及的现有文件：** 现有 Supabase migrations、`ai_discovery_snapshots` migration、数据库命名约定。
6. **预计新增文件：** 新增 additive migration。
7. **预计修改文件：** 不修改旧 migration。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 是。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是，表必须有 `owner_id`、约束和 RLS。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 只定义 GitHub 字段存储结构。
15. **验收标准：** GitHub repository ID 唯一；每日指标支持幂等写入；索引支持 owner、更新时间和 repository 查询；旧表不变。
16. **自动测试 / 手动测试要求：** 本地/Preview migration dry run；验证重复 GitHub ID 和重复每日指标约束；验证 RLS。
17. **风险：** 唯一键未包含正确 owner 范围；时间字段类型不一致。
18. **回滚方式：** 上线前可回退 migration 文件；上线后采用后续修正 migration，不删除生产数据。
19. **是否适合独立 Commit：** 是，建议 `feat(db): add github repository and metrics tables`。
20. **完成后是否可以安全进入下一个 Task：** Schema、索引、RLS 和幂等约束通过后，可以进入 2.1.1-B。

## Task 2.1.1-B — Category、Ranking 与 Ingestion Run 数据库基础

1. **Task ID：** 2.1.1-B
2. **Task 名称：** Category、Ranking 与 Ingestion Run 数据库基础
3. **开发目标：** 建立分类映射、每日排名和抓取运行记录。
4. **前置依赖：** 2.1.1-A。
5. **涉及的现有文件：** 2.1.1-A 的新表及 migration 约定。
6. **预计新增文件：** 第二个 additive migration。
7. **预计修改文件：** 不修改旧表和历史 migration。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 是。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是，三张表均使用 owner-scoped RLS 和外键。
13. **是否涉及 Cron：** `github_ai_ingestion_runs` 为 Cron 状态提供数据基础。
14. **是否涉及 GitHub API：** 间接涉及。
15. **验收标准：** 六分类值受约束；同一 repository 支持多分类；每天每分类的排名唯一；run 支持 running/succeeded/partial/failed。
16. **自动测试 / 手动测试要求：** 验证分类枚举约束、级联行为、重复排名约束和非 Owner RLS 拒绝。
17. **风险：** 过度级联删除历史指标；外键没有保持 owner 一致性。
18. **回滚方式：** 生产环境保留 additive 表并停止使用；不执行破坏式 drop。
19. **是否适合独立 Commit：** 是，建议 `feat(db): add github classification ranking and ingestion tables`。
20. **完成后是否可以安全进入下一个 Task：** 五张新表全部通过约束和 RLS 检查后，可以进入 2.1.1-C。

## Task 2.1.1-C — Supabase TypeScript 类型同步

1. **Task ID：** 2.1.1-C
2. **Task 名称：** Supabase TypeScript 类型同步
3. **开发目标：** 将五张新表的 Row、Insert、Update、关系类型同步到应用类型层。
4. **前置依赖：** 2.1.1-B。
5. **涉及的现有文件：** 当前 `database.types.ts`。
6. **预计新增文件：** 类型一致性测试，必要时增加 AI Intelligence domain types。
7. **预计修改文件：** `database.types.ts`。
8. **是否涉及数据库：** 类型映射涉及，不执行数据库操作。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 类型中保留 `owner_id`。
13. **是否涉及 Cron：** run 类型涉及。
14. **是否涉及 GitHub API：** repository 字段类型涉及。
15. **验收标准：** 新表可在 TypeScript 中完整推断；时间、nullable 字段和 JSON 字段与 SQL 一致。
16. **自动测试 / 手动测试要求：** TypeScript 编译和类型测试。
17. **风险：** 手工类型与实际 migration 漂移。
18. **回滚方式：** 回退新增类型，不影响数据库。
19. **是否适合独立 Commit：** 是，建议 `feat(types): add ai intelligence database types`。
20. **完成后是否可以安全进入下一个 Task：** 无 `any` 逃逸且类型检查通过后，可以进入 2.1.1-D。

## Task 2.1.1-D — Repository 与 Metrics 持久化层

1. **Task ID：** 2.1.1-D
2. **Task 名称：** Repository 与 Metrics 持久化层
3. **开发目标：** 封装 repository upsert、repository 查询和每日 metrics 写入，不让 service role 扩散到业务层。
4. **前置依赖：** 2.1.1-C。
5. **涉及的现有文件：** `src/lib/supabase/admin.ts`、legacy snapshot repository。
6. **预计新增文件：** `src/features/ai-intelligence-center/repositories/github-repository.ts`、`github-metrics-repository.ts` 及测试。
7. **预计修改文件：** 原则上不修改 legacy repository。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是，所有方法显式接收或解析受信任 owner ID。
13. **是否涉及 Cron：** 后续由 Cron 调用。
14. **是否涉及 GitHub API：** 只接收已经标准化的数据。
15. **验收标准：** repository upsert 和同日 metrics upsert 幂等；不会把请求 Header 当作 owner/service-role 来源。
16. **自动测试 / 手动测试要求：** 自动测试 insert、update、重复写入、空输入和数据库错误。
17. **风险：** service role helper 被浏览器 Route 直接导入；upsert conflict key 错误。
18. **回滚方式：** 回退新 repository 文件；新表和旧系统保持不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add repository and metrics persistence`。
20. **完成后是否可以安全进入下一个 Task：** 幂等写入测试通过后，可以进入 2.1.1-E。

## Task 2.1.1-E — Category、Ranking 与 Run 持久化层

1. **Task ID：** 2.1.1-E
2. **Task 名称：** Category、Ranking 与 Run 持久化层
3. **开发目标：** 封装分类替换、Ranking 发布和 ingestion run 生命周期。
4. **前置依赖：** 2.1.1-D。
5. **涉及的现有文件：** 新数据库类型和 persistence 目录。
6. **预计新增文件：** category、ranking、ingestion-run repository 及测试。
7. **预计修改文件：** 无 legacy 文件修改。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 是。
13. **是否涉及 Cron：** run lifecycle 专供后台流程使用。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 分类更新不留下重复主分类；Ranking 可按日期和分类发布；run 状态只能合法转换。
16. **自动测试 / 手动测试要求：** 自动测试事务失败、重复分类、非法状态转换和空 Ranking。
17. **风险：** 删除旧排名后新排名写入失败；run 长期停留在 running。
18. **回滚方式：** 停止新持久化服务；旧 snapshot 继续服务。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add classification ranking and run persistence`。
20. **完成后是否可以安全进入下一个 Task：** 失败场景不会破坏上一版可用数据后，可以进入 2.1.1-F。

## Task 2.1.1-F — 新旧数据系统兼容边界

1. **Task ID：** 2.1.1-F
2. **Task 名称：** 新旧数据系统兼容边界
3. **开发目标：** 明确 legacy snapshot 与新 Intelligence 数据的隔离、读取选择和比较接口。
4. **前置依赖：** 2.1.1-E。
5. **涉及的现有文件：** legacy snapshot repository、legacy discovery service、现有 AI Discovery Route。
6. **预计新增文件：** compatibility adapter、read-source contract、比较结果类型及测试。
7. **预计修改文件：** 原则上只增加导出，不切换现有读取。
8. **是否涉及数据库：** 只读两个模型。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 尚不切换。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 兼容读取仍必须 Owner-only。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 新旧服务可以并存；没有代码删除或覆盖 `ai_discovery_snapshots`；默认仍使用 legacy 读取。
16. **自动测试 / 手动测试要求：** 自动测试 legacy-only、new-only、两者都有和两者都无四种情况。
17. **风险：** 过早引入隐式 fallback，掩盖新系统故障。
18. **回滚方式：** 删除 compatibility adapter，继续使用旧读取链路。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add legacy compatibility boundary`。
20. **完成后是否可以安全进入下一个 Task：** legacy 默认行为无变化后，方可进入 2.1.2-A。

## Milestone 2.1.1 验收点

- 五张新表全部为 additive。
- `ai_discovery_snapshots` 未修改、未删除、未迁移。
- RLS 与 owner scope 验证通过。
- 新旧持久化层并存。
- 默认读取仍然使用旧系统。

---

# 5. Milestone 2.1.2 — GitHub Ingestion

## Task 2.1.2-A — GitHub 数据契约与 Repository Normalization

1. **Task ID：** 2.1.2-A
2. **Task 名称：** GitHub 数据契约与 Repository Normalization
3. **开发目标：** 定义 GitHub Search 响应、内部标准化 repository 和 metrics 数据契约。
4. **前置依赖：** Milestone 2.1.1 完成。
5. **涉及的现有文件：** legacy `github-project.ts` 和 GitHub provider。
6. **预计新增文件：** AI Intelligence GitHub types、normalizer 和 fixture。
7. **预计修改文件：** 不替换 legacy 类型。
8. **是否涉及数据库：** 字段与数据库模型对应。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 后续使用。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** 能稳定映射 repository ID、名称、URL、owner、description、language、topics、stars、forks、open issues、created/updated/pushed 时间。
16. **自动测试 / 手动测试要求：** fixture 自动测试缺失字段、null description、空 topics 和超大数字。
17. **风险：** GitHub nullable 字段处理错误；把展示文本直接当分类事实。
18. **回滚方式：** 删除新契约和 normalizer，不影响 legacy provider。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): define github repository normalization`。
20. **完成后是否可以安全进入下一个 Task：** fixture 全部标准化成功后，可以进入 2.1.2-B。

## Task 2.1.2-B — 六分类 Search Profiles

1. **Task ID：** 2.1.2-B
2. **Task 名称：** 六分类 Search Profiles
3. **开发目标：** 为固定六类定义可审计、可版本管理的 GitHub Search 查询配置。
4. **前置依赖：** 2.1.2-A。
5. **涉及的现有文件：** legacy keyword group 和 ranking keyword。
6. **预计新增文件：** `search-profiles.ts`、profile 类型和测试。
7. **预计修改文件：** 不修改固定六分类名称。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 查询配置由 Cron 使用。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** 六类均至少有一个 profile；查询仅使用 GitHub Search 支持的限定词；配置可去重和追溯。
16. **自动测试 / 手动测试要求：** 自动验证 category slug、空查询、重复 profile 和非法 sort；手动抽查查询结果相关性。
17. **风险：** 查询过宽造成大量噪声；查询过窄漏掉新项目。
18. **回滚方式：** 回退 profile 配置；不需要数据回滚。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add github search profiles`。
20. **完成后是否可以安全进入下一个 Task：** 六类查询审查通过后，可以进入 2.1.2-C。

## Task 2.1.2-C — GitHub HTTP Client

1. **Task ID：** 2.1.2-C
2. **Task 名称：** GitHub HTTP Client
3. **开发目标：** 建立统一 GitHub API Client，封装版本 Header、Token、超时和响应解析。
4. **前置依赖：** 2.1.2-B。
5. **涉及的现有文件：** legacy GitHub provider、`.env.example`。
6. **预计新增文件：** `github-client.ts`、错误类型和测试。
7. **预计修改文件：** 必要时补充 `.env.example` 注释，不新增数据源。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 调用外部 GitHub API。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** GitHub Token 仅服务端读取。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 是，核心任务。
15. **验收标准：** API 版本固定；Token 不进入客户端 bundle 或日志；超时可控；非 2xx 响应转换为结构化错误。
16. **自动测试 / 手动测试要求：** mock 测试成功、401、403、404、429、5xx、超时和非法 JSON。
17. **风险：** Token 泄漏；失败响应被当成空列表；无限等待。
18. **回滚方式：** 删除新 client，legacy provider 不变。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add github api client`。
20. **完成后是否可以安全进入下一个 Task：** 错误响应不会被吞掉后，可以进入 2.1.2-D。

## Task 2.1.2-D — 有界并发与 Repository ID 去重

1. **Task ID：** 2.1.2-D
2. **Task 名称：** 有界并发与 Repository ID 去重
3. **开发目标：** 执行 Search Profiles 时限制并发，并以 GitHub repository ID 全局去重。
4. **前置依赖：** 2.1.2-C。
5. **涉及的现有文件：** legacy provider 中的 `Promise.all` 和去重逻辑。
6. **预计新增文件：** search executor、bounded concurrency helper 和测试。
7. **预计修改文件：** 不修改 legacy provider。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 调用 GitHub API。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** 并发数有上限；同一 repository 命中多个查询只生成一条 repository 记录，同时保留命中的 profile/category 信息。
16. **自动测试 / 手动测试要求：** 自动测试乱序响应、重复 ID、部分 profile 失败和并发上限。
17. **风险：** 只按 `full_name` 去重导致 rename 后重复；过高并发触发限流。
18. **回滚方式：** 回退 executor；新 client 仍可单请求使用。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add bounded github search execution`。
20. **完成后是否可以安全进入下一个 Task：** 去重和部分失败行为可预测后，可以进入 2.1.2-E。

## Task 2.1.2-E — Rate Limit 与失败模型

1. **Task ID：** 2.1.2-E
2. **Task 名称：** Rate Limit 与失败模型
3. **开发目标：** 识别 GitHub rate limit、secondary rate limit、超时和临时服务错误，并形成可观测结果。
4. **前置依赖：** 2.1.2-D。
5. **涉及的现有文件：** GitHub client、search executor。
6. **预计新增文件：** rate-limit parser、retry policy、错误摘要类型及测试。
7. **预计修改文件：** client/executor。
8. **是否涉及数据库：** 后续错误摘要写入 ingestion run。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 外部调用错误处理。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 日志不得包含 Token。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** 不进行无限重试；知道 reset 时间；部分失败可标记 partial；旧的 last-known-good 数据不会被清空。
16. **自动测试 / 手动测试要求：** 自动测试主限流、secondary limit、Retry-After、5xx、网络中断和重试上限。
17. **风险：** 重试放大 API 压力；把权限错误误判成临时限流。
18. **回滚方式：** 回退 retry policy，保留结构化错误。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): handle github rate limits and partial failures`。
20. **完成后是否可以安全进入下一个 Task：** 所有失败均有明确分类且无无限重试后，可以进入 2.1.2-F。

## Task 2.1.2-F — Repository Upsert

1. **Task ID：** 2.1.2-F
2. **Task 名称：** Repository Upsert
3. **开发目标：** 将标准化 GitHub repositories 幂等写入新 repository 表。
4. **前置依赖：** 2.1.2-E。
5. **涉及的现有文件：** normalizer、repository persistence。
6. **预计新增文件：** repository ingestion service 和测试。
7. **预计修改文件：** persistence 层仅在发现契约缺口时小幅修改。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 使用服务器内部 service role，并固定 owner scope。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 使用已标准化响应。
15. **验收标准：** 重复运行不会重复创建；rename 后依 GitHub ID 更新；抓取失败不会删除既有 repository。
16. **自动测试 / 手动测试要求：** 自动测试 insert、update、rename、重复运行和数据库部分失败。
17. **风险：** conflict key 错误造成重复或跨 owner 覆盖。
18. **回滚方式：** 停止新 ingestion；新表数据保留，旧系统继续工作。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): ingest github repositories`。
20. **完成后是否可以安全进入下一个 Task：** 两次相同输入写入结果一致后，可以进入 2.1.2-G。

## Task 2.1.2-G — Daily Metrics Upsert

1. **Task ID：** 2.1.2-G
2. **Task 名称：** Daily Metrics Upsert
3. **开发目标：** 为每个 repository 每天保存一条 stars、forks、issues 等指标。
4. **前置依赖：** 2.1.2-F。
5. **涉及的现有文件：** metrics persistence、repository ingestion service。
6. **预计新增文件：** metrics ingestion service 和测试。
7. **预计修改文件：** ingestion orchestration。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** service role 仅在后台服务内。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** 同日重跑只更新同日指标；跨日产生新记录；时区边界使用明确的 UTC 日期。
16. **自动测试 / 手动测试要求：** 自动测试同日、跨日、午夜边界、重复 repository 和部分失败。
17. **风险：** 使用本地时区导致一天多条；重跑覆盖错误日期。
18. **回滚方式：** 停止 metrics 写入；repository 主数据仍可使用。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): persist daily github metrics`。
20. **完成后是否可以安全进入下一个 Task：** 时间边界和幂等测试通过后，可以进入 2.1.2-H。

## Task 2.1.2-H — Ingestion Run 与 Cron 集成

1. **Task ID：** 2.1.2-H
2. **Task 名称：** Ingestion Run 与 Cron 集成
3. **开发目标：** 组合 Search、Normalization、Repository、Metrics 和 run lifecycle，并将 internal Cron 接入新抓取管线。
4. **前置依赖：** 2.1.2-G。
5. **涉及的现有文件：** internal Cron Route、`vercel.json`、新 ingestion services。
6. **预计新增文件：** ingestion orchestrator、运行摘要类型和集成测试。
7. **预计修改文件：** internal Cron Route；保留 legacy refresh 服务供回滚。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** internal Cron API。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 仅合法 `CRON_SECRET` 可触发。
13. **是否涉及 Cron：** 是，核心任务。
14. **是否涉及 GitHub API：** 是。
15. **验收标准：** run 正确进入 succeeded/partial/failed；同一调度窗口幂等；并发触发不会产生重叠发布；失败不清空旧数据。
16. **自动测试 / 手动测试要求：** 自动集成测试成功、部分失败、全失败、重复触发和并发触发；手动执行一次受控刷新。
17. **风险：** 超过 Vercel 执行时间；并发 run 重复消耗 GitHub 配额。
18. **回滚方式：** Cron 指回 legacy internal refresh；新表保留但停止更新。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): integrate github ingestion cron`。
20. **完成后是否可以安全进入下一个 Task：** 至少一次完整 run 和一次重复 run 均符合预期后，可以进入 2.1.3-A。

## Milestone 2.1.2 验收点

- 六分类 Search Profiles 都能执行。
- GitHub ID 去重正确。
- Repository 和每日指标幂等。
- Rate Limit 和部分失败可观察。
- Cron 不能被普通浏览器触发。
- 抓取失败不破坏 last-known-good 数据。

---

# 6. Milestone 2.1.3 — Classification and Ranking

## Task 2.1.3-A — 固定分类配置与确定性分类器

1. **Task ID：** 2.1.3-A
2. **Task 名称：** 固定分类配置与确定性分类器
3. **开发目标：** 根据 Search Profile、topics、名称和 description 实现确定性多分类。
4. **前置依赖：** Milestone 2.1.2 完成。
5. **涉及的现有文件：** Search Profiles、normalized repository、legacy ranking keywords。
6. **预计新增文件：** category constants、classifier、规则配置和 fixture tests。
7. **预计修改文件：** 不修改冻结的六分类集合。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 后续由 ingestion 调用。
14. **是否涉及 GitHub API：** 使用 GitHub 元数据，不新增调用。
15. **验收标准：** 支持多分类、主分类、置信度和 unclassified；相同输入永远产生相同输出。
16. **自动测试 / 手动测试要求：** 六分类正例、交叉分类、噪声项目、空描述、无 topics 和不分类案例。
17. **风险：** 规则重叠导致所有项目都进入多个分类；Skill 与 Agent 边界模糊。
18. **回滚方式：** 回退规则文件；原始 repository 和 metrics 不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add deterministic repository classification`。
20. **完成后是否可以安全进入下一个 Task：** fixture 分类结果通过人工抽查后，可以进入 2.1.3-B。

## Task 2.1.3-B — 多分类结果持久化

1. **Task ID：** 2.1.3-B
2. **Task 名称：** 多分类结果持久化
3. **开发目标：** 将分类器输出幂等写入 repository-category 映射表。
4. **前置依赖：** 2.1.3-A。
5. **涉及的现有文件：** classifier、category repository。
6. **预计新增文件：** classification persistence service 和测试。
7. **预计修改文件：** ingestion orchestrator。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 后台 owner-scoped 写入。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 重跑不重复；旧规则产生的分类可被当前完整结果安全替换；一个 repository 最多一个主分类。
16. **自动测试 / 手动测试要求：** 自动测试新增、删除分类、主分类变化、空分类和事务失败。
17. **风险：** 先删除后插入失败导致分类清空。
18. **回滚方式：** 停止分类写入；repository 与 metrics 数据仍完整。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): persist repository classifications`。
20. **完成后是否可以安全进入下一个 Task：** 事务失败不会留下半套分类后，可以进入 2.1.3-C。

## Task 2.1.3-C — 日增长指标计算

1. **Task ID：** 2.1.3-C
2. **Task 名称：** 日增长指标计算
3. **开发目标：** 从连续 metrics 计算 stars/forks 日增长，并定义首日无历史数据语义。
4. **前置依赖：** 2.1.3-B。
5. **涉及的现有文件：** metrics repository 和类型。
6. **预计新增文件：** growth calculator 和测试。
7. **预计修改文件：** 无。
8. **是否涉及数据库：** 只读 metrics。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 排名阶段调用。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 首次观察返回明确的 unavailable/null，而不是伪造 0；连续日、缺失日和计数下降行为均有定义。
16. **自动测试 / 手动测试要求：** 自动测试首日、正常增长、无增长、负差值、跨多日和缺记录。
17. **风险：** 将 repository rename 或 GitHub 异常计数下降误判为真实负增长。
18. **回滚方式：** Ranking 暂不使用增长项，基础数据不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): calculate daily repository growth`。
20. **完成后是否可以安全进入下一个 Task：** 边界行为全部固定后，可以进入 2.1.3-D。

## Task 2.1.3-D — 分类内 Ranking Score

1. **Task ID：** 2.1.3-D
2. **Task 名称：** 分类内 Ranking Score
3. **开发目标：** 按规格实现分类内归一化和确定性评分。
4. **前置依赖：** 2.1.3-C。
5. **涉及的现有文件：** legacy ranking 仅作历史参考；新 classifier 和 growth calculator。
6. **预计新增文件：** ranking scorer、normalization helper、score breakdown 类型和测试。
7. **预计修改文件：** 无 legacy 文件修改。
8. **是否涉及数据库：** 否。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 否。
13. **是否涉及 Cron：** 排名阶段调用。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 严格使用 stars log 35%、日增长 30%、活跃度 20%、forks log 10%、分类置信度 5%；同分 tie-break 稳定。
16. **自动测试 / 手动测试要求：** 自动测试权重、归一化、全相同值、单项目分类、缺增长值、极大 stars 和稳定排序。
17. **风险：** 小分类的归一化放大噪声；浮点误差导致顺序不稳定。
18. **回滚方式：** 回退 scorer，不影响已抓取数据。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add deterministic category ranking`。
20. **完成后是否可以安全进入下一个 Task：** Golden fixture 排名完全稳定后，可以进入 2.1.3-E。

## Task 2.1.3-E — Ranking 原子发布

1. **Task ID：** 2.1.3-E
2. **Task 名称：** Ranking 原子发布
3. **开发目标：** 为每个日期和分类生成完整 Ranking，并避免失败时覆盖上一版可用榜单。
4. **前置依赖：** 2.1.3-D。
5. **涉及的现有文件：** ranking repository、ingestion orchestrator。
6. **预计新增文件：** ranking publication service 和集成测试。
7. **预计修改文件：** ingestion orchestrator。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 否。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 后台 owner-scoped 写入。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 六类分别发布；失败时保留上一版；排名 position 连续且唯一；score breakdown 可解释。
16. **自动测试 / 手动测试要求：** 自动测试成功发布、单分类失败、事务失败、重复发布和空分类。
17. **风险：** 删除旧 Ranking 后发布失败；不同分类发布到不同日期版本。
18. **回滚方式：** 继续读取上一版已发布 Ranking；停止新的发布流程。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): publish category rankings atomically`。
20. **完成后是否可以安全进入下一个 Task：** 发布失败不会影响上一版数据后，可以进入 2.1.3-F。

## Task 2.1.3-F — Shadow Run 与并行验证

1. **Task ID：** 2.1.3-F
2. **Task 名称：** Shadow Run 与并行验证
3. **开发目标：** 新管线在不切换 UI 的情况下持续运行，并产生可审核的新旧数据比较结果。
4. **前置依赖：** 2.1.3-E。
5. **涉及的现有文件：** legacy snapshot reader、新 Ranking reader、ingestion run。
6. **预计新增文件：** comparison service、质量统计类型和测试。
7. **预计修改文件：** internal Cron 可在单次运行中记录新旧结果状态，但不删除 legacy 写入能力。
8. **是否涉及数据库：** 只读比较；可将摘要存入 run metadata。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 暂不公开比较结果。
11. **是否涉及页面：** 不切换。
12. **是否涉及 Auth / Owner Security：** 比较结果不得公开。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 使用同一轮数据或明确标记采样时间差。
15. **验收标准：** 可比较 repository 数量、重复率、分类覆盖率、Top 项目重合度、数据新鲜度和失败率；默认 UI 仍走 legacy。
16. **自动测试 / 手动测试要求：** 自动测试 legacy/new 缺失组合；手动审查至少一次真实 shadow run。
17. **风险：** 两套数据采样时间不同导致无效比较；比较结果被误当成严格等价。
18. **回滚方式：** 停止 shadow comparison；legacy UI 完全不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add shadow pipeline comparison`。
20. **完成后是否可以安全进入下一个 Task：** 新数据达到最低质量门槛后，才可以进入 2.1.4-A。

## Milestone 2.1.3 验收点

- 六分类规则确定且可测试。
- 不使用 LLM 或语义模型。
- 排名公式严格符合权威规格。
- 新 Ranking 原子发布。
- 新系统已能 shadow run。
- UI 尚未切换，legacy 仍是正式读取源。

---

# 7. Milestone 2.1.4 — Radar UI

## Task 2.1.4-A — Radar 读取服务与 DTO

1. **Task ID：** 2.1.4-A
2. **Task 名称：** Radar 读取服务与 DTO
3. **开发目标：** 建立 Radar 首页、分类页、详情页和状态页所需的稳定读取契约。
4. **前置依赖：** Milestone 2.1.3 完成。
5. **涉及的现有文件：** 新 repositories、legacy view model、权威规格。
6. **预计新增文件：** query services、DTO、cursor contract 和测试。
7. **预计修改文件：** 无页面修改。
8. **是否涉及数据库：** 是，只读。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 为后续 API 提供服务。
11. **是否涉及页面：** 为后续页面提供模型。
12. **是否涉及 Auth / Owner Security：** query 必须携带受信任 owner scope。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 页面不直接访问 GitHub。
15. **验收标准：** UI 所需数据均从本地 Supabase 读取；DTO 不暴露内部 run error、Token 或 service role 信息。
16. **自动测试 / 手动测试要求：** 自动测试空数据、陈旧数据、部分分类、分页和不存在 repository。
17. **风险：** API 直接返回数据库 Row，造成长期耦合。
18. **回滚方式：** 删除 query service；尚未创建公开新 API。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add radar read services`。
20. **完成后是否可以安全进入下一个 Task：** DTO 稳定且不暴露内部字段后，可以进入 2.1.4-B。

## Task 2.1.4-B — Radar 与 Status API

1. **Task ID：** 2.1.4-B
2. **Task 名称：** Radar 与 Status API
3. **开发目标：** 实现 `/api/ai-intelligence/radar` 和 `/api/ai-intelligence/status`。
4. **前置依赖：** 2.1.4-A。
5. **涉及的现有文件：** Owner API guard、query services。
6. **预计新增文件：** 两个 Route Handler 和测试。
7. **预计修改文件：** 无 legacy API 修改。
8. **是否涉及数据库：** 只读。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** Owner-only；匿名 401；非 Owner 403。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 返回六类榜单摘要、更新时间和 stale 状态；status 只返回安全运行摘要。
16. **自动测试 / 手动测试要求：** 自动测试身份矩阵、空数据、正常数据、stale 数据和数据库失败。
17. **风险：** status 泄露内部错误或环境信息。
18. **回滚方式：** 删除新 API；旧 UI 不受影响。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add radar and status apis`。
20. **完成后是否可以安全进入下一个 Task：** Owner-only 和错误脱敏测试通过后，可以进入 2.1.4-C。

## Task 2.1.4-C — Category API

1. **Task ID：** 2.1.4-C
2. **Task 名称：** Category API
3. **开发目标：** 实现 `/api/ai-intelligence/categories/[category]`。
4. **前置依赖：** 2.1.4-B。
5. **涉及的现有文件：** category constants、read service、Owner API guard。
6. **预计新增文件：** 动态 Category Route 和测试。
7. **预计修改文件：** 无。
8. **是否涉及数据库：** 只读。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** Owner-only。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 只接受固定六个 slug；支持规定的排序、筛选和分页；非法 category 返回 404/400，不执行宽泛查询。
16. **自动测试 / 手动测试要求：** 自动测试六个合法分类、非法分类、分页边界和身份矩阵。
17. **风险：** 动态参数未经验证造成非预期查询。
18. **回滚方式：** 删除 Category API，不影响 Radar API。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add category api`。
20. **完成后是否可以安全进入下一个 Task：** category whitelist 和分页稳定后，可以进入 2.1.4-D。

## Task 2.1.4-D — Repository Detail API

1. **Task ID：** 2.1.4-D
2. **Task 名称：** Repository Detail API
3. **开发目标：** 实现 `/api/ai-intelligence/repositories/[repositoryId]`。
4. **前置依赖：** 2.1.4-C。
5. **涉及的现有文件：** repository、metrics、classification 和 ranking query services。
6. **预计新增文件：** 动态详情 Route 和测试。
7. **预计修改文件：** 无。
8. **是否涉及数据库：** 只读。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** Owner-only，并强制 owner scope。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 不实时调用 GitHub。
15. **验收标准：** 返回 repository 基础信息、分类、当前排名、指标历史和更新时间；不存在或不属于 Owner 的记录不可枚举。
16. **自动测试 / 手动测试要求：** 自动测试合法 ID、非法 ID、不存在、其他 owner、无历史指标和身份矩阵。
17. **风险：** IDOR；详情请求触发过多数据库查询。
18. **回滚方式：** 删除详情 API，其他读取 API 保持。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add repository detail api`。
20. **完成后是否可以安全进入下一个 Task：** IDOR 测试和查询性能检查通过后，可以进入 2.1.4-E。

## Task 2.1.4-E — Radar 首页

1. **Task ID：** 2.1.4-E
2. **Task 名称：** Radar 首页
3. **开发目标：** 建立新 AI Intelligence Radar 首页组件，展示六类摘要、数据更新时间和状态。
4. **前置依赖：** 2.1.4-D。
5. **涉及的现有文件：** 当前 AI Discovery 页面、Center shell/widget grid。
6. **预计新增文件：** `src/features/ai-intelligence-center/components/radar-page.tsx`、分类 section、repository card、状态组件和测试。
7. **预计修改文件：** 暂不正式替换 `/ai-discovery` 入口。
8. **是否涉及数据库：** 间接读取。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 使用 Radar/Status API 或服务端 query。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** 页面已由 protected layout 保护。
13. **是否涉及 Cron：** 只显示状态。
14. **是否涉及 GitHub API：** 不从浏览器直接调用。
15. **验收标准：** 六类全部可见；有 loading、empty、error、partial、stale 状态；链接指向 GitHub 官方 URL。
16. **自动测试 / 手动测试要求：** 组件测试主要显示状态；手动验证桌面/移动端、长标题、空描述和外部链接。
17. **风险：** 单页数据量过大；状态语义不清造成误解。
18. **回滚方式：** 新组件未接入正式入口，可直接删除。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): build radar overview ui`。
20. **完成后是否可以安全进入下一个 Task：** 所有数据状态都能正确展示后，可以进入 2.1.4-F。

## Task 2.1.4-F — 分类页

1. **Task ID：** 2.1.4-F
2. **Task 名称：** 分类页
3. **开发目标：** 建立 `/ai-discovery/category/[category]` 分类浏览页。
4. **前置依赖：** 2.1.4-E。
5. **涉及的现有文件：** protected AI Discovery 路由、Category API。
6. **预计新增文件：** 分类页面、列表、筛选/排序组件和测试。
7. **预计修改文件：** Radar 首页分类链接。
8. **是否涉及数据库：** 间接读取。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 使用 Category API。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** protected layout + API 双重保护。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 六个合法分类可访问；非法分类返回安全 404；分页/排序结果稳定；刷新后状态可恢复。
16. **自动测试 / 手动测试要求：** 自动测试 slug 和状态；手动测试六分类、分页、排序、空分类和移动端。
17. **风险：** 客户端排序与服务端排序不一致；分页出现重复。
18. **回滚方式：** 删除分类页和首页链接，Radar 首页仍可独立工作。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add category pages`。
20. **完成后是否可以安全进入下一个 Task：** 六分类导航与排序全部通过后，可以进入 2.1.4-G。

## Task 2.1.4-G — Repository 详情页

1. **Task ID：** 2.1.4-G
2. **Task 名称：** Repository 详情页
3. **开发目标：** 建立 `/ai-discovery/repositories/[repositoryId]` 详情页。
4. **前置依赖：** 2.1.4-F。
5. **涉及的现有文件：** Repository Detail API、repository cards。
6. **预计新增文件：** 详情页面、metrics history、ranking explanation 组件和测试。
7. **预计修改文件：** Radar 和分类页卡片链接。
8. **是否涉及数据库：** 间接读取。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 使用详情 API。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** protected layout + API 双重保护。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 仅提供 GitHub 外链。
15. **验收标准：** 展示项目简介、分类、stars、forks、更新时间、指标趋势、排名及评分解释；不存在记录安全返回。
16. **自动测试 / 手动测试要求：** 自动测试正常、无历史和不存在状态；手动测试外链、安全跳转和长内容。
17. **风险：** 把 ranking score 表现为主观 AI 推荐；历史数据不足时图表误导。
18. **回滚方式：** 删除详情页并让卡片直接打开 GitHub。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): add repository detail pages`。
20. **完成后是否可以安全进入下一个 Task：** 详情语义和外链安全通过后，可以进入 2.1.4-H。

## Task 2.1.4-H — 新读取链路切换与旧链路回退

1. **Task ID：** 2.1.4-H
2. **Task 名称：** 新读取链路切换与旧链路回退
3. **开发目标：** 将 `/ai-discovery` 正式入口切换到新 Radar，同时保留可快速恢复 legacy UI/API 的回滚控制。
4. **前置依赖：** 2.1.4-G，且 shadow 数据达到门槛。
5. **涉及的现有文件：** protected `/ai-discovery/page.tsx`、legacy AI Discovery component/API、新 Radar component。
6. **预计新增文件：** server-only read-source configuration 或等价切换层、测试。
7. **预计修改文件：** AI Discovery 入口、`.env.example` 或服务器配置说明。
8. **是否涉及数据库：** 新旧模型并存。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 新 API 成为正式读取；legacy API 保留。
11. **是否涉及页面：** 是，正式读取切换。
12. **是否涉及 Auth / Owner Security：** 两套读取都必须 Owner-only。
13. **是否涉及 Cron：** 不改变抓取。
14. **是否涉及 GitHub API：** 浏览器仍不直接调用。
15. **验收标准：** 默认可切到新 Radar；回退不需要删除数据或重新部署数据库；`ai_discovery_snapshots` 继续保留。
16. **自动测试 / 手动测试要求：** 自动测试 new/legacy/非法配置；手动执行一次完整切换和回退演练。
17. **风险：** fallback 掩盖新错误；配置在 Preview 与 Production 不一致。
18. **回滚方式：** 将读取源恢复为 legacy；不回滚新表和新抓取数据。
19. **是否适合独立 Commit：** 是，建议 `feat(ai-intelligence): switch ai discovery to radar with legacy fallback`。
20. **完成后是否可以安全进入下一个 Task：** 新旧读取切换和回退均成功后，可以进入 Milestone 2.1.5。

## Milestone 2.1.4 验收点

- `/ai-discovery` URL 不变。
- 新 Radar、分类页、详情页完整可用。
- 所有页面和 API Owner-only。
- 浏览器不直接请求 GitHub。
- 状态、陈旧数据、部分失败和空数据均有明确 UI。
- legacy 读取可以通过受控开关恢复。

---

# 8. Milestone 2.1.5 — Production Validation

## Task 2.1.5-A — 自动质量门禁

1. **Task ID：** 2.1.5-A
2. **Task 名称：** 自动质量门禁
3. **开发目标：** 汇总 Phase 2.1 的自动测试、Lint、类型检查和生产构建验证。
4. **前置依赖：** Milestone 2.1.4 完成。
5. **涉及的现有文件：** 全部新模块和 package scripts。
6. **预计新增文件：** 必要的回归测试或测试 fixture。
7. **预计修改文件：** 测试配置和 scripts。
8. **是否涉及数据库：** 使用 mock 或隔离测试环境。
9. **是否涉及 Migration：** 验证 migration 顺序。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** 是。
13. **是否涉及 Cron：** 是。
14. **是否涉及 GitHub API：** 使用 mock，不消耗真实配额。
15. **验收标准：** test、lint、typecheck、production build 全部通过；无跳过的关键安全测试。
16. **自动测试 / 手动测试要求：** 自动执行完整 suite；记录命令和结果。
17. **风险：** 仅依靠 mock，无法发现部署环境差异。
18. **回滚方式：** 修正失败 Task，不允许通过删除测试绕过门禁。
19. **是否适合独立 Commit：** 是，建议 `test(ai-intelligence): complete phase 2.1 regression suite`。
20. **完成后是否可以安全进入下一个 Task：** 全部自动门禁通过后，可以进入 2.1.5-B。

## Task 2.1.5-B — Preview 数据库与 RLS 验证

1. **Task ID：** 2.1.5-B
2. **Task 名称：** Preview 数据库与 RLS 验证
3. **开发目标：** 在受控 Preview 环境验证 migrations、约束、索引、RLS 和新旧表并存。
4. **前置依赖：** 2.1.5-A；需获得执行数据库/Preview 操作的明确授权。
5. **涉及的现有文件：** 新 migrations、数据库类型、Supabase 配置说明。
6. **预计新增文件：** 可选的验证脚本或检查记录。
7. **预计修改文件：** 不应为通过验证而修改生产数据。
8. **是否涉及数据库：** 是。
9. **是否涉及 Migration：** 是，应用到 Preview。
10. **是否涉及 API：** 间接验证。
11. **是否涉及页面：** 否。
12. **是否涉及 Auth / Owner Security：** 验证 anon、authenticated 非 Owner 和 Owner RLS。
13. **是否涉及 Cron：** 否。
14. **是否涉及 GitHub API：** 否。
15. **验收标准：** 五张新表正确创建；旧 snapshot 完整；anon/非 Owner 不能读私人数据；合法后台写入成功。
16. **自动测试 / 手动测试要求：** SQL/客户端验证 RLS；记录表数、行数、约束和旧数据校验结果。
17. **风险：** Preview 共用 Production Supabase；错误环境导致误操作。
18. **回滚方式：** 停止应用使用新表；如环境允许，仅在确认无生产数据时处理 Preview Schema。
19. **是否适合独立 Commit：** 验证本身通常不需要代码 Commit；若新增验证脚本，则独立 Commit。
20. **完成后是否可以安全进入下一个 Task：** 环境归属和 RLS 全部确认后，可以进入 2.1.5-C。

## Task 2.1.5-C — Preview Owner Security 验证

1. **Task ID：** 2.1.5-C
2. **Task 名称：** Preview Owner Security 验证
3. **开发目标：** 对 Preview 页面、浏览器 API 和内部 API 执行完整身份攻击矩阵。
4. **前置依赖：** 2.1.5-B。
5. **涉及的现有文件：** protected layout、proxy、Owner API guard、所有新旧 API。
6. **预计新增文件：** 可重复安全验证脚本或测试记录。
7. **预计修改文件：** 只有发现缺陷时返回对应开发 Task 修复。
8. **是否涉及数据库：** 验证越权访问时涉及。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 是。
11. **是否涉及页面：** 是。
12. **是否涉及 Auth / Owner Security：** 核心。
13. **是否涉及 Cron：** 验证无效 Secret。
14. **是否涉及 GitHub API：** 不应因非法请求触发。
15. **验收标准：** 匿名、非 Owner、伪造 Cookie、过期 Session、随机 Authorization、无效 Cron Secret 全部拒绝；Owner 正常。
16. **自动测试 / 手动测试要求：** 自动与手动结合；覆盖刷新、新标签页、Logout 后旧页面刷新和 Supabase 暂时不可用。
17. **风险：** 测试只覆盖页面但遗漏直接 API；错误响应暴露内部信息。
18. **回滚方式：** 不进入后续部署，回到对应 Security Task 修复。
19. **是否适合独立 Commit：** 验证记录可独立 Commit；安全修复必须按缺陷单独 Commit。
20. **完成后是否可以安全进入下一个 Task：** 不得存在任何匿名或非 Owner 绕过后，可以进入 2.1.5-D。

## Task 2.1.5-D — Preview Cron 与 GitHub API 运行验证

1. **Task ID：** 2.1.5-D
2. **Task 名称：** Preview Cron 与 GitHub API 运行验证
3. **开发目标：** 验证真实 GitHub API、Secret、运行时间、配额、部分失败和幂等行为。
4. **前置依赖：** 2.1.5-C；Preview 必须具有独立且必要的 Secret。
5. **涉及的现有文件：** internal Cron Route、GitHub client、ingestion orchestrator、`vercel.json`。
6. **预计新增文件：** 可选运行报告。
7. **预计修改文件：** 只有真实运行暴露缺陷时才回到对应 Task。
8. **是否涉及数据库：** 写入 Preview 新表。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** internal API。
11. **是否涉及页面：** Status 页面验证。
12. **是否涉及 Auth / Owner Security：** 无效 Secret 必须拒绝。
13. **是否涉及 Cron：** 核心。
14. **是否涉及 GitHub API：** 核心。
15. **验收标准：** 正确 Secret 成功；无效 Secret 拒绝；普通浏览器不能触发；连续运行两次无重复；配额和 reset 信息可观测。
16. **自动测试 / 手动测试要求：** 手动受控触发成功、重复、无效 Secret 和模拟限流；检查日志不含 Token。
17. **风险：** Preview 不必要地持有 service role；真实测试过量消耗 GitHub 配额。
18. **回滚方式：** 禁用 Preview Cron、撤销 Preview Secret、将 internal route 指回 legacy。
19. **是否适合独立 Commit：** 验证本身不一定产生 Commit；修复必须单独 Commit。
20. **完成后是否可以安全进入下一个 Task：** Cron 安全、耗时和配额均符合要求后，可以进入 2.1.5-E。

## Task 2.1.5-E — 并行数据、读取切换与回滚演练

1. **Task ID：** 2.1.5-E
2. **Task 名称：** 并行数据、读取切换与回滚演练
3. **开发目标：** 在 Preview 比较 legacy 和新系统，验证正式切换及快速回退。
4. **前置依赖：** 2.1.5-D。
5. **涉及的现有文件：** compatibility adapter、read-source switch、legacy/new APIs 和 UI。
6. **预计新增文件：** 验证报告或发布 checklist。
7. **预计修改文件：** 原则上不修改代码；缺陷返回原 Task 修复。
8. **是否涉及数据库：** 同时读取 legacy 与新表。
9. **是否涉及 Migration：** 否。
10. **是否涉及 API：** 验证两套读取。
11. **是否涉及页面：** 验证切换前后 UI。
12. **是否涉及 Auth / Owner Security：** 两套链路均需验证。
13. **是否涉及 Cron：** 验证新数据更新后页面可见。
14. **是否涉及 GitHub API：** 间接。
15. **验收标准：** 新数据新鲜度、分类覆盖、重复率和 Top 项目合理；切到新系统成功；回到 legacy 成功；旧数据没有删除。
16. **自动测试 / 手动测试要求：** 手动完成一次 `legacy → new → legacy → new` 演练，并记录每一步结果。
17. **风险：** 把新旧榜单差异误判为错误；回退配置未在部署环境生效。
18. **回滚方式：** 读取源恢复 legacy，Cron 指回旧刷新，新表保留。
19. **是否适合独立 Commit：** 验证报告适合独立 Commit；配置变化不与业务代码混合提交。
20. **完成后是否可以安全进入下一个 Task：** 切换和回退演练均成功后，可以进入 2.1.5-F。

## Task 2.1.5-F — Production 验证与发布准备

1. **Task ID：** 2.1.5-F
2. **Task 名称：** Production 验证与发布准备
3. **开发目标：** 完成 Production 最小风险上线、数据验证、Cron 验证、文档同步和发布候选确认。
4. **前置依赖：** 2.1.5-E；需获得 Production、Merge 和 Tag 的逐项明确授权。
5. **涉及的现有文件：** 项目状态、README、架构、路线图、CHANGELOG、Supabase README、Vercel 配置。
6. **预计新增文件：** 如需要，增加运行手册或验证记录。
7. **预计修改文件：** 只同步实际完成状态，不提前宣称发布。
8. **是否涉及数据库：** Production additive migrations 和数据核验。
9. **是否涉及 Migration：** 是，获得授权后才应用。
10. **是否涉及 API：** 全部 Production 验证。
11. **是否涉及页面：** 全部 Production 验证。
12. **是否涉及 Auth / Owner Security：** 全面验证。
13. **是否涉及 Cron：** 验证单次合法 Production run。
14. **是否涉及 GitHub API：** 验证真实配额和数据。
15. **验收标准：** Owner 可用；匿名/非 Owner 被拒绝；Cron 正常；数据新鲜；旧 snapshot 完整；回滚路径有效；文档与实际状态一致。
16. **自动测试 / 手动测试要求：** Production smoke test、安全测试、数据完整性检查和回滚准备检查。
17. **风险：** Production Secret 缺失、Migration 环境错误、Cron 重复、读取源配置漂移。
18. **回滚方式：** 立即切回 legacy 读取和旧 Cron；停止新管线；保留 additive 新表，禁止破坏式删除。
19. **是否适合独立 Commit：** 文档同步适合独立 Commit；Merge 和 Tag 不与修复混合执行。
20. **完成后是否可以安全进入下一个 Task：** 所有验收完成后，Phase 2.1 v1.0 才具备 Merge/Tag 候选资格。

## Milestone 2.1.5 验收点

- 自动测试、Lint、类型检查和生产构建通过。
- Preview 完成数据库、RLS、Auth、Cron 和回滚验证。
- Production 安全与运行验证通过。
- `ai_discovery_snapshots` 仍完整保留。
- 文档与实际实现一致。
- 未经单独授权不 Merge、不 Tag。

---

# 9. Git 开发策略

## 推荐分支

```text
feature/ai-intelligence-v1
```

## 基线策略

- Phase 1 代码基线：`ai-workbench-v1.0`
- 对应 Commit：`82919c26939866ea1d79321bf8f7fd2bf282a135`
- 不直接在 `main` 开发。
- 正式创建分支前，必须先处理当前尚未提交的文档协调结果和权威规格文件。
- 不允许通过清理或覆盖工作区的方式丢弃这些文档变更。

## Commit 策略

- 每个 Development Task 原则上一个独立 Commit。
- 不将多个 Milestone squash 成一个 Commit。
- Migration、业务逻辑、UI、部署配置和文档尽量分开提交。
- 每个 Milestone 记录通过验收时的 Commit SHA。
- 如果某个 Task 失败，只回退该 Task；数据库已应用的 additive migration 使用后续修正 migration，不在 Production 直接删除表。
- 每个 Milestone 通过 Preview 验证后才能进入下一个 Milestone。

## 建议最终 Tag

模块级 Tag：

```text
ai-intelligence-v1.0
```

是否创建新的整体 Workbench Tag，应在后续更大阶段封板时另行决定。

---

# 10. Phase 2.1 Execution Order

正式开发前的非功能准备：

```text
确认当前文档变更
↓
将权威规格与 Documentation Reconciliation 形成可追溯基线
↓
确认工作区干净
↓
从 ai-workbench-v1.0 代码基线建立 feature/ai-intelligence-v1
```

第一个正式开发任务及完整顺序：

```text
2.1.0-A  自动测试基础
↓
2.1.0-B  Owner API 与 Cron 安全辅助层
↓
2.1.0-C  Supabase Session Refresh Proxy
↓
2.1.0-D  Protected Server Layout
↓
2.1.0-E  现有私人页面迁入 Protected Route Group
↓
2.1.0-F  AI Discovery 浏览器与 Cron 通道分离
↓
2.1.0-G  Finance API 保护与全站安全回归
↓
Milestone 2.1.0 验收
↓
2.1.1-A  Repository 与 Metrics 数据库基础
↓
2.1.1-B  Category、Ranking 与 Ingestion Run 数据库基础
↓
2.1.1-C  Supabase TypeScript 类型同步
↓
2.1.1-D  Repository 与 Metrics 持久化层
↓
2.1.1-E  Category、Ranking 与 Run 持久化层
↓
2.1.1-F  新旧数据系统兼容边界
↓
Milestone 2.1.1 验收
↓
2.1.2-A  GitHub 数据契约与 Repository Normalization
↓
2.1.2-B  六分类 Search Profiles
↓
2.1.2-C  GitHub HTTP Client
↓
2.1.2-D  有界并发与 Repository ID 去重
↓
2.1.2-E  Rate Limit 与失败模型
↓
2.1.2-F  Repository Upsert
↓
2.1.2-G  Daily Metrics Upsert
↓
2.1.2-H  Ingestion Run 与 Cron 集成
↓
Milestone 2.1.2 验收
↓
2.1.3-A  固定分类配置与确定性分类器
↓
2.1.3-B  多分类结果持久化
↓
2.1.3-C  日增长指标计算
↓
2.1.3-D  分类内 Ranking Score
↓
2.1.3-E  Ranking 原子发布
↓
2.1.3-F  Shadow Run 与并行验证
↓
Milestone 2.1.3 验收
↓
2.1.4-A  Radar 读取服务与 DTO
↓
2.1.4-B  Radar 与 Status API
↓
2.1.4-C  Category API
↓
2.1.4-D  Repository Detail API
↓
2.1.4-E  Radar 首页
↓
2.1.4-F  分类页
↓
2.1.4-G  Repository 详情页
↓
2.1.4-H  新读取链路切换与旧链路回退
↓
Milestone 2.1.4 验收
↓
2.1.5-A  自动质量门禁
↓
2.1.5-B  Preview 数据库与 RLS 验证
↓
2.1.5-C  Preview Owner Security 验证
↓
2.1.5-D  Preview Cron 与 GitHub API 运行验证
↓
2.1.5-E  并行数据、读取切换与回滚演练
↓
2.1.5-F  Production 验证与发布准备
↓
Phase 2.1 v1.0 完成候选
↓
获得单独授权后才考虑 Merge
↓
Production 最终确认后才考虑 ai-intelligence-v1.0 Tag
```

---

# 11. 当前停止点

- Development Task Breakdown 已完成。
- 尚未开始 Task 2.1.0-A。
- 尚未创建开发分支。
- 尚未修改代码、API、页面、数据库、Migration、Supabase 或 Vercel。
- 尚未执行 Commit、Push、Merge 或 Tag。
- 等待负责人确认后，从 Task 2.1.0-A 开始逐项开发。

