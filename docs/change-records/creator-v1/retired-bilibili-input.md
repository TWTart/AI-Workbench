# Historical / Superseded — retired Bilibili input documentation

Retained verbatim as historical evidence on 2026-09-11; relative links relocated. Not an active input specification or instruction to collect. Replaced by [current Creator contract](../../creator-center/README.md).


## Historical README.md

# Creator Center v1 — 人工 Observation MVP

更新：2026-09-09。状态：本地实现与验证，等待人工真实数据验收；未上线、未冻结。实现记录见 [交付变更记录](implementation.md)。

后续授权状态：用户已通过本地实现验收，暂不扩功能。当前 [真实数据准备](../../creator-center/ACCEPTANCE_PREPARATION.md) 的 Preview 目标已识别，迁移因项目暂停及浏览器控制超时而阻塞；已备好 [第一批采样说明](../../creator-center/FIRST_BATCH.md) 与空白 JSON 模板。未执行依赖升级或生产操作。

## 当前授权与验收边界

用户在 Weibo 授权与 Bilibili 自动采集条款审查后，明确选择 **User-provided / Human-triggered Observation**。保留 B站作为真实样本来源，仅实现人工录入及结构化 JSON 文件／文本导入。未实现网页自动采集、浏览器登录、内部 API、Cookie 服务、付费服务、Local Worker 或自动调度。不会执行导入的 HTML 或脚本。

原先的自动 Collector 方案为 Historical / Superseded。源调研和治理修复历史保留在 [preflight](preflight.md)。这项授权只改变数据输入方式，不开放 Analytics、Competitors、Review、Publishing、MultiPost 或自动发布。

产品回答的是**固定 B站搜索样本内，哪些已识别角色正在升温**。不能宣称全站／全网排名。原始网页验证只证明公开搜索可见；尚没有用户提供的可比历史批次，因此不能声称已经验证真实角色趋势或真实 Top10。页面当前正确显示存储未配置／暂无数据，不回填测试 Fixture。

## 使用方法与采样协议

1. 人工打开 B站搜索，固定关键词、排序、发布窗口和采样条数。发现流使用 IP／二次元宽泛词，角色追踪流独立设置，不混成同一排名池。
2. 每批记录一个已经结束的 24 小时发布窗口，时间带时区。例如北京时间某天 `00:00:00+08:00` 到次日 `00:00:00+08:00`。持续采用相同边界，尽量在每天相同时间采样，保持内容年龄一致。
3. 按页面顺序记录前 N 条视频，不只挑高播放内容；排除非视频卡片。没有足够结果可以少于 N 条，说明原因。`complete` 只表示约定人工采样完成，绝不表示平台内容完整；未采完选 `partial`，完全失败选 `failed`。
4. 填写 BV 链接／编号、完整标题、UP 主 ID／名称、确定的发布时间及原始日期标签、播放量与弹幕数。不知道的指标留空；`1.2万` 保留原文并标记 rounded。不得把“昨天／11分钟前”臆造为精确时间；不确定的发布时间为 null，内容保留但不计入窗口指标。
5. 可附人工核对的角色、所属 IP、别名及依据。普通标题中的新名字不会自动当成正式角色。
6. 点击“检查本批并预览”，核对后保存。相同采样编号与内容重复提交不会增加记录；同编号不同内容会拒绝，成功的同规则／同日期样本不可用新编号覆盖。

优先使用页面人工表单。JSON 入口提供空白模板，文件上限 256 KB；浏览器文件选择遵守 Downloads 规则。空白模板没有真实视频或虚构角色，不是可直接当成真实采样提交的演示数据。每批最多 200 视频、100 项人工角色确认、30 个 IP。输入完整契约以 `src/features/creator-center/input.ts` 的 Zod schema 为准，避免维护第二份漂移 schema。

