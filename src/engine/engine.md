# 对局引擎

把一局跳一跳跑完：随机数、落点、抽台、计分。

```mermaid
flowchart TD
  seed[种子] --> rng[线性同余]
  observe[observe] --> decide[外部策略]
  decide --> project[projectJump]
  project --> judge[judgeHit]
  judge -->|1 或 7| gen[洗牌并 rollRadius]
  gen --> place[沿 +x 或 -z 摆下一块]
  place --> score[连击分和台子加分]
  score --> tighten[缩小后续台子]
  judge -->|2| stay[瓶子留在当前台]
  judge -->|其他| dead[死亡]
```

- `random.js`：`(9301 * state + 49297) % 233280`，再变成两位小数。
- `physics.js`：速度、飞行时间、落点、踩台判定、难度收缩。
- `blocks.js`：每种台的形状、加分和冻结缩放。
- `match.js`：`observe()` 给策略看的副本，`jump(duration)` 推进一步。

成功起跳时随机数的顺序是：间距、方向、洗牌、新台半径。开局两块缩放固定为 1，不消耗随机数。
