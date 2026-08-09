# AI 工作台项目状态

更新时间：2026-08-09

## 当前稳定基线

- 稳定分支：`main`
- 稳定 Commit：`d39f623a3ec7343223bca09c2960c82f7e4ddac4`
- Production：`https://ai-workbench-sooty.vercel.app`
- Phase 1（Unified Auth Foundation）：已完成、已合并、已部署并封板
- Phase 2：等待规划，尚未开始

## 已封板模块

| 模块 | 当前版本 | Git Tag | Commit ID | 状态 |
| --- | --- | --- | --- | --- |
| Hospital Center（医院挂号） | v1.0 | `hospital-v1.0` | `894e5d9b54db6b8a0c026b1ddbc8e2bd88646e3b` | 已封板 |
| Finance Center（金融中心） | v1.0 | `finance-v1.0` | `b658533d9a50a2c3f6d9da43f0d1f934881280e5` | 已封板 |
| AI Discovery Center（AI 发现中心） | v1.0 | `ai-discovery-v1.0` | `45a81249739e4d9565fc75fb89d72843121b7193` | 已封板 |
| Platform Auth Foundation（统一认证基础） | v1.0 | `platform-auth-v1.0` | `d39f623a3ec7343223bca09c2960c82f7e4ddac4` | 已封板，Production 已验证 |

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

本阶段未修改数据库结构或 RLS Policy。

## 当前边界

Phase 1 只完成统一认证基础设施。全站页面、API、Server Action、Cron 的完整 Owner 访问保护，以及 Hospital Center 独立登录逻辑清理，属于 Phase 2 及后续阶段，当前尚未实施。

## 下一阶段

Phase 2 等待独立规划与授权。未经确认，不开始路由或 API 保护改造。