JSON 顶层必需字段：`schemaVersion: creator-observation-v1`、`inputSource: human-bilibili`、`provenance: user-provided`、`runKey`、`observedAt`、`profile`、`coverage`、`ips`、`characters`、`posts`。未知字段（包括 Cookie／Token）拒绝；用户仍应避免在自由文本中粘贴任何秘密。`views`／`danmaku` 格式为 `{value, raw, precision}`，unknown 必须对应 null，实际测得的 0 对应 exact。

**时间预热**：24h 增长需要连续 2 个日样本；3d 需要 6 日；7d 需要 14 日。缺日、partial、failed、规则变化或样本太少都会抑制增长及推荐分数。不能用一次搜索验证 7 日增长。只有日期原文而无法可靠确定窗口归属时，本版会保守排除，可能需要更准确的人工资料才能形成可用趋势。

## 最小架构

```text
人工录入 / JSON
  → 严格输入校验 → Bilibili input mapping
  → 通用 Observation（contentId / sourceUrl / author / timestamps / metrics）
  → Character / IP / Alias + Candidate 规则
  → Trend Engine（24h / 3d / 7d）
  → 不可变 Observation + Snapshot 原子保存
  → Owner-only read → 四榜 / 历史 / Planning / Creative Brief
```

- `input.ts`：导入契约、校验、去重、平台输入映射。新增获准来源时增加边界校验和映射，输出同一 Observation；数值引擎不请求外部网络。
- `entities.ts`：IP 内角色身份、别名匹配与保守候选发现。
- `trend.ts`：纯规则计算、四榜、证据和 Brief；无 UI／LLM／数据库调用。
- `service.ts`：规范化摘要、幂等、不可变采样槽与有界并发重试；Repository 接口支持隔离测试。
- `repository.ts`：复用 server-only Supabase admin client，Owner 范围读取及专属原子 RPC。
- `/api/creator-center`：GET 读最新可用 Snapshot／指定历史；POST 保存经过校验的人工批次。复用原 Owner API 鉴权，写入还要求 same-origin JSON，限制实际流式请求体长度。
- `/creator-center`：现有 protected layout、Navigation、设计 token 下的独立页面。

没有建立通用企业级 Pipeline，也没有复制 AI Intelligence Ranking／Pipeline。新输入的 source ID 参与可比规则键，不同平台／搜索策略不混算；未来跨平台汇总需要单独设计，当前没有假跨平台 Confidence。

## Character / IP / Candidate

实体身份为规范化 `IP::Character`，保留原名、所属 IP、Aliases、确认依据和来源。NFKC、大小写及常见 hashtag／空白变体归一；英文别名检查词边界。同名不同 IP 分开，没有足够 IP 语境的冲突别名不匹配，同一 IP 的冲突别名也保留歧义。既有角色别名不能被新批次静默替换。

发现流不要求预置角色名单。只从明确的 `角色「名字」`、`共鸣者「名字」`、`干员「名字」` 等带引号称谓与唯一明确 IP 语境生成 Candidate。保存 firstSeen、视频／作者／采样日数量、规则 Confidence 及证据。至少 5 个独立视频、3 位已知作者、3 个采样日才规则升级；人工核验也可确认角色。相同 BV、相同规范化标题及重复导入不能反复增加证据。

该策略优先精度、牺牲召回：未带明确称谓的新角色、图片中的名字、单字昵称、IP 跨语言别名和复杂 CP 语义可能漏识别。标题规则不能证明官方身份；规则升级不是权威数据库认证。未引入 LLM、抓取角色百科或未经完整数据许可审查的角色库。未来需要角色编辑／纠错流程，当前用不可变历史避免静默重分类。

## Trend Algorithm v1

版本为 `trend-v1`、实体规则 `character-rules-v1`。参数位于纯领域模块 ALGORITHM 并保存到 Snapshot；算法发布后改变语义应升版本，读取历史不现场重算。稳定字符串顺序与规范化输入摘要保证相同输入可复现。

同规则键包括来源、关键词、排序、采样规模、用途、IP 语境。每窗口按 BV 对应的通用 contentId 去重，相同规范化标题再次保守去重。每作者最多计 3 个有效内容贡献，未知作者不算独立作者；播放量采用中位数，最高参与热度值截到 100,000。全部值都是样本统计。

