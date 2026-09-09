# 第一批真实 B站 Observation

本地 MVP 已于本轮获用户验收。本轮只准备真实数据，不扩功能、不补历史。Preview 目标已识别，但数据库迁移目前受项目暂停及浏览器控制超时阻塞，不能开始向不明环境保存数据。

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

最简单的是通过 Creator 页面人工录入；也可以先把上述字段整理成文本给本任务，由我们按已存在契约整理，保留未知值。正式文件导入使用 [空白 JSON 模板](first-observation.template.json)，不是 CSV 或 HTML。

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
