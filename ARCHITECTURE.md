# AI 工作台架构

工作台采用“壳层 + 独立功能模块”的结构：

- `src/app`：路由和页面组合，不放业务数据访问逻辑。
- `src/modules`：工作台模块清单与统一元数据契约。
- `src/components`：跨模块复用的布局和通用 UI。
- `src/features/<module>`：模块自有的组件、服务端逻辑、领域类型。
- `src/lib/supabase`：唯一的 Supabase 客户端封装位置。
- `supabase/migrations`：可追踪、可重复执行的数据库变更。

新增模块时，在 `src/features` 创建独立目录，并在 `src/modules/registry.ts` 注册其页面元数据；不应修改其他模块内部代码。
