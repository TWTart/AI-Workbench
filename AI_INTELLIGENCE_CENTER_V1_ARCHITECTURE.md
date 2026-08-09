# 《AI Intelligence Center v1.0 Architecture Specification》

状态：**Architecture Confirmed**  
阶段：Phase 2.1  
产品定位：**GitHub AI Ecosystem Radar**  
实现状态：尚未开始

本规格以 Grill Me 审查后的七项约束为冻结决策，不再保留 Skill Center、多数据源、本地 Skill 管理或复杂推荐算法分支。

---

## 1. 产品目标

AI Intelligence Center v1.0 用于每天自动发现、分类、追踪和展示 GitHub 上值得关注的 AI 项目。

核心价值：

- 集中观察 GitHub AI 生态。
- 从大量仓库中筛选活跃、有增长且相关的项目。
- 按领域形成稳定分类。
- 记录 Stars、Forks 与活跃度变化。
- 提供可解释、可重复的分类排名。
- 为后续收藏、日报和 Automation Center 提供可靠数据基础。

页面名称建议：

> AI Intelligence Center  
> GitHub AI Ecosystem Radar

---

# 2. 功能范围

## 2.1 v1.0 包含

- GitHub Repository 自动采集。
- 六类 AI 项目分类。
- Repository ID 去重。
- 仓库基本资料同步。
- Stars、Forks 每日指标。
- Star/Fork 增长计算。
- 最近代码活动时间。
- GitHub Topics 与系统分类标签。
- 每个分类的独立排名。
- 全局 Radar 概览。
- 分类列表。
- Repository 详情。
- 最近一次成功刷新时间。
- 数据源健康和失败状态。
- Owner-only 页面与 API。
- 独立 Cron 刷新通道。

## 2.2 v1.0 明确不包含

- 独立 Skill Center。
- Skill 安装、卸载和更新。
- 本地 Skill 路径或版本扫描。
- 自动安装 GitHub 项目。
- Hugging Face。
- RSS/Atom。
- 新闻网站。
- 社区和社交媒体数据。
- 网页抓取。
- LLM 自动摘要。
- AI 个性化推荐。
- 向量数据库或语义搜索。
- 收藏、评分、个人备注。
- 自动日报和通知。
- 通用 Automation Center。
- 任意 Shell、Webhook 或代码执行。

Skill 只作为 GitHub 项目的一个 Discovery 分类。

---

# 3. 页面结构

v1.0 保持现有 `/ai-discovery` URL，避免无必要的路由迁移。

所有页面放入 protected Route Group，由 Server Layout 执行 Owner 验证；Route Group 不改变 URL。

```text
src/app/(protected)/ai-discovery/page.tsx
src/app/(protected)/ai-discovery/category/[category]/page.tsx
src/app/(protected)/ai-discovery/repositories/[repositoryId]/page.tsx
```

## 3.1 Radar 首页

URL：

```text
/ai-discovery
```

展示：

- 数据更新时间。
- 最近刷新状态。
- 全局高热度项目。
- New & Rising。
- 最近活跃项目。
- 六个分类入口。
- 每个分类 Top 项目。
- GitHub 数据源健康状态。
- 数据过期提示。

首页不承担复杂筛选和全部仓库展示。

## 3.2 分类页

URL：

```text
/ai-discovery/category/ai-art
/ai-discovery/category/video-generation
/ai-discovery/category/ai-coding
/ai-discovery/category/agent
/ai-discovery/category/automation
/ai-discovery/category/skill-discovery
```

支持：

- 分类项目列表。
- 按综合热度排序。
- 按 Star 增长排序。
- 按 Stars 排序。
- 按最近活跃时间排序。
- Language 筛选。
- GitHub Topic/系统标签筛选。
- 分页或游标加载。
- 显示排名计算依据。

## 3.3 Repository 详情页

URL：

```text
/ai-discovery/repositories/[repositoryId]
```

展示：

- 项目名称与 GitHub 地址。
- 项目介绍。
- Stars。
- Forks。
- Star/Fork 增长。
- Primary Category。
- Secondary Categories。
- GitHub Topics。
- 系统分类标签。
- 主要开发语言。
- License。
- GitHub 创建时间。
- GitHub 元数据更新时间。
- 最后代码 Push 时间。
- Workbench 首次发现时间。
- Workbench 最近观察时间。
- 历史指标趋势。
- 当前排名和推荐原因。

必须明确区分：

- `updated_at`：GitHub 元数据更新时间。
- `pushed_at`：最后代码活动时间。
- `observed_at`：Workbench 抓取时间。

