# 星旅手册主题改版

日期：2026-09-08。授权来源：用户要求将现有网站改为米哈游《原神》游戏 UI 的感觉。

## Search-First

已搜索当前源码、现有依赖、已安装 Skill 目录清单、npm 和 GitHub；在线检索在 Microsoft Edge 可见窗口中进行。

决策为 Extend：复用现有 React / Tailwind 和业务组件，增加共享导航壳与语义主题。未新增依赖，未拷贝外部项目代码或游戏素材。

| 候选 | 现场查看信息 | 结论 |
| --- | --- | --- |
| https://github.com/spadaval/genshin-ui | MIT，1 Star / 0 Fork，最近提交 2021-02-09，README 为 Create React App Tailwind starter | 旧起步模板，不替换现有 Next.js 项目 |
| https://github.com/mrzjy/GenshinStyleChatWebUI | Apache-2.0，2 Stars / 0 Fork，最近提交 2023-05-12，Flask 聊天 UI，无 Release | 可作为视觉方向参考，结构不适合表单和榜单 |
| https://www.npmjs.com/package/@shi-zhong/genshin-ui | 搜索页显示 1.0.3、两年前发布、0 dependents，未显示许可证 | 维护与许可证据不足，不引入 |

## 改动

- 首页采用远山背景、章节卡片、徽章和细金边；预留模块为无链接的待开放卡片。
- 统一深蓝导航，显示当前页面，保留实际模块路径与退出登录操作；窄屏使用顶部导航。
- 登录、找回密码、设置新密码复用同一视觉容器，沿用原有认证动作。
- 全站改为米白面板与深色正文，使用明确的成功、错误和提示色。
- AI 榜单宽表切换点提高至 2xl，给侧栏留出空间；窄屏保留原有项目卡片展示。
- 提供焦点轮廓、跳转正文链接和减少动态效果支持。

## 验证

- TypeScript、ESLint、`git diff --check` 通过。
- 原有 62 个测试文件 / 724 项测试全部通过。适配导航壳层的内容保留断言及新展示文案，保留认证失败、未授权、过期 Session 等安全测试。
- Production build 通过。
- Edge 实际检查：登录页桌面视觉、找回密码链接跳转、恢复页面内容；未提交登录或恢复表单。
- 私有页面未登录，故未完成真实数据下的浏览器视觉验收。
- 浏览器 viewport 能力未实际改变页面宽度，因此不将手机视觉验收记为通过。响应式规则已实现，仍需实际窄屏复核。
- 另生成静态首页预览至 AI/Outputs/workbench-genshin-ui/index.html，不含私人数据，非生产路由。浏览器安全策略禁止自动打开该本地文件，未绕过。

无 API、数据库、Migration、权限、调度、依赖与环境变量变更。未推送、合并 main、创建新 Tag 或部署线上。
