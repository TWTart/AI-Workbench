# Creator Center — 平台无关 Observation

2026-09-11：B站不再作为 v1 数据源；专属输入实现已移除。小红书方案也已于 2026-09-12 abandoned / discontinued；相关未验收增量已撤销。当前无正式外部平台 Source Adapter，等待用户重新选择数据源。

## 当前状态与边界

现有 Preview 已 READY，Owner 登录、Creator 页面和空历史读取已验证。数据库 RPC 与最小权限已验收；真实外部数据经网站写入尚未完成。这是基础设施验证，不是 Creator 产品完成。

本轮平台无关化只在本地验证，未部署到 Preview 或 Production。原 Preview 仍运行之前已验收的版本。2026-09-11 对独立 Preview `xaqzeytphjbtzbrdvqbr` 只读计数为 0，无历史数据迁移。依据：[Preview 应用记录](../change-records/creator-v1/preview-app-preparation.md)。

## 输入与归一化

唯一输入契约为 `src/features/creator-center/input.ts` 的 Zod schema，版本 `creator-observation-v2`。

- `sourcePlatform`：真实平台标识，独立于采集方式。当前 `inputSource: manual-observation`、`provenance: user-provided`，不谎称已有浏览器 Adapter。
- `posts[].sourceContentId`：平台内不透明内容 ID；`authorId` 为平台内不透明稳定作者 ID，不限数字，未知为 null；不能用显示名称假充稳定 ID。
- `sourceUrl`：可空，只接受无账号密码、查询参数和片段的 HTTPS 链接；不访问链接，不自动删参数猜测新链接。未来来源需要带签名 URL 时应独立评估，不存会话凭据。
- `metrics`：views、likes、favorites、comments、shares，分别保留 value/raw/precision。未知值为 null + unknown；真实 0 为 exact。不能把点赞或收藏当播放量。
- `tags`、完整标题、日期原文、确定的发布时间、位置均随原始 Observation 保存。
- Normalization 用平台与原始 ID 的二元组分别生成内容和作者身份，避免跨平台同 ID 冲突。profileKey 包括平台、输入方式、关键词、实际排序、数量、用途和 IP 语境，不同平台不合并成可比历史。
- 单批 256 KB、最多 200 条、100 项角色确认、30 个 IP。未知结构字段拒绝；只解析 JSON，不执行脚本。

保留人工表单与 JSON 导入，空白模板没有样本，必须补充真实来源等信息才能提交。没有网络 Collector、平台环境变量、Cookie 或密码依赖。

## 时间及算法边界

本次保留既有完整 24 小时发布窗口契约。这是算法的历史可比性要求，不是特定平台功能。`profile.sort` 记录实际排序，不假定平台支持某种排序。

无法确认发布时间的内容保留，但不计入窗口统计。不能将任意最近可见内容伪装成 24h Observation。不完整时间范围的数据接入需要未来独立授权；本轮临时 discovery_sample 已撤销，不扩算法。

算法输出版本 `trend-v2`：输入及证据身份改变、输出新增来源信息，因此新建版本；数值公式和阈值沿用 v1，不重算或改写旧 Snapshot。作者最多计 3 个贡献，播放量中位数及 100000 上限保留；缺播放量时仅按既有规则重归一内容和作者分量。其他互动指标目前只保存，不替代播放量参与评分。

Heat、Velocity、Potential、Confidence、Draw、四榜、生命周期、Planning、证据 Brief 均保留。24h 增长需要前后两个完整日样本；3d 需要 6 日、7d 需要 14 日。历史不足、低样本、失败或 partial 均不生成不受支持的增长指标。榜单仅代表当前规则样本，不能宣称全站排名。

角色继续按 IP + name 归一；同名不同 IP 不合并。Candidate 依赖明确角色称谓与唯一 IP，至少 5 个独立内容、3 位作者、3 个采样日才规则升级。别名、候选去重及证据链未删除。

## 持久化与安全

沿用 `creator_observation_artifacts` JSONB 表和 `append_creator_observation` RPC。表／索引／函数／RLS／原始 migration 均不改动。应用 service_role 只有表 SELECT 与 RPC EXECUTE；追加只经 RPC；禁止直接 INSERT、UPDATE、DELETE。

原始输入、摘要和 Snapshot 原子追加；runKey 幂等、内容冲突拒绝、同规则同日期不可覆盖、CAS 有界重试均保留。Preview 没有旧批次；旧输入 v1 不再接受。若未来读到不支持的历史版本，会明确停止读取和追加，原始记录不删除，不静默改写。

Owner Auth、Supabase clients、API 同源和大小限制、Design System 直接复用。不修改冻结 AI Intelligence、Hospital、Finance、Auth 或 Cron。运行环境仅使用既有 Supabase 配置，不新增平台凭证或依赖。

## 验证和后续

本轮审计和测试见 [清理记录](../change-records/creator-v1/source-neutral-cleanup.md)。旧平台方案仅保留为 [Historical / Superseded](../change-records/creator-v1/retired-bilibili-input.md)，不作为当前使用说明。既有依赖漏洞的升级仍需独立处理，未借清理升级依赖。

下一步仅等待用户重新选择数据源；不继续小红书调查或任何 Adapter 开发。停用与恢复范围见 [清理记录](../change-records/creator-v1/xiaohongshu-discontinued.md)。
