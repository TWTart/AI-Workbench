# AI 工作台架构

工作台采用“壳层 + 独立功能模块”的结构：

- `src/app`：路由和页面组合，不放业务数据访问逻辑。
- `src/modules`：工作台模块清单与统一元数据契约。
- `src/components`：跨模块复用的布局和通用 UI。
- `src/features/<module>`：模块自有的组件、服务端逻辑、领域类型。
- `src/lib/supabase`：唯一的 Supabase 客户端封装位置。
- `supabase/migrations`：可追踪、可重复执行的数据库变更。

新增模块时，在 `src/features` 创建独立目录，并在 `src/modules/registry.ts` 注册其页面元数据；不应修改其他模块内部代码。

## Finance Center

金融中心采用“页面壳层 + Widget 注册表 + 数据服务适配器”的内部结构：

- `components`：页面壳层、Widget 布局和独立信息卡片。
- `widgets/registry.ts`：金融 Widget 的唯一组合入口；新增品类时注册新的独立 Widget。
- `services`：数据源接口、供应方适配器和用例服务，UI 不直接依赖第三方接口。
- `types`：模块自有的数据与 Widget 契约。

当前公开参考汇率供应方通过服务端适配器接入。未来替换为实时行情服务时，只替换或注入新的供应方实现，不改动 Widget UI。

## AI Discovery Center

AI 发现中心沿用“页面壳层 + Widget 注册表 + 服务适配器”结构：

- `components`：Center 页面壳、Widget 网格、榜单和项目卡片。
- `widgets/registry.ts`：AI Discovery Widget 的唯一组合入口。
- `services/github-discovery-provider.ts`：GitHub REST API 适配器，仅在服务端读取 Token。
- `services/discovery-ranking.ts`：独立排名算法，综合 Star 总量、Star 增长、活跃度和 AI 关键词匹配度。
- `services/discovery-snapshot-repository.ts`：每日候选池快照的只读查询和服务端写入。
- `types`：模块自有的项目、API 响应和 Widget 契约。

浏览器只访问本站 `/api/ai-discovery/github-trending`。普通请求读取 Supabase 最新快照；携带有效 Cron 鉴权的 Vercel 定时请求才会调用 GitHub、计算排名并写入当天快照。

`ai_discovery_snapshots` 是跨用户共享的公共发现数据：anon 和 authenticated 角色只读，写入仅允许服务端 Service Role。每日保存完整候选池并向页面返回排名前十，以便下一日计算候选仓库的 Star 增长。
