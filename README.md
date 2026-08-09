# AI 创作与生活工作台

个人专属、模块化的网页端 AI 工作台。项目当前以 Phase 1 的 Unified Auth Foundation 为整体稳定基线，并已封板 Hospital、Finance 与 AI Discovery 三个 Center。

## 当前版本

- 整体稳定基线：Phase 1
- Git Tag：`ai-workbench-v1.0`
- Commit：`82919c26939866ea1d79321bf8f7fd2bf282a135`
- 技术栈：Next.js 16、React 19、TypeScript、Tailwind CSS 4、Supabase
- 界面：深色科技风、卡片布局、响应式设计
- 当前阶段：Phase 1 已封板；Phase 2 尚未开始

| 已封板模块 | Tag | 状态 |
| --- | --- | --- |
| Hospital Center v1.0 | `hospital-v1.0` | 已封板 |
| Finance Center v1.0 | `finance-v1.0` | 已封板 |
| AI Discovery Center v1.0 | `ai-discovery-v1.0` | 已封板 |
| Platform Auth Foundation v1.0 | `platform-auth-v1.0` | 已封板，Preview 与 Production 已验证 |
| Phase 1 整体稳定基线 | `ai-workbench-v1.0` | 已封板 |

## 当前认证基线

当前统一认证方案是 Platform Auth Foundation：

- Supabase Auth Email + Password 登录，不提供公开注册入口。
- Browser Client 与 Server Client 使用 Cookie Session。
- 服务端通过 `OWNER_USER_ID` 与已验证 JWT 的 `auth.uid()`/subject 判断唯一 Owner，不以邮箱或客户端传参作为最终授权依据。
- 提供统一 `/login`、退出、找回密码、Recovery Callback 与重设密码流程。
- Service Role 仅允许由 server-only Admin Client 在明确的后台任务中使用，不得暴露到浏览器。

Phase 1 只建立了统一认证基础设施。全站页面、API、Server Action 与 Cron 的完整 Owner 保护，以及 Session 刷新代理和 Hospital Center 重复认证逻辑清理，尚未实施，属于 Phase 2 及后续工作。

Hospital Center v1.0 最初使用的邮箱 Magic Link/OTP 是历史方案；相关兼容 UI 和客户端 Session 分支目前仍保留在模块中，但不再代表 Workbench 的统一认证基线，等待后续阶段清理。

## 已实现功能

### 工作台首页

- 插件化模块注册表统一展示 Hospital、Finance、AI Discovery 与预留模块
- 医院、科室、专家和重点关注专家数量统计
- 今日关注专家列表，展示专家、医院、科室、放号时间和当前状态
- 医院列表、专家列表和新增专家快速入口

### 医院管理

- 医院列表、名称搜索和城市筛选
- 新增、编辑和删除医院
- 管理医院名称、城市、地址、官网、官方挂号网址和备注
- 删除前二次确认，并在存在关联科室或专家时阻止危险删除

### 科室管理

- 在医院详情页查看所属科室
- 新增、编辑和删除科室
- 管理科室名称和备注
- 存在关联专家时阻止删除

### 专家管理

- 专家列表和姓名搜索
- 按医院、科室及重点关注状态筛选
- 新增、编辑和删除专家
- 管理姓名、医院、科室、职称、擅长方向、出诊时间、放号时间、官方挂号链接和备注
- 删除前二次确认，存在预约记录时阻止删除
- 设置或取消重点关注
- 管理每日挂号状态：未查询、今日有号、今日无号、已预约、已完成

### Finance Center

- 以独立 Widget 注册表组织金融信息卡片。
- 通过本站服务端 API 与供应方适配器读取 Frankfurter 美元兑人民币参考汇率。
- UI 不直接依赖第三方汇率接口，便于后续替换数据源。

### AI Discovery Center

- 每日发现并展示 GitHub AI 开源项目 Top 10。
- 保存每日完整候选池快照，并结合 Star 总量、增长、活跃度和 AI 关键词计算排名。
- 普通读取使用 Supabase 最新快照；Vercel Cron 使用 Secret 验证后抓取 GitHub 并通过 Service Role 写入。

