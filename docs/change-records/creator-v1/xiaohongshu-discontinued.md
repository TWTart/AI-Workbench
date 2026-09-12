# Xiaohongshu Source Adapter — abandoned / discontinued

2026-09-12，用户正式终止小红书方案。不再排查浏览器控制、搜索同步或登录状态，不选择替代平台。

## 审计与分类

基线：Annotated Tag `creator-platform-neutral-foundation-v1.0`，Tag object `fe5c1a329ffb462b10fb44cba75b9931f1158e6c`，Commit `f0f80238027683fb82819fe6e09379182c43f523`。基线后无新提交；本轮清理前的业务增量全部未提交、未部署、未通过真实数据验收。

A — 撤销未稳定 PoC 增量：删除 search-session.ts、discovery-input.ts、discovery.ts、discovery-panel.tsx、discovery.test.tsx；撤销 Creator API/UI/input/repository/service/entities/trend 中的会话和 discovery_sample 集成及新增 API 测试。虽然若干命名通用，实际仅服务本轮未完成浏览器 PoC，尚非已验收通用能力。不存在另一个已安装的 Adapter、扩展、Helper、parser、调度、依赖或平台环境变量。

删除已核对为本轮真实样本的 `/private/tmp/creator-xhs-poc-partial-20260911.json`（10 条）；未删除用户浏览器资料、Cookie、登录或其他文件。仓库内无小红书样本文件。

B — 完整保留基线：Owner Auth、Preview 基础设施、RPC、平台无关人工 ingestion/Normalization、去重、Snapshot、Character/IP/Alias/Candidate、Heat/Velocity/Potential、Ranking/Planning/Brief、历史与不足状态、Creator UI、数据库最小权限。代码逐文件还原；`src`、`supabase`、依赖和 vercel.json 对基线无差异。未触碰冻结 Center。

## 当前状态

- Bilibili Source：abandoned / removed。
- Xiaohongshu Source Adapter：abandoned / discontinued / removed。
- 原因：本地浏览器控制不稳定，继续投入不符合当前开发优先级。
- Creator：平台无关基础保留，暂无正式外部平台数据源，等待用户后续决定。
- 历史 Phase 1.2 记录保留并显式标记停用；其中阻塞/下一步不再是有效任务。

## 数据库与 Production

未产生小红书 schema 或 migration，未向 Preview 导入小红书/fixture 数据。清理时仅对明确指定的独立 Preview `ai-workbench-preview` / `xaqzeytphjbtzbrdvqbr` 只读查询 Creator artifact 总数，结果 **0**。没有数据删除、migration、权限修改或数据库回滚。既有通用 migrations 原样保留。未连接或修改 Production 数据库，未生产部署。

## 验证与 Git

lint、typecheck 通过；完整测试 65 文件 / 799 项通过，7 项 PostgreSQL opt-in 未启用。build 通过（Next.js 16.2.12 编译、类型检查及页面生成完成）；git diff --check 通过。运行源码扫描无 Bilibili / Xiaohongshu / browser-assisted / discovery_sample / noWindowsAvailable 残留。Tag 对象与指向保持不变。

本次需要提交的最终差异仅为治理说明及历史 Change Record；在当前 feature/creator-center-v1 分支提交并推送，不合并 main、不打新 Tag、不部署 Production。提交 SHA 由最终报告提供，避免记录自身 Hash。
