# 第一批真实 Observation — 等待来源 Adapter

本轮不要求用户整理样本，不采集或导入任何平台数据。来源接入前先完成 Adapter 设计与授权确认。

通用输入模板：[first-observation.template.json](first-observation.template.json)。这是空白结构，不含真实数据，不能原样提交。唯一字段契约和时间限制见 [Creator README](README.md)。

后续真实样本必须记录来源平台、原始内容 ID、实际排序、采样时间、来源字段精度与缺失情况。不能伪造历史或将未知时间范围描述为 24 小时。所有正常追加仍通过 Owner API 和专属 RPC。

此前 B站说明已退出使用；原始记录保留在 [历史文档](../change-records/creator-v1/retired-bilibili-input.md)。