记 E 为作者限额后的内容量，A 为作者数，V 为已知播放量中位数：

- Heat = clamp(35×ln(1+E)/ln31 + 35×ln(1+A)/ln21 + 30×ln(1+min(V,100000))/ln100001)。V 未知时不填 0，只对可用内容／作者分量重新归一，并显示说明；没有已知作者时热度也为 null。
- Velocity = (当前 E − 前窗 E) / 前窗 E ×100%。两窗均至少 5 内容、3 作者且连续完整才发布。Author Growth 同样以相邻窗口独立作者数计算。
- Confidence = 100×0.7×(0.25×样本规模 + 0.25×作者广度 + 0.25×数据完整度 + 0.25×历史连续性)×(1−0.5×集中度)。规模按 20 内容、广度按 10 作者封顶；完整度考虑作者、播放量和角色内容缺失发布时间。集中度为最大单作者占比与单视频播放量占比的较大值。单平台人工搜索上限 70，分数不是统计置信区间或准确率。
- Potential = clamp(0.2×正 Velocity + 0.2×正 Author Growth) ×(1−Heat/150)×Confidence/100。没有合格基线则 null。
- Broad adoption 要求 Velocity>20%、Author Growth>20%、集中度<0.65。
- Draw = clamp((0.35×Heat + 0.35×min(100,正 Velocity) + 0.3×Potential)×Confidence/100×广度系数 − 拥挤惩罚)。广度系数为 1 或 0.7；Heat≥65、Velocity<10%、A≥15 的拥挤代理扣 10。没有合格增长则 null，不用 LLM 打分。

输出保留一位小数，四榜分别排序、稳定打破同分、最多 10 项，不凑满榜。Heat 可在预热时展示，但小样本 Confidence 很低；Velocity/Potential/Draw 不足证据不入榜。生命周期使用 Warming up、Insufficient evidence、Cooling、Saturated、Rising、Hot、Emerging 的透明规则。Emerging 是规则余项，不能解读为预测即将爆发。

算法不保证商业机会或真正全站增长。固定截断样本中所有角色都增加时可能看不到总盘增长；最热／最多播放排序存在选择偏差；不同采样延迟影响播放量，人工应保持固定时间。相同标题去重可能误伤不同作品。参数尚未经过长期真实数据校准。

## Snapshot、运行与数据库

新增 additive migration：`supabase/migrations/202609090001_creator_observation_artifacts.sql`。新增一张 `creator_observation_artifacts` 表与 `append_creator_observation` RPC，**没有修改既有业务表**。每个不可变 artifact 原子保存输入、摘要、完整实体目录、候选、各时间窗指标／证据／趋势值、算法配置、Source Run、采样时间和规则键。历史保留原始导入，因此可解释和重放；新版本不覆盖旧结果。补录较早历史也不会改写已经保存的后期 Snapshot；需要后续新采样形成新的分析，这是当前不可变交付的明确限制。

Owner 外键与 Owner 内唯一 ID、revision、runKey；RLS 启用，anon/authenticated 无直接读写／RPC 权限，service_role 表权限仅 SELECT，追加经现有 RPC EXECUTE，不授直接 INSERT/UPDATE/DELETE；202609100001_creator_runtime_least_privilege.sql 收紧创建时继承的默认权限。服务端按 Owner 传参，RPC 使用 Owner advisory transaction lock + expected revision，失败全回滚。相同 runKey 内容冲突返回 409；并发最多重试 3 次。failed 输入保留 Run 但不发布 Snapshot；读取默认保留最后可用结果。partial 结果明确标记且不支持增长。

当前上限每 Owner 1000 批、每 artifact 2 MB，不自动删除历史。此上限是 MVP 容量边界，尚未做大规模载荷压测；接近上限前需要归档／索引查询设计。当前读取并处理历史是有界的全量操作，不能宣称无限扩容。

