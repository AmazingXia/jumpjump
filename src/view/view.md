# 画面

用浏览器把当前对局画出来。规则仍走引擎，gork 只提供蓄力时长。视觉资源来自官方小程序 `res/`，用 Three.js 按原作镜头、灯光、贴图还原。

```mermaid
flowchart TD
  page[index.html] --> loop[main.js 动画循环]
  loop --> decide[gork.decide]
  decide --> fly[flightSample 画出抛物线]
  fly --> jump[Match.jump 结算]
  jump --> render[render.js Three 场景]
  render --> ground[ground3d 渐变地面]
  render --> blocks[block3d 台子+阴影贴图]
  render --> bottle[bottle3d 头身贴图]
  page --> hud[title/play/replay 官方 UI]
```

## 能力

- `assets.js`：加载 `/res/*` 贴图并缓存
- `audio.js`：蓄力 `scale_intro`→`scale_loop`，完美 `combo1-8`+`success`，踩中 `success`，摔倒 `fall`/`fall_2`，开局/重开 `start`；经 AudioContext 混音，可给录屏采音
- `record.js`：`?record=120&dpr=3` 点开始后按 3x（1242×2208）录 canvas+音轨，POST `/__record` 存到 `out/*.webm`
- `ground3d.js`：相机子节点全屏渐变，每 15 次成功换色（原作 7 组）
- `block3d.js`：按 `order` 还原条纹/圆柱/贴图台，以及 `shadow` / `desk_shadow` / `cylinder_shadow`
- `bottle3d.js`：`head.png` / `middle.png` / `bottom.png`，蓄力压扁
- `render.js`：正交相机 `(-17,30,26)` 看向 `(13,0,-4)` 后只平移；环境光 0.8 + 平行光 0.28
- HUD：主区域 `.phone` 固定 414×736 手机比例；开局对齐 `pages2d/start.js`；结算对齐 `pages2d/gg.js`；分数用 `num.ttf`

`server.js` 把工程根目录挂到 http://127.0.0.1:4173/ 。