页面默认将 `pushed_at` 标注为“最近代码活动”。

---

# 4. 分类体系

## 4.1 固定分类

| Slug | 名称 | 范围 |
|---|---|---|
| `ai-art` | AI 绘画 | 图像模型、ComfyUI、LoRA 工具、图像插件与工作流 |
| `video-generation` | 视频生成 | 视频模型、AI 剪辑、视频工作流和相关工具 |
| `ai-coding` | AI Coding | Codex、代码 Agent、IDE 工具、代码生成和开发辅助 |
| `agent` | Agent | Agent 框架、Multi-Agent、Agent Runtime |
| `automation` | Automation | Workflow、RPA、自动化编排和任务工具 |
| `skill-discovery` | Skill Discovery | GitHub 上公开的 AI Skill、Skill 集合和 Skill 开发框架 |

## 4.2 多分类规则

分类不是互斥关系。

每个仓库拥有：

- 一个 Primary Category。
- 零到多个 Secondary Categories。
- GitHub Topics。
- 系统生成标签。

示例：

```text
Repository: Codex Automation Skill

Primary Category:
skill-discovery

Secondary Categories:
ai-coding
automation

Tags:
codex
skill
workflow
automation
```

## 4.3 分类信号

v1.0 只使用确定性规则，不调用 LLM。

信号来源：

- 命中的 Search Profile。
- Repository name。
- Description。
- GitHub Topics。
- Language。
- GitHub Search 中的 README 匹配结果。

v1.0 不额外下载和解析完整 README。README 只参与 GitHub Search 候选发现，避免额外请求和不可信 HTML 处理。

分类结果保存：

- Category。
- 是否 Primary。
- Confidence。
- Matched signals。
- Taxonomy version。
- Classification time。

低置信度项目可以保留为 `unclassified` 内部状态，但不能无依据强制进入某个分类。

---

# 5. 数据模型

第一阶段采用 GitHub 专用模型，不建立通用多来源 Intelligence 抽象。

所有业务数据以 `owner_id` 隔离，符合当前 Single-Owner 和 fail-closed 原则。

## 5.1 `github_ai_repositories`

职责：保存仓库当前规范化资料。

主要字段：

- `id`
- `owner_id`
- `github_repository_id`
- `owner_login`
- `repository_name`
- `full_name`
- `html_url`
- `description`
- `language`
- `github_topics`
- `license_spdx`
- `is_archived`
- `is_fork`
- `github_created_at`
- `github_updated_at`
- `github_pushed_at`
- `first_seen_at`
- `last_seen_at`
- `created_at`
- `updated_at`

约束：

- `unique(owner_id, github_repository_id)`
- `unique(owner_id, full_name)`
- GitHub URL 必须使用允许的 HTTPS GitHub 域名。
- Archived/Fork 默认不进入排名候选。

## 5.2 `github_ai_repository_metrics`

职责：保存每日指标，用于增长计算。

主要字段：

- `id`
- `owner_id`
- `repository_id`
- `observation_date`
- `stars`
- `forks`
- `open_issues`
- `observed_at`

约束：

- `unique(owner_id, repository_id, observation_date)`
- Stars、Forks、Issues 不得小于零。
- 同日任务重复执行必须更新或忽略已有数据，不能重复插入。

## 5.3 `github_ai_repository_categories`

职责：保存多分类结果。

主要字段：

- `owner_id`
- `repository_id`
- `category`
- `is_primary`
- `confidence`
- `matched_signals`
- `taxonomy_version`
- `classified_at`

约束：

- `unique(owner_id, repository_id, category)`
- 每个 Repository 最多一个 Primary Category。
- Confidence 范围为 0–1。
- Category 使用固定枚举或 Check Constraint。

## 5.4 `github_ai_rankings`

职责：保存每日分类排名。

主要字段：

- `owner_id`
- `ranking_date`
- `category`
- `repository_id`
- `rank`
- `score`
- `score_breakdown`
- `algorithm_version`
- `created_at`

约束：

- `unique(owner_id, ranking_date, category, rank)`
- `unique(owner_id, ranking_date, category, repository_id)`
- Rank 必须大于零。
- Score 必须保持固定范围。
- 必须保存算法版本和评分分解。

## 5.5 `github_ai_ingestion_runs`

职责：记录采集任务健康状态。

主要字段：

