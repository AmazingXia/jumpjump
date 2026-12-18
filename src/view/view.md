# 画面

用浏览器把当前对局画出来。规则仍走引擎，gork 只提供蓄力时长。

```mermaid
flowchart TD
  page[index.html] --> loop[main.js 动画循环]
  loop --> decide[gork.decide]
  decide --> fly[flightSample 画出抛物线]
  fly --> jump[Match.jump 结算]
  jump --> render[render.js 画台子和瓶子]
```

画面按原作来：正交镜头从 `(-17, 30, 26)` 看向 `(13, 0, -4)` 之后只平移；背景是地面那 7 组渐变，每 15 次成功换一色；方块绿白相间，瓶子是黑头白身；分数用 `#252525`、不透明度 0.8，挂在镜头坐标 `(-13, 21)`。

`server.js` 把工程根目录挂到 http://127.0.0.1:4173/ 。
