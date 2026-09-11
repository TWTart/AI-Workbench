# Historical / Superseded — 原验收准备记录

以下为各历史阶段原始记录，不再指导当前数据源。当前状态见 [Creator README](README.md)，本次清理没有重新部署或导入。

# 真实数据验收准备：当前暂停点

日期：2026-09-09。本地 MVP 已获用户验收；这不等于真实数据验收、发布或冻结。

## 最新：Preview 权限修复与数据库验收通过（2026-09-10）

202609100001 权限迁移已仅应用到独立 Preview。service_role 表权限为 SELECT，追加只经现有 RPC；直接 INSERT/UPDATE/DELETE/TRUNCATE 被拒绝。匿名和 authenticated 无表／RPC 权限。Preview 事务测试与本地全回归通过，测试数据残留 0，原 16 表 schema 未变化。详见 [最小权限验收](../change-records/creator-v1/least-privilege-acceptance.md)。数据库端已具备真实数据验收条件；网站导入前仍须核对独立 Preview 应用配置与 Owner 登录，当前本地 env 仍指向原项目。未导入真实 Observation，未操作 Production。

以下失败记录保留为 Historical / Superseded。

## Preview migration 已应用，权限验收曾阻塞（2026-09-10）

经用户单独授权，只对 xaqzeytphjbtzbrdvqbr 执行 Creator 事务迁移，表／3 索引／RPC 已存在，RLS 已启用；原 16 表及 public/auth schema 指纹不变。Preview service_role 默认权限未被原迁移收窄，UPDATE/DELETE 仍可用，验收未通过；测试事务已中止，残留 Creator 行数为 0。未执行权限补丁、未修改 Production。详见 [迁移验收记录](../change-records/creator-v1/preview-migration-acceptance.md)。真实数据导入暂停。

以下连接准备与未迁移状态属于 Historical / Superseded。

## 当前状态更新：2026-09-10

Supabase CLI 2.117.0 已安装并完成授权，显式 Preview ref 的只读查询成功。Preview 为 ACTIVE_HEALTHY，已含 16 张 public 基础表（全部 RLS enabled）、一个 Auth 用户；Creator 表／函数尚不存在。无额外分支，无本地默认 link，无 CLI migration history 表，因此禁止直接批量 db push。完整证据及限制见 [CLI 准备记录](../change-records/creator-v1/cli-preparation.md)。用户本轮只授权连接准备与只读检查，迁移需下一次确认；未执行迁移或 Production SQL。

以下暂停／浏览器连接故障状态属于 Historical / Superseded，保留原始观察。

## Supabase：未迁移

### 当前状态：登录已完成，Preview 暂停／浏览器连接阻塞

用户已完成登录。管理页显示组织 `TWTart's workbench` 内有独立项目 `ai-workbench-preview`，ref 为 `xaqzeytphjbtzbrdvqbr`，与现有配置 `snmxfdcyepgcnlnjrbri` 不同。Preview 项目显示 `Project "ai-workbench-preview" is paused`，数据库入口禁用。其 `main / PRODUCTION` 标签指该独立项目的默认分支，不能与工作台当前连接的另一项目混淆。

尝试点击现有免费项目的 Resume project 并刷新；没有得到成功确认，最后可读状态仍为 paused。Browser tab 连接多次超时，原生窗口也未提供恢复成功证据，因此不能声称恢复操作已经生效。未进入 SQL Editor、未执行迁移或数据写入、未创建新项目／付费分支、未修改任何凭据。下一步需用户在 Edge 手动确认 Resume project 后项目已恢复，并保持 Mac 唤醒及浏览器可用。

以下登录／目标未确认记录为 Historical / Superseded，保留当时事实。

### 初次准备时的历史状态

本地配置仅发现 `snmxfdcyepgcnlnjrbri.supabase.co`，没有可确认的 Preview／非生产标记、独立环境文件或已连接的 Supabase 管理工具。可见 Edge 打开 Supabase 管理页面后要求登录。未操作登录、未申请付费分支、未创建项目、未更改认证、未执行数据库写入。Vercel Preview 并不能自动证明其数据库与 Production 隔离。

需要用户在已打开的 Supabase 页面完成登录，并明确现有非生产项目／分支的名称或 project ref。确认环境后才可应用 `supabase/migrations/202609090001_creator_observation_artifacts.sql`；不执行把所有历史迁移推向未知环境的批量操作。没有把本地 service role key 当成数据库 DDL 权限。

待执行的 Preview 验证：

