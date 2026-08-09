# Changelog

本文件记录 AI 创作与生活工作台的重要版本变更。

## platform-auth-v1.0 — 2026-08-09

Platform Auth Foundation Release。

### 统一认证基础

- 使用 Supabase Auth 的 Email + Password 登录方式。
- 建立基于 Cookie Session 的 Supabase Browser Client 与 Server Client。
- 建立独立的 server-only Admin Client，隔离 Service Role 使用范围。
- 使用 server-only `OWNER_USER_ID` 校验唯一 Workbench Owner，不以邮箱或客户端输入作为最终授权依据。
- 建立统一登录和退出流程，登录失败使用不泄露账户状态的通用错误。
- 网站不提供 Signup 或 Create Account 入口。

### 密码恢复

- 建立 `/forgot-password`、`/auth/callback` 与 `/reset-password` 完整恢复流程。
- Recovery Session 与普通登录状态分离。
- 完成恢复邮件、Callback、密码更新和新密码重新登录验证。

### 部署与安全验证

- 完成 Vercel Preview 与 Production Auth 验证。
- 验证 Cookie Session、Owner 判断、退出和密码恢复流程。
- 保持 `OWNER_USER_ID` 和 Service Role 为 server-only 配置，不提交真实配置或 Secret。
- Phase 1 未修改数据库结构或 RLS Policy。

### 范围说明

- 本版本封板统一认证基础设施。
- 全站页面、API、Server Action 与 Cron 的完整 Owner 保护留待 Phase 2 及后续阶段实施。

## hospital-v1.0 — 2026-08-03

医院挂号管理模块首个稳定版本。

### 工作台基础

- 建立 Next.js、TypeScript、Tailwind CSS 和 Supabase 项目基础。
- 建立模块注册表和按功能模块隔离的目录结构。
- 完成深色科技风、卡片式和响应式工作台首页。
- 预留未来模块入口，新增模块无需修改医院挂号模块内部代码。

### 医院与科室

- 支持医院列表、名称搜索和城市筛选。
- 支持医院新增、编辑、删除和关联数据删除保护。
- 支持医院详情及其科室列表。
- 支持科室新增、编辑、删除和关联专家删除保护。

### 专家管理

- 支持专家列表、姓名搜索及医院、科室、重点关注筛选。
- 支持专家新增、编辑、删除和预约记录删除保护。
- 支持职称、擅长方向、出诊时间、放号时间、官方入口和备注。
- 支持普通与重点关注切换。
- 支持未查询、今日有号、今日无号、已预约和已完成状态。

### Dashboard

- 统计医院、科室、专家和重点关注专家数量。
- 展示重点关注且尚未完成的今日关注专家。
- 提供医院列表、专家列表和新增专家快速入口。

### 数据与安全

- 建立 `hospitals`、`departments`、`doctors`、`doctor_statuses`、`appointments` 和 `watchlist` 六张业务表。
- 建立医院、科室、专家、状态、预约和关注之间的外键关系。
- 为六张表启用 RLS，按当前登录用户隔离数据。
- 使用 Supabase 邮箱一次性登录链接。
- 通过 `.env.local` 管理真实配置，并仅提交 `.env.example`。

### 验证

- ESLint 通过。
- TypeScript 类型检查通过。
- Next.js 生产构建通过。
- 本地开发与生产服务器均可启动。
- Supabase client 和六张业务表的 anon key 只读访问验证通过。

### V1 范围说明

- 不包含自动抢号、自动登录医院账号或验证码绕过。
- 不包含自动提醒或独立预约记录管理页面。
- 不包含医院挂号以外的预留工作台模块。
