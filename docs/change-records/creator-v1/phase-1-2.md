# Historical — Xiaohongshu Source Adapter abandoned / discontinued

用户已终止本方案，以下内容仅保留历史事实。所有“下一步”“阻塞”“待验证”均不再是有效任务。未验收业务增量已撤销，状态以 [清理记录](xiaohongshu-discontinued.md) 为准。

2026-09-12。基线 `creator-platform-neutral-foundation-v1.0` / `f0f80238027683fb82819fe6e09379182c43f523`，分支 `feature/creator-center-v1`。未提交、push、merge、tag 或部署。Production 未操作；其他 Center、Auth、Cron、依赖与数据库未改动。

## Search-First

已搜索当前 Creator 源码、安装 Skills、GitHub connector；npm 官方元数据查询因网络及中断未完成，不声称已覆盖该渠道。复用现有 Zod 4.5.4、entities、Brief、repository/RPC，不安装依赖。

- [Zod](https://github.com/colinhacks/zod)：MIT；GitHub 查询最近 push 2026-09-12，release 4.6.2（09-10）。Extend 已安装版本，不升级。
- [Playwright](https://github.com/microsoft/playwright)：Apache-2.0，最近 push 09-11 / release 1.63.0（09-04）。只借鉴重新定位与状态确认思想；引入新运行时不修复当前 CUA 状态，不采用。
- [browser-use](https://github.com/browser-use/browser-use)：MIT，最近 push 09-10 / release 0.13.10（09-04）。额外 Python agent/browser 栈，与本轮保留现有架构要求不符，不采用。
- Build 限于项目特有的结果归属规则与 Discovery 描述性投影；没有通用爬虫、滚动、等待循环或隐藏接口。

## 浏览器事实与根因边界

旧 JSON 10 条真实记录 ID 唯一，9 个可见标题、1 个 null；作者、点赞、日期原文存在。准确 sampled_at 未记录，不能以整理时间冒充采样时间，旧文件未导入。

本轮先正常刷新并重新绑定现有 Edge，读取到长离内容（如 69d366ee0000000021010b25、6a48a628000000001603c060），证明结果并非永久不更新。浏览器 inventory 曾超时，原生读取曾出现 ScreenCaptureKit -3811。后来再次读取成功，标签显示“睡眠”。

在用户继续后进行一次输入：搜索框明确变成今汐，再按 Return；窗口标题与地址变成今汐，但全量 AX 中 HTML 文档标题仍是长离，内容仍为长离。未滚动、未清除登录、未切换 Profile、未看到验证码或平台风控。

**已确认问题**：外层浏览器状态与页面内容就绪不同步，只检查输入/窗口/URL 不足以确认采样归属。**未确认的底层根因**：页面休眠/SPA 未完成与控制工具缓存各自的影响；无法凭该证据认定某一个是唯一原因。未将新的拒绝规则声称为已修复浏览器本身。

真实 A → B → A 未通过：本次第一轮 A（今汐）未取得可接受的新结果，B 与第二次 A 不继续。10/10/10 只在明确标记的单元测试 fixture 验证，不是实时采样结果。真实合格批次 0，Preview 写入 0；未重新验证 Preview 网站。

## 实现与隔离

`search-session.ts` 验证请求/输入/HTML 标题/URL、时间顺序、两次独立读到的稳定 ID/标题及跨关键词 80% 重合拒绝；失败为 stale_result_state，不能推进 tracker 或写入。JSON 证据是用户提供，不能自动证明底层工具确实产生了新 DOM。

`discovery-input.ts` 与 `discovery.ts` 新增明确 Discovery 批次与描述性 Snapshot；不伪造 coverage，不推导发布时间。保存 null/missing_fields/raw labels。复用实体和 Brief，仅作内容证据与构图练习，不输出正式 Heat/Ranking 或增长。API/UI 独立展示，原严格输入校验与公式保留。完整契约以 [Creator README](../../creator-center/README.md) 为准。

JSONB artifact 内扩展无需 schema/migration；RPC、RLS、权限不变。只通过现有 append 路径写入；本轮未对远程数据库写入任何数据或 fixture。

## 验证

- lint：通过。
- typecheck：通过。
- test：66 个测试文件通过，816 项通过；1 文件 / 7 项隔离 PostgreSQL opt-in 测试未启用。本轮无 schema/RPC 修改，未重跑远程数据库验收。
- build：Next.js 16.2.12 编译、类型检查及页面生成通过，仅本地构建，不部署。
- 新增 17 项测试：A/B/A、旧结果拒绝、失败不推进序列、字段绑定、时间/凭据拒绝、null 和缺失说明、去重/幂等、批次不可伪装、正式 Snapshot 隔离、候选/Brief、Discovery 展示/API 隔离及平台耦合保护。
- git diff --check：通过；修改范围仅 Creator 及对应治理文档，无数据库/依赖/冻结 Center 改动。

不以本地渲染测试冒充 Preview 页面验收。页面组件渲染测试明确含“真实 Discovery 样本”“不是严格24小时趋势数据”“历史样本不足”；真实 Preview 显示尚未验证。

## 下一步

先使本人 Edge 当前小红书标签真正处于活动状态，再确认 HTML 标题和结果随输入更新；不重新登录或清除 Profile。真实 A → B → A 通过前禁止导入。若仍不同步，应停在工具连接/页面状态边界，不开发新采集架构。无需回滚数据库；没有执行 migration。

### 人工激活后的复查（同日）

用户确认“已激活”后，工具读取到非睡眠的“角与今汐”详情页及背后今汐结果，登录状态保留。Escape 无变化；点击浏览器返回后外层地址变为 /explore，但 HTML 标题与截图仍为详情。随后只点击截图中详情关闭按钮即返回 noWindowsAvailable，没有滚动，立即停止。

此证据否定“只需激活即可解决”或“故障仅由滚动触发”的假设，但不能确定工具内部根因。当前缺少稳定的窗口操作与内容同步能力；本轮不再要求重复激活或重新登录，不实施替代架构。新增合格搜索批次仍为 0，A/B/A 未通过，Preview 未写入，Production 未操作。此次复查只补充本记录，未修改业务代码；上列测试对应的代码保持不变。