- `id`
- `owner_id`
- `scheduled_for`
- `status`
- `started_at`
- `finished_at`
- `requests_count`
- `candidates_count`
- `unique_repositories_count`
- `updated_repositories_count`
- `ranked_repositories_count`
- `rate_limit_remaining`
- `rate_limit_reset_at`
- `failure_code`
- `failure_summary`

状态：

- `running`
- `succeeded`
- `partial`
- `failed`

错误摘要不得包含 GitHub Token、请求 Authorization Header 或数据库敏感信息。

## 5.6 现有表兼容策略

现有：

```text
ai_discovery_snapshots
```

暂时保留，不直接删除或破坏。

原因：

- 它保存 AI Discovery v1.0 历史数据。
- 当前唯一约束不支持多个分类各自拥有 Rank 1。
- 它每天重复保存 Repository 元数据，不适合作为长期规范化模型。

迁移原则：

1. 新模型独立建立。
2. 新旧读取结果进行对照。
3. 新模型通过 Production 验证。
4. 再单独规划旧表只读归档或退役。
5. v1.0 不删除历史数据。

---

# 6. GitHub API 数据流程

## 6.1 Search Profiles

每个分类使用一个或多个服务端固定 Search Profile：

```text
AI Art Profiles
Video Generation Profiles
AI Coding Profiles
Agent Profiles
Automation Profiles
Skill Discovery Profiles
```

每个 Profile 定义：

- 固定关键词。
- GitHub Topics。
- 最低 Stars。
- 最近活跃时间范围。
- 排除 Archived。
- 排除 Fork。
- 返回数量上限。
- 排序方式。

浏览器不得提交任意 GitHub Search Query。

## 6.2 完整流程

```text
Vercel Cron
→ Internal Cron Authentication
→ Create Ingestion Run
→ Execute GitHub Search Profiles
→ Repository ID Deduplication
→ Normalize Repository Fields
→ Upsert Repository Records
→ Upsert Daily Metrics
→ Deterministic Classification
→ Calculate Daily Growth
→ Rank Inside Each Category
→ Publish Successful Ranking
→ Complete Ingestion Run
```

## 6.3 API 分流

### Owner 浏览器 API

只读：

```text
GET /api/ai-intelligence/radar
GET /api/ai-intelligence/categories/[category]
GET /api/ai-intelligence/repositories/[repositoryId]
GET /api/ai-intelligence/status
```

要求：

- Anonymous：401。
- Authenticated 非 Owner：403。
- Owner：允许读取。
- 每个 Route Handler 服务端调用 `requireOwner()`。

### Internal Cron API

建议独立路径：

```text
GET /api/internal/ai-intelligence/github-refresh
```

使用 GET 是为了兼容当前 Vercel Cron 调用机制，但它属于明确的 internal 例外，不与浏览器读取 API 共用。

要求：

- 验证 `CRON_SECRET`。
- 无效或缺失 Secret：401。
- 使用 timing-safe 比较。
- 不接受 query 参数切换写模式。
- 不接受普通 Supabase Session 替代 Cron Secret。
- 同一调度时间槽必须幂等。
- Service Role 只能在 internal repository/service 层使用。

## 6.4 GitHub API 限额

必须：

- 使用 server-only GitHub Token。
- 读取 `x-ratelimit-*` Headers。
- 单独监控 Search Rate Limit。
- 对 Search Profile 使用受限并发。
- 遇到 403/429 停止任务。
- 遵守 `retry-after` 和 reset 时间。
- 失败时保留 last-known-good Ranking。
- 在实施前确认当前 GitHub API Version。

---

# 7. v1.0 排名算法

v1.0 只使用确定性、可解释算法，不使用 AI 推荐。

建议评分组成：

| 信号 | 权重 |
|---|---:|
| Stars 对数归一化 | 35% |
| Star 日增长 | 30% |
| 最近代码活动 | 20% |
| Forks 对数归一化 | 10% |
| 分类匹配置信度 | 5% |

规则：

- 在每个分类内部独立归一化。
- 不直接跨分类比较绝对规模。
- 无历史指标的首次发现项目，Star Growth 记为未知，不虚构为零增长。
- Archived/Fork 项目默认排除。
- 排名必须采用稳定排序。
- 同分时依次比较增长、Stars、Repository ID。
- 保存 `algorithm_version` 和全部评分分项。

首页可以从各分类排名中组合：

- Overall Hot。
- New & Rising。
- Recently Active。

这些是确定性视图，不是个人化推荐。

---

# 8. 开发 Milestone

## Milestone 2.1.0 — Security Prerequisite

范围：