1. 核实目标 project/branch 与 Production 不同；只读核对旧表、现有 Creator 表／函数及迁移历史，避免重复执行或覆盖同名对象。
2. 应用唯一 additive migration，记录目标、执行者、时间、SQL 摘要与结果。仅新增 Creator 表、约束、RLS/grants、RPC，不改变旧表。
3. 核对 RLS enabled，anon/authenticated 不得直接访问表／执行 RPC，service_role 仅需 select/insert/execute。验证 Owner API 的隔离、同源写入检查。
4. 通过事务内校验后 ROLLBACK 测试写入与回滚，或在明确隔离的验收身份下验证完整 API 路径；不把合成测试内容加入用户真实采样历史。重复编号须幂等，冲突须拒绝，失败不产生半个 Snapshot。
5. 第一批真实样本到来后再执行端到端真实读写验收。

目标项目已识别，其余 Preview 数据库检查仍 **NOT RUN / BLOCKED**。上一轮隔离本地 PostgreSQL 的 4 项 PASS 只作为已有证据，不能代替 Preview 验证。

回滚方案已审阅：保存新增表和数据，先回退 Creator 应用接入，禁止自动 DROP、删除样本或回滚旧表。DDL 中断须检查实际状态与事务结果，不盲目重跑。现有数据库未被修改，因此当前无数据库回滚操作可执行。

## 7 项依赖风险：已评估，未升级

联网 `npm audit --json` 再次确认 2 moderate、4 high、1 critical；这是 **7 个受影响包**，不是恰好 7 个独立漏洞。原始审计见 [JSON 记录](dependency-audit-20260909.json)。`npm ls` 核对了真实依赖路径。

| 包／当前版本 | 风险与影响范围 | 处理决定 |
| --- | --- | --- |
| next 16.2.12 | critical；Windows-hosted RCE 与 AVIF Image Optimization RCE 公告，且关联 sharp/postcss。当前开发在 Mac，不能因此排除 AVIF 风险或线上影响。 | 审计建议 16.3.4，跨次版本且涉及所有页面、路由和构建，触发用户规定的暂停条件。未升级。 |
| sharp 0.34.5 | high；libvips/libheif 继承漏洞，Next 间接运行依赖；公告修复边界分别涉及 0.35.0 / 0.35.4。 | 不强行 override 跨 0.x 次版本，随框架维护方案验证。 |
| Next 内 postcss 8.4.31 | high；CSS/sourceMappingURL 任意文件读取等。另有 8.5.25 副本，不能用安全副本掩盖旧副本。 | 审计给出的修复路径涉及 Next，暂不变更。 |
| nanoid 3.3.17 | high；自定义生成器 size=0 可无限循环；来自 PostCSS。 | 3.3.18 是公告范围之外的候选，源码未发现直接自定义生成器调用；不等于间接链已证明安全。可另作定向补丁。 |
| js-yaml 4.3.1 | high；空 merge source CPU 消耗；来自 ESLint 配置链。 | 4.3.2 为候选修复，当前未导入用户 YAML；开发工具暴露较低，不标记为已修复。 |
| @vitest/mocker 4.1.10 | moderate；redirect mock 任意文件读取。 | 4.1.11 为候选，涉及全仓测试工具链，需与 Vitest 一并核对。 |
| vitest 4.1.10 | moderate；同一公告直接及间接影响，不是额外独立 exploit。 | 未暴露测试 UI/server；拟与 mocker 定向补丁，当前不自动升级。 |

代码扫描未发现业务直接使用 `next/image`、sharp、js-yaml 或 nanoid 自定义 API；配置未明确禁用图片优化，因此不能仅凭未直接使用就声明 Next 图片端点不可达。未进行攻击性漏洞验证。没有运行 npm audit fix、改锁文件、加 overrides 或重构现有模块。

公告链接、受影响范围、建议修复均来自当次 npm 官方审计响应，详见 JSON 的 via.url。Next 修复需独立授权维护范围并做全模块回归；低风险补丁也应分开提交。当前接受的是“评估完成、修复未执行”，不是漏洞清零。

## 不扩功能的准备成果

[第一批采样说明](FIRST_BATCH.md) 与 [空白 JSON 模板](first-observation.template.json) 已准备。仅把现有页面的历史不足提示明确为“历史样本不足”，没有改算法或新增采集功能。数据源仍是用户人工提供的真实 B站搜索样本。

下一步需恢复已识别的 Preview 项目并恢复浏览器控制连接；框架升级维持暂停。不会推送、合并、打 Tag 或部署 Production。
