# AI 创作与生活工作台

个人专属、模块化的网页端 AI 工作台。当前封版模块为医院挂号管理 V1，用于整理医院、科室、专家、重点关注和挂号状态，不包含自动登录、验证码绕过或自动抢号。

## 当前版本

- Release：医院挂号模块 V1
- Git Tag：`hospital-v1.0`
- 技术栈：Next.js 16、React 19、TypeScript、Tailwind CSS 4、Supabase
- 界面：深色科技风、卡片布局、响应式设计
- 数据隔离：Supabase Auth + Row Level Security，每位用户只能访问自己的记录

## 已实现功能

### 工作台首页

- 插件化模块注册表，医院挂号模块与预留模块统一展示
- 医院、科室、专家和重点关注专家数量统计
- 今日关注专家列表，展示专家、医院、科室、放号时间和当前状态
- 医院列表、专家列表和新增专家快速入口
- 未登录状态下显示安全登录引导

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

### 安全与数据

- Supabase 邮箱一次性登录链接
- 六张业务表及完整外键关联
- 所有业务表启用 RLS，并以 `auth.uid()` 隔离用户数据
- 浏览器仅使用 Supabase Project URL 和 anon public key
- 环境变量由 `.env.local` 管理，不提交密钥

> `appointments` 表已作为预约记录和删除保护的数据基础创建；V1 尚未提供独立的预约记录管理页面。

## 本地运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`，填入自己的 Supabase 配置：

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

不要在代码、README 或 Git 提交中保存真实密钥，也不要把 service role key 暴露给浏览器。

### 3. 初始化数据库

在 Supabase SQL Editor 执行：

```text
supabase/migrations/202608030001_hospital_registration.sql
```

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
| `/hospital-registration` | 医院列表、搜索、筛选和医院 CRUD |
| `/hospital-registration/[hospitalId]` | 医院详情及科室 CRUD |
| `/hospital-registration/doctors` | 专家 CRUD、筛选、重点关注和状态管理 |

## 项目目录结构

以下为 V1 核心源码结构；未列出 `node_modules`、`.next`、本地环境变量和锁文件：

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
│   │   ├── hospital-registration/
│   │   │   ├── [hospitalId]/page.tsx
│   │   │   ├── doctors/page.tsx
│   │   │   └── page.tsx
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── features/
│   │   └── hospital-registration/
│   │       ├── components/
│   │       │   ├── auth-panel.tsx
│   │       │   ├── department-panel.tsx
│   │       │   ├── doctor-form.tsx
│   │       │   ├── doctor-manager.tsx
│   │       │   ├── hospital-dashboard.tsx
│   │       │   ├── hospital-detail-manager.tsx
│   │       │   ├── hospital-form.tsx
│   │       │   └── hospital-registration-manager.tsx
│   │       ├── data/
│   │       │   ├── dashboard.ts
│   │       │   ├── departments.ts
│   │       │   ├── doctors.ts
│   │       │   └── hospitals.ts
│   │       └── types/
│   │           ├── doctor-status.ts
│   │           └── domain.ts
│   ├── lib/
│   │   └── supabase/
│   │       ├── client.ts
│   │       └── database.types.ts
│   └── modules/
│       ├── registry.ts
│       └── types.ts
├── supabase/
│   ├── migrations/
│   │   └── 202608030001_hospital_registration.sql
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

数据库还包含两组枚举：`availability_status` 和 `appointment_status`；所有可更新业务表通过触发器自动维护 `updated_at`。

## 模块化约定

- `src/app` 只负责路由和页面组合。
- 每个业务模块独立放在 `src/features/<module>`。
- 模块通过 `src/modules/registry.ts` 注册，不依赖其他业务模块内部实现。
- Supabase 客户端统一放在 `src/lib/supabase`。
- 数据库变更必须通过 `supabase/migrations` 记录。

更多设计说明见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

## 未来扩展点

以下仅作为路线记录，V1 未实现：

- 预约记录独立管理页面与历史归档
- 合规的放号时间提醒、日历和通知集成
- 医院与专家数据导入、导出和备份
- 更完整的 Dashboard 趋势统计和数据可视化
- 多条件保存筛选、标签和自定义分组
- 汇率中心、GitHub 软件排行榜、AI 软件管理
- 插画项目、雕塑项目和文件管理
- AI 工作流、日程提醒、笔记与数据统计模块
- 跨模块统一搜索、通知中心和权限扩展
- 自动化测试、可访问性测试和多设备视觉回归

未来扩展仍不得实现自动登录医院账号、绕过验证码或违反医院规则的自动抢号行为。

## Release Notes

详见 [CHANGELOG.md](./CHANGELOG.md)。
