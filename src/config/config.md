# 配置

常数集中在这里，比赛参数也在这里改。

```mermaid
flowchart LR
  game[game.js 物理和计分] --> engine
  contest[contest.js 种子和跳数上限] --> runner
```

`game.js` 放重力、蓄力系数、完美阈值、去掉的台号。`contest.js` 放默认种子、80 跳上限，以及 `gork`、`gpt`、`claude` 三个目录名。`audio.js` 放画面层音效路径（对齐原作 `config.AUDIO`）。
