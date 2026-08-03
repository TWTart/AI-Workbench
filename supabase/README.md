# Supabase 初始化

1. 在 Supabase 创建项目，并启用 Email 登录。
2. 复制根目录 `.env.example` 为 `.env.local`，填入项目 URL 与 anon key。
3. 在 Supabase SQL Editor 执行 `migrations/202608030001_hospital_registration.sql`。

表结构使用 `auth.uid()` 标识数据所有者，并为所有业务表启用了 Row Level Security。只有已登录用户能够读写自己的记录，anon key 可以安全地由浏览器客户端使用；不要在前端配置 service role key。

当前迁移包含：

- `hospitals`：医院
- `departments`：医院下属科室
- `doctors`：专家及出诊、放号信息
- `doctor_statuses`：专家每日挂号状态
- `appointments`：已安排的预约记录
- `watchlist`：重点关注专家