**运行状态**：两项 Creator migration 已仅应用到独立 Preview 并通过最小权限验证；Preview 测试事务已回滚、残留为 0，未应用到 Production。真实导入前先确认应用指向独立 Preview，再用该环境的 Owner 登录；不要盲目对当前 `.env.local` 指向的环境执行迁移。没有破坏性回滚 SQL：若停止使用，回退应用提交并保留新增表和历史数据。

环境变量没有新增平台凭据。复用现有 `NEXT_PUBLIC_SUPABASE_URL`、既有认证所用 public key 与 **server-only** `SUPABASE_SERVICE_ROLE_KEY`，其值不在此文档或客户端输出。Creator 不需要 Weibo/X/Bilibili Key、OAuth、Cookie、密码或模型 Key。浏览器只通过 Owner API 读写。读取 15 秒、客户端读取 20 秒、保存响应 60 秒超时；保存响应不确定时复用原编号安全重试，不无限重试。

## Planning / Creation Assist

详情显示 Heat、增长、潜力、Confidence、生命周期、有效内容／作者增长、集中度解释与来源视频。Rising 提示未来 24–72h 优先尝试，其他阶段继续观察；时间建议是规则策划，并非收益预测。历史选择器查看当时保存结果。

Brief 从已识别角色标题提取皮肤、剧情／PV、战斗／动作、双人互动关键词，显示计数／明确分母及可追溯证据。主题允许重叠，不伪装成互斥百分比分布。构图、场景、标题、文案和平台角度标明“创作建议”；未检查视频画面或官方公告，不能声称已确认热点原因。没有充分标题证据时直说未知，再提供基础构图练习方向。未实现生图、LLM 服务、发布或账号运营。

## Search-First / Reuse 最终决定

渠道：当前源码与依赖、已安装 Skills、可见 Edge 中的 GitHub 项目／能力搜索、npm 包页、平台官方文档。使用已安装 grill-me 与 search-first；后者的 researcher-agent 执行了本地独立审计。完整本地能力矩阵见 preflight，不重复复制。

