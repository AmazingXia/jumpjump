# gork

在合法蓄力里搜索最稳的落点。

```mermaid
flowchart TD
  start[0 到 3 秒，步长 1 毫秒] --> sim[projectJump + judgeHit]
  sim --> tier{hit}
  tier -->|1| perfect[完美候选]
  tier -->|7| safe[踩中候选]
  tier -->|2| same[原地候选]
  tier -->|其他| fail[死亡候选]
  perfect --> pick[要 quick 时先选短于 0.8 秒]
  pick --> closest[再选离台心最近]
  safe --> closest
```

第一跳没有上一跳，不追求 quick。连击已经叠上去之后，quick 不再改变倍率，只追求离台心最近的完美点。

这个策略不记忆历史，换种子也不需要 `reset`。