- Protected Route Group。
- Server Layout Owner 验证。
- Owner-only API。
- Cron 与浏览器 API 分流。
- Service Role 隔离。

验收：

- 匿名无法访问 Radar。
- 非 Owner 无法访问页面和 API。
- 浏览器无法触发刷新写入。
- 无效 Cron Secret 无法执行任务。

## Milestone 2.1.1 — GitHub Data Foundation

范围：

- 新数据模型。
- Migration。
- Database Types。
- Repository 与 Metrics Repository Layer。
- 旧快照兼容策略。

验收：

- 同一 Repository 不重复。
- 同日 Metrics 不重复。
- Owner RLS 生效。
- 旧数据未删除。
- Migration 可重复验证并可回滚。

## Milestone 2.1.2 — GitHub Ingestion

范围：

- 六类 Search Profiles。
- 受限并发。
- Repository 规范化。
- 每日指标。
- Ingestion Run。
- Rate Limit 记录。

验收：

- 六类 Profile 均可独立运行。
- Repository ID 正确去重。
- 重复运行幂等。
- 403/429 正确停止。
- 失败不清空上一份成功数据。
- Token 不进入日志或响应。

## Milestone 2.1.3 — Classification and Ranking

范围：

- 确定性多分类。
- Primary/Secondary Category。
- Star/Fork 增长。
- 分类排名。
- 算法版本和评分分解。

验收：

- 每个项目最多一个 Primary Category。
- 同一项目可以属于多个分类。
- 每个分类拥有独立 Rank。
- 相同输入得到相同排名。
- 页面能够解释评分原因。
- 不调用任何 LLM 或外部推荐服务。

## Milestone 2.1.4 — Radar UI

范围：

- Radar 首页。
- 分类页。
- Repository 详情页。
- 加载、空状态、错误和过期状态。

验收：

- 六个分类均可访问。
- 排序和筛选结果正确。
- GitHub 地址、Stars、Forks、更新时间、介绍和标签完整显示。
- 移动端和桌面端可用。
- 上游失败时页面继续显示最后成功数据并提示过期。

## Milestone 2.1.5 — Production Validation

范围：

- 安全测试。
- Cron 验证。
- GitHub API 限额验证。
- Preview/Production 环境验证。
- 文档同步。

验收：

- Lint、TypeScript、Build 通过。
- 匿名、非 Owner、Owner、Cron 测试通过。
- Preview 不执行不必要的生产 Cron。
- Production 定时刷新成功。
- 数据无重复和异常清空。
- Git 工作区、Commit、Tag 和回滚点明确。

---

# 9. v1.0 总体验收标准

## 功能

- 六个分类全部存在。
- 每个项目展示 GitHub 地址、Stars、Forks、活动时间、Description 和标签。
- 每个分类拥有独立排行榜。
- Repository 详情可以查看指标历史。
- Radar 显示最后成功更新时间和数据健康状态。

## 数据正确性

- GitHub Repository ID 是主要外部身份。
- 同一 Repository 不产生重复实体。
- 同日指标不重复。
- 时间字段语义明确。
- 分类和排名可以重复计算。
- 无历史指标时不虚构增长数据。
- 旧 `ai_discovery_snapshots` 数据不丢失。

## 安全

- 所有页面和浏览器 API 均为 Owner-only。
- Anonymous 返回 401 或重定向登录。
- 非 Owner 返回 403 或等价拒绝。
- 无效 Cron Secret 返回 401。
- 普通浏览器不能触发写入。
- GitHub Token、Service Role 和 Cron Secret 不进入客户端。

## 可靠性

- GitHub 暂时不可用时保留最后成功数据。
- Rate Limit 触发后停止并正确退避。
- Cron 重复执行不会生成重复记录。
- 部分失败有明确运行状态。
- 错误响应不泄露内部实现。

## 范围控制

- 不出现 Hugging Face、RSS、新闻或社区 Adapter。
- 不出现本地 Skill 管理代码。
- 不出现自动安装能力。
- 不出现 LLM 分类或个性化推荐。
- 不新增独立 Skill Center。
- 不扩展到 Automation、Creative、Finance v2 或 Hospital v2。

---

## 最终架构确认

AI Intelligence Center v1.0 的最终定位为：

> 一个受 Owner 保护、仅使用 GitHub API、通过确定性分类和排名构建的 GitHub AI Ecosystem Radar。

该规格范围明确、数据模型可控，并能从现有 AI Discovery Center 平滑演进。

**当前只完成 Architecture Specification，不开始编码、Migration 或 Git 操作。**
