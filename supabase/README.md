# Supabase 当前基线与初始化

本文描述 `ai-workbench-v1.0`（Commit `82919c26939866ea1d79321bf8f7fd2bf282a135`）对应的 Supabase 状态。

## 认证基线

- 当前统一方案是 Supabase Auth Email + Password，不是 Hospital v1.0 最初使用的 Magic Link/OTP。
- 网站不提供公开 Signup；唯一 Owner 账户由 Supabase Authentication 管理端维护。
- Browser Client 与 Server Client 使用 publishable/anon key 和 Cookie Session。
- 服务端使用 `OWNER_USER_ID` 比对已验证 JWT 的用户 UID，作为 Single-Owner 授权基础。
- `/auth/callback` 只处理密码恢复流程，恢复 Session 还必须通过 Owner 与 recovery authentication method 检查。
- Service Role 只允许由 server-only Admin Client 在明确的后台刷新路径使用，不得导入客户端代码。

Phase 1 已封板统一认证基础，但尚未完成所有页面、API、Server Action 与 Cron 的统一 Owner 保护。Hospital Center 内仍保留的 Magic Link/客户端 Session UI 是待清理的历史实现，不代表当前统一认证方案。

## 环境变量

复制根目录 `.env.example` 为 `.env.local`，按所启用能力填写：

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
OWNER_USER_ID=your-supabase-owner-user-id

# AI Discovery 后台刷新专用，全部为 server-only
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GITHUB_TOKEN=your-fine-grained-github-token
CRON_SECRET=your-long-random-secret
```

只有 URL 和 publishable/anon key 可以使用 `NEXT_PUBLIC_`。`OWNER_USER_ID`、Service Role、GitHub Token 和 Cron Secret 不得暴露给浏览器或提交 Git。

## 数据库迁移

新项目按顺序执行：

1. `migrations/202608030001_hospital_registration.sql`
2. `migrations/202608050001_ai_discovery_snapshots.sql`

Phase 1 Unified Auth Foundation 没有新增或修改数据库 Schema、Migration、外键或 RLS Policy。

## 当前表与安全边界

Hospital Center 六张私人业务表：

- `hospitals`
- `departments`
- `doctors`
- `doctor_statuses`
- `appointments`
- `watchlist`

这些表使用 `owner_id`（默认 `auth.uid()`）、所有者复合外键和 RLS。`authenticated` 角色只能在 Policy 允许时读写自身 UID 对应的数据。

AI Discovery 使用 `ai_discovery_snapshots` 保存每日候选池。该表启用 RLS；当前 `anon` 与 `authenticated` 角色可 SELECT，普通角色无写权限，写入由通过后台鉴权的服务端任务使用 Service Role 完成。

## 已封板基线

- Hospital Center v1.0：`hospital-v1.0`
- Finance Center v1.0：`finance-v1.0`
- AI Discovery Center v1.0：`ai-discovery-v1.0`
- Platform Auth Foundation v1.0：`platform-auth-v1.0`
- Phase 1 整体稳定基线：`ai-workbench-v1.0`
