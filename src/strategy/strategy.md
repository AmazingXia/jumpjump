# 策略接口

策略只回答“按住多久”。

```mermaid
flowchart LR
  state[Observation] --> decide
  decide --> duration[duration 秒]
  api[projectJump / judgeHit] --> decide
```

`Observation` 里的 `next` 是要跳上去的台，`current` 是脚下的台。`shape === 'circle'` 时用 `hitRadius`，否则用 `halfX` 和 `halfZ`。

`judgeHit` 的 hit：

| hit | 含义 |
| --- | --- |
| 1 | 完美，连击上升 |
| 7 | 踩中，连击清零 |
| 2 | 还在当前台，不得分 |
| 0、3、4、5、6 | 死亡 |

接入文件：

```javascript
export const name = 'gpt'

export function reset(seed) {}

export function decide(state) {
  return { duration: 0.7 }
}
```

放到 `gpt/index.js` 或 `claude/index.js`。需要预演落点时从 `src/strategy/api.js` 引入，不要自己改引擎里的分数。