### 安全与数据

- Supabase Email + Password、Cookie Session 与 Single-Owner 身份基础
- 六张业务表及完整外键关联
- Hospital 六张业务表启用 RLS，并以 `auth.uid()` 隔离用户数据
- `ai_discovery_snapshots` 启用 RLS；anon/authenticated 当前可读，写入仅由服务端 Service Role 完成
- 浏览器只使用 Supabase Project URL 与 publishable/anon key；Owner ID 和所有 Secret 保持 server-only
- 环境变量由 `.env.local` 或部署平台管理，不提交真实密钥

> `appointments` 表已作为预约记录和删除保护的数据基础创建；V1 尚未提供独立的预约记录管理页面。

## 本地运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`，按当前启用能力填写配置：

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
OWNER_USER_ID=your-supabase-owner-user-id

# 仅用于 AI Discovery 后台刷新，全部为 server-only
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GITHUB_TOKEN=your-fine-grained-github-token
CRON_SECRET=your-long-random-secret
```

`OWNER_USER_ID`、Service Role、GitHub Token 与 Cron Secret 均不得使用 `NEXT_PUBLIC_` 前缀，也不得保存到代码、README 或 Git 历史中。Production 与 Preview 应分别按最小权限配置。

### 3. 初始化数据库

新建 Supabase 项目时，按顺序执行已有迁移：

```text
supabase/migrations/202608030001_hospital_registration.sql
supabase/migrations/202608050001_ai_discovery_snapshots.sql
```

启用 Supabase Email + Password，并在 Authentication 管理端维护唯一 Owner 账户。网站不提供 Signup 页面。Phase 1 没有新增或修改数据库 Schema、Migration 或 RLS Policy。

### 4. 启动开发环境

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)。

### 5. 质量检查

```bash
npm run lint
npx tsc --noEmit
npm run build
```

生产构建使用 `next/font` 获取 Geist 字体，首次构建需要能够访问 Google Fonts。

## 页面路由

| 路由 | 用途 |
| --- | --- |
| `/` | 工作台首页及医院挂号 Dashboard |
| `/login` | 统一 Password 登录 |
| `/forgot-password` | 发起密码恢复 |
| `/reset-password` | 在有效 Owner Recovery Session 中设置新密码 |
| `/auth/callback` | Supabase 密码恢复 Callback（Route Handler） |
| `/hospital-registration` | 医院列表、搜索、筛选和医院 CRUD |
| `/hospital-registration/[hospitalId]` | 医院详情及科室 CRUD |
| `/hospital-registration/doctors` | 专家 CRUD、筛选、重点关注和状态管理 |
| `/finance-center` | Finance Center |
| `/ai-discovery` | AI Discovery Center |

当前 API：

| API | 用途 |
| --- | --- |
| `GET /api/finance/exchange-rate` | 读取服务端汇率适配器结果 |
| `GET /api/ai-discovery/github-trending` | 读取最新快照；有效 Cron 请求执行后台刷新 |

以上业务页面与 API 的全站 Owner 保护仍是 Phase 2 待实施范围，不能仅凭 Phase 1 的认证基础判断其已经统一受保护。

## 项目目录结构

以下为 Phase 1 稳定基线的核心结构；未列出 `node_modules`、`.next`、本地环境变量、生成文件和锁文件：

```text
ai-workbench/
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── CHANGELOG.md
├── README.md
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── public/
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
├── src/
│   ├── app/
│   │   ├── ai-discovery/page.tsx
│   │   ├── api/
│   │   │   ├── ai-discovery/github-trending/route.ts
│   │   │   └── finance/exchange-rate/route.ts
│   │   ├── auth/callback/route.ts
│   │   ├── finance-center/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   ├── hospital-registration/
│   │   │   ├── [hospitalId]/page.tsx
│   │   │   ├── doctors/page.tsx
│   │   │   └── page.tsx
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── page.tsx
│   ├── features/
│   │   ├── ai-discovery-center/
│   │   ├── auth/
│   │   ├── finance-center/
│   │   └── hospital-registration/
│   ├── lib/
│   │   ├── auth/
│   │   │   ├── config.ts
│   │   │   ├── owner.ts
│   │   │   ├── recovery-method.ts
│   │   │   └── recovery.ts
│   │   └── supabase/
│   │       ├── admin.ts
│   │       ├── client.ts
│   │       ├── database.types.ts
│   │       └── server.ts
│   └── modules/
│       ├── registry.ts
│       └── types.ts
├── supabase/
│   ├── migrations/
│   │   ├── 202608030001_hospital_registration.sql
│   │   └── 202608050001_ai_discovery_snapshots.sql
│   └── README.md
└── tsconfig.json
```

## 数据库结构

```mermaid
erDiagram
    AUTH_USERS ||--o{ HOSPITALS : owns
    AUTH_USERS ||--o{ DEPARTMENTS : owns
    AUTH_USERS ||--o{ DOCTORS : owns
    AUTH_USERS ||--o{ DOCTOR_STATUSES : owns
    AUTH_USERS ||--o{ APPOINTMENTS : owns
    AUTH_USERS ||--o{ WATCHLIST : owns
    HOSPITALS ||--o{ DEPARTMENTS : contains
    DEPARTMENTS ||--o{ DOCTORS : contains
    HOSPITALS ||--o{ DOCTORS : groups
    DOCTORS ||--o{ DOCTOR_STATUSES : tracks
    DOCTORS ||--o{ APPOINTMENTS : has
    DOCTORS ||--o| WATCHLIST : watched_as
```

| 表 | 主要职责 | 关键关联 |
| --- | --- | --- |
| `hospitals` | 医院资料 | `owner_id → auth.users.id` |
| `departments` | 医院下属科室 | `(hospital_id, owner_id) → hospitals` |
| `doctors` | 专家及出诊、放号资料 | `(department_id, hospital_id, owner_id) → departments` |
| `doctor_statuses` | 专家每日挂号状态 | `(doctor_id, owner_id) → doctors` |
| `appointments` | 预约记录基础 | `(doctor_id, owner_id) → doctors` |
| `watchlist` | 重点关注专家 | `(doctor_id, owner_id) → doctors` |
| `ai_discovery_snapshots` | GitHub AI 项目每日候选池快照 | 按日期、仓库与排名建立唯一约束 |

数据库还包含两组枚举：`availability_status` 和 `appointment_status`；Hospital 可更新业务表通过触发器自动维护 `updated_at`。Hospital 私人数据由 `auth.uid()` 与 RLS 隔离；AI Discovery 快照当前是共享只读数据，anon/authenticated 可 SELECT，普通角色不可写。

## 模块化约定

- `src/app` 只负责路由和页面组合。
- 每个业务模块独立放在 `src/features/<module>`。
- 模块通过 `src/modules/registry.ts` 注册，不依赖其他业务模块内部实现。
- Supabase 客户端统一放在 `src/lib/supabase`。
- 数据库变更必须通过 `supabase/migrations` 记录。

更多设计说明见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

## 未来扩展点

以下仅作为路线记录，当前稳定基线尚未实现：

- 预约记录独立管理页面与历史归档
- 合规的放号时间提醒、日历和通知集成
- 医院与专家数据导入、导出和备份
- 更完整的 Dashboard 趋势统计和数据可视化
- 多条件保存筛选、标签和自定义分组
- AI Discovery 的 Hugging Face、AI 工具、Skills、MCP Servers 与收藏能力
- 插画项目、雕塑项目和文件管理
- AI 工作流、日程提醒、笔记与数据统计模块
- 跨模块统一搜索、通知中心和权限扩展
- 自动化测试、可访问性测试和多设备视觉回归

未来扩展仍不得实现自动登录医院账号、绕过验证码或违反医院规则的自动抢号行为。

## Release Notes

详见 [CHANGELOG.md](./CHANGELOG.md)。