**Compose**：复用 Workbench Owner Auth、Supabase clients、Navigation/Layout/设计 tokens、Vitest；增加 [Zod](https://github.com/colinhacks/zod) `4.5.4` 严格输入校验（MIT，TypeScript，npm 显示零 runtime dependencies，查看时版本发布 10 天前；GitHub 约 43.9k stars、2.2k forks；下午复核为 33 issues、21 PR、625 contributors、3,197 commits，最新可见 commit `36f1796` 为当天约 2 小时前；210 releases，最新 v4.5.4）。这是唯一新增直接依赖，精确版本及锁文件已保存。[安全页](https://github.com/colinhacks/zod/security) 提供漏洞报告策略，查看时没有已发布 advisory；这不等于不存在未知漏洞。没有把高 Star 当成安全证明。

| 候选 | 决定与依据 |
| --- | --- |
| [Ajv](https://github.com/ajv-validator/ajv) | MIT，成熟 JSON Schema validator；查看时 290 issues。未采用：本项目需要 TS 推断和表单同构校验，Zod 更小的概念负担；无需第二套 schema 编译体系。 |
| [Papa Parse](https://github.com/mholt/PapaParse) | MIT，成熟 CSV；184 issues、545 commits。延后：本次人工表单＋JSON 足够，CSV 的多实体／精度／窗口映射增加维护成本。未来 CSV 可在输入边界使用，不能自己写 CSV parser。 |
| [Fuse.js](https://github.com/krisk/Fuse) | Apache-2.0，模糊字符串搜索；未采用实体合并：相似字符串不能证明同 IP／同角色身份。 |
| [ruptures](https://github.com/deepcharles/ruptures) | BSD-2-Clause，Python offline change-point library；约 2.1k stars、192 forks、23 issues。只借鉴：v1 样本不足且规则足够，不引入 Python 分析运行时。 |
| [MediaCrawler](https://github.com/NanmiCoder/MediaCrawler) | 拒绝：自动采集已被用户排除，README 使用限制及平台自动采集条款风险；维护指标见历史 preflight。 |
| [Easel](https://github.com/ZJU-REAL/Easel) | Apache-2.0；仅参考产品分层，详见 preflight。账号／发布／复盘、多运行时和模型 Key 超出本次 Scope，不整体引入。 |
| GitHub anime character database 搜索候选 | 包括 Jikan/MAL 汇总和 anime-character-offline-database。未采用完整角色数据：尚未完成数据本身的来源、覆盖、许可审查；仓库代码许可不等于内容数据许可。不建立未经审核的生产依赖。 |

外部参考候选未做完整供应链／贡献者／Release 逐项尽调，未据此声称通过生产认证；只有选用 Zod 做了当前包、许可、维护与依赖审查。本轮没有再次广泛研究已排除的抖音／小红书／X Collector，不为搜索数量引入不相关依赖。

**Build 的具体范围**：角色/IP身份、保守候选规则、样本可比性、版本化统计、不可变导入 artifact、四榜与 evidence Brief。AI Intelligence 的 GitHub star/fork Ranking、GitHub query Pagination、Manifest、RPC、Pipeline 绑定冻结契约；直接复用会改变数据含义。外部 crawler、模糊搜索或 Python change-point 工具均不提供本项目的人工采样协议与可信度规则，所以新建小型隔离领域逻辑，不复制或泛化稳定模块。共享 Credential Sanitizer／worker pool 的抽象收益有限，本次没有抽取。

## 验证与已知风险

验证结果以实施变更记录为准：输入／实体／算法／幂等测试、Owner API 安全错误测试、隔离 PostgreSQL 事务权限测试、全量现有模块测试、typecheck、lint、build。可见 Edge 检查现有登录保护、Navigation、设计系统及真实存储未配置／空态；没有通过浏览器向现有数据库写测试数据。

PostgreSQL 验证需本机 PostgreSQL 工具链：`CREATOR_PG_TEST=1 npx vitest run src/features/creator-center/migration.integration.test.ts`，启动临时 Unix socket 数据库，不使用 `.env.local` 的 Supabase。默认测试跳过该套件，必须另外明确运行。测试数据只存在测试文件和临时数据库。

当前联网 npm audit 报告既有依赖链 7 项（2 moderate、4 high、1 critical），涉及现有 Next／Vitest 等链条；Zod 未被列为新增漏洞。未擅自升级被冻结模块的依赖体系。上线前需独立处理此安全维护问题，不可宣称当前依赖审计全绿。

下一步：确认隔离 Preview 应用配置与 Owner 登录后，经用户确认导入实际采样，先确认识别／证据／Snapshot，再积累可比历史验证增长、推荐和 Brief 的实际价值。只有这些真实数据验收完成后，才讨论 Release / Freeze；本次不部署 Production。


## Historical FIRST_BATCH.md

# 第一批真实 B站 Observation

本地 MVP 已于本轮获用户验收。本轮只准备真实数据，不扩功能、不补历史。独立 Preview 数据库与最小权限验收已通过；新 Preview 应用已验证 Owner 登录和空历史读取；数据库 RPC 测试已通过，网站首次真实 POST 写入留到第一批验收。等待用户提供真实样本，本阶段未导入。

## 采多少、怎么采

第一批采用一个宽泛 IP 关键词，例如“鸣潮”，固定“最新发布”，固定一个已经结束的 24 小时发布窗口，按结果顺序取前 **30 条视频**。结果不足 30 条就如实记录实际数量及原因，不用其他日期凑数。不要挑选特定角色、只收高播放视频或混入首页推荐。发现流必须保留没认出角色的内容。

记录该窗口开始、结束、实际采样时间和时区。三个时间不要混淆；实际采样必须发生在窗口结束之后。建议采用北京时间每日 00:00 至次日 00:00 的相邻窗口，并持续在每天固定时间采样。页面筛选如果不能精确达到这个窗口，说明限制，不把不匹配的结果声称为完整样本。

不要求第一批一定出现 Candidate 或填满 Top10。若自然样本没有符合规则的新名字，“未发现候选”也是正确结果。首次候选不会自动升级，不能造 3 个历史采样日。为验证正式角色 Heat，可另附 **1–3 个你已核实的角色／IP／别名及依据**，但不能因此筛掉其他视频。

## 每条记录什么

| 字段 | 怎么填 |
| --- | --- |
| BV 编号或链接 | 真实视频标识；JSON 的 bvid 只放 BV 编号。 |
| title | 搜索结果完整标题，保留名字、括号和 hashtag。 |
| authorId / authorName | UP 主空间链接中的数字 ID 与名称；未知为 null，不能用名称假充稳定 ID。 |
| publishedAt | 确定且处在该发布窗口内的时间，带时区；不知道就是 null。 |
| publishedLabel | 页面原始日期文字，如“昨天”或“09-09”，原样保留。 |
| position | 在本次所取视频结果中的顺序，从 1 开始。 |
| views / danmaku | 页面确实可辨认的指标；精确数值用 exact，万／亿缩写用 rounded，未知 value=null、precision=unknown。保留 raw 原文。 |

**时间限制**：当前已验收导入器只按确定发布时间归入窗口。不能把只有日期／“几小时前”的标签随意补成 00:00 或精确秒数。缺少确定时间的记录仍保留，但不产生窗口 Heat。若第一批全是模糊日期，只能先验证输入、实体与候选，不能宣称已验证 Heat；请如实提供，我们再报告数据是否足够，不擅自改算法或深抓详情页。

不提供密码、Cookie、Token、个人推荐流或个人账号数据。

## 什么格式

最简单的是通过 Creator 页面人工录入；也可以先把上述字段整理成文本给本任务，由我们按已存在契约整理，保留未知值。正式文件导入使用 [空白 JSON 模板](../../creator-center/first-observation.template.json)，不是 CSV 或 HTML。

模板中的 runKey、observedAt、coverage.start/end 故意留空，必须填写后才能通过校验，防止空模板被当成“真实零结果”。posts/characters 是空数组，没有虚构视频或角色。完成固定采样后才将 status 从 partial 改为 complete；complete 表示完成约定采样，不是全站覆盖。

向 posts 添加真实对象，结构如下（尖括号是待填写项，不能直接导入）：

```json
{
  "bvid": "<真实BV编号>",
  "title": "<完整真实标题>",
  "authorId": null,
  "authorName": null,
  "publishedAt": null,
  "publishedLabel": null,
  "position": 1,
  "views": {"value": null, "raw": null, "precision": "unknown"},
  "danmaku": {"value": null, "raw": null, "precision": "unknown"}
}
```

人工核实的角色对象格式为 `{"name":"真实角色名","ip":"真实IP","aliases":["核实的别名"],"evidence":"核实依据或链接"}`。没有依据不要填写。先预览确认再保存，保留原始编号以便失败后幂等重试。浏览器上传文件须先复制到 Downloads，再选择该副本；本次未执行文件上传。

## 第一批如何验收

验证角色／IP、Alias、候选状态、Snapshot、可用样本 Heat 和排序、证据链接、Planning 与 Creative Brief。榜单不足 10 项保持实际数量。Creative Brief 的标题主题是观察，构图是建议，不能当作已确认的官方热点原因。

Velocity、Potential 和依赖增长的 Draw Ranking 显示“历史样本不足”。Planning 仍能解释当前证据和观察建议，Brief 可生成有依据的创作方向，但第一批不能保证给出“趋势最值得画”数值。绝不伪造 3d／7d 历史。


## Historical first-observation.template.json

```json
{
  "schemaVersion": "creator-observation-v1",
  "inputSource": "human-bilibili",
  "provenance": "user-provided",
  "runKey": "",
  "observedAt": "",
  "profile": {
    "keyword": "鸣潮",
    "sort": "latest",
    "limit": 30,
    "purpose": "discovery"
  },
  "coverage": {
    "start": "",
    "end": "",
    "status": "partial",
    "note": "填写真实采样说明；本文件是空白模板，不是已完成采样"
  },
  "ips": [
    "鸣潮"
  ],
  "characters": [],
  "posts": []
}

```