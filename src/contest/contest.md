# 竞赛运行器

按种子循环调用策略，汇总总分。

```mermaid
flowchart TD
  scan[扫描目录 index.js] --> seed[每个种子 new Match]
  seed --> reset[可选 reset]
  reset --> loop[未死亡且未到跳数上限]
  loop --> decide[decide]
  decide --> jump[match.jump]
  jump --> loop
  loop --> sum[各种子分数相加]
  sum --> rank[总分高者在前，同分比完美次数]
```

默认种子 `7, 42, 100, 256, 2026`，每局 80 跳。目录顺序是 `gork`、`gpt`、`claude`，缺文件就跳过。

每局一行写到 `src/logs/contest.log`，同时打印排名表。
