import { REST_Y } from '../config/game.js'

const DESIGN_W = 414
const DESIGN_H = 736
const EYE = { x: -30, y: 30, z: 30 }
const FRAME = { x: 3, y: 0, z: -4 }
const GROUND = [
  [[215, 219, 230], [188, 190, 199]],
  [[252, 235, 227], [227, 190, 195]],
  [[217, 237, 245], [188, 218, 191]],
  [[248, 228, 189], [231, 192, 136]],
  [[214, 230, 249], [153, 183, 208]],
  [[255, 250, 204], [239, 232, 152]],
  [[217, 218, 246], [164, 172, 212]]
]
const THEMES = {
  green: { top: '#3cba72', side: '#2c9f67', band: '#e7e4e2' },
  gray: { top: '#d5d5d5', side: '#b7b7b7', band: '#f3f3f3' },
  black: { top: '#4a4a4a', side: '#2a2a2a', band: '#6a6a6a' }
}

const BASIS = createBasis()

/**
 * @param {HTMLCanvasElement} canvas
 */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d')
  const focus = { x: 13, y: 0, z: -4 }

  /**
   * @param {object} scene
   */
  function draw(scene) {
    const view = fit(canvas, ctx)
    const succeed = scene.match ? scene.match.succeed : 0
    const score = scene.match ? scene.match.score : 0
    ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0)
    paintGround(ctx, { width: view.screenW, height: view.screenH }, succeed)
    ctx.setTransform(view.ratio * view.scale, 0, 0, view.ratio * view.scale, view.ox * view.ratio, view.oy * view.ratio)
    const aim = aimOf(scene)
    focus.x += (aim.x - focus.x) * 0.12
    focus.z += (aim.z - focus.z) * 0.12
    const eye = { x: focus.x + EYE.x, y: focus.y + EYE.y, z: focus.z + EYE.z }
    const project = (x, y, z) => projectPoint(x, y, z, eye, view)
    const blocks = scene.blocks.slice().sort((a, b) => (a.x + a.z) - (b.x + b.z))
    for (const block of blocks) {
      drawShadow(ctx, block, project)
      drawBlock(ctx, block, project)
    }
    drawBottle(ctx, scene.bottle, project)
    if (scene.popup) drawPopup(ctx, scene.popup, project)
    drawScore(ctx, view, score)
  }

  return { draw }
}

/**
 * 镜头朝向在开局 lookAt 之后不再变，只平移。
 */
function createBasis() {
  const len = Math.hypot(EYE.x, EYE.y, EYE.z)
  const zx = EYE.x / len
  const zy = EYE.y / len
  const zz = EYE.z / len
  const xlen = Math.hypot(zz, zx)
  const rx = zz / xlen
  const rz = -zx / xlen
  const yx = zy * rz
  const yy = zz * rx - zx * rz
  const yz = -zy * rx
  return { rx, ry: 0, rz, yx, yy, yz, zx, zy, zz }
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} ctx
 */
function fit(canvas, ctx) {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const ratio = window.devicePixelRatio || 1
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
    canvas.width = Math.floor(width * ratio)
    canvas.height = Math.floor(height * ratio)
  }
  const scale = Math.min(width / DESIGN_W, height / DESIGN_H)
  const ox = (width - DESIGN_W * scale) / 2
  const oy = (height - DESIGN_H * scale) / 2
  const aspect = DESIGN_W / DESIGN_H
  const frustum = (DESIGN_H / DESIGN_W) * (414 / 736) * 60
  return {
    width: DESIGN_W,
    height: DESIGN_H,
    screenW: width,
    screenH: height,
    ratio,
    scale,
    ox,
    oy,
    halfW: frustum * aspect / 2,
    halfH: frustum / 2
  }
}

/**
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {{ x: number, y: number, z: number }} eye
 * @param {{ width: number, height: number, halfW: number, halfH: number }} view
 */
function projectPoint(x, y, z, eye, view) {
  const dx = x - eye.x
  const dy = y - eye.y
  const dz = z - eye.z
  const vx = BASIS.rx * dx + BASIS.ry * dy + BASIS.rz * dz
  const vy = BASIS.yx * dx + BASIS.yy * dy + BASIS.yz * dz
  return {
    x: (vx / view.halfW + 1) / 2 * view.width,
    y: (1 - vy / view.halfH) / 2 * view.height
  }
}

/**
 * @param {object} scene
 */
function aimOf(scene) {
  const current = scene.blocks.find((block) => block.role === 'current')
  const next = scene.blocks.find((block) => block.role === 'next')
  if (!current || !next) return { x: 13, z: -4 }
  return {
    x: (current.x + next.x) / 2 + FRAME.x,
    z: (current.z + next.z) / 2 + FRAME.z
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ width: number, height: number }} view
 * @param {number} succeed
 */
function paintGround(ctx, view, succeed) {
  const colors = GROUND[Math.floor(succeed / 15) % GROUND.length]
  const sky = ctx.createLinearGradient(0, 0, 0, view.height)
  sky.addColorStop(0, rgb(colors[0]))
  sky.addColorStop(1, rgb(colors[1]))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, view.width, view.height)
}

/**
 * @param {number[]} channels
 */
function rgb(channels) {
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`
}

/**
 * @param {object} block
 */
function themeOf(block) {
  const names = ['green', 'gray', 'black']
  return THEMES[names[block.order % 3]]
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} block
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 */
function drawShadow(ctx, block, project) {
  const radius = block.shape === 'circle' ? block.hitRadius : Math.max(block.halfX, block.halfZ)
  const center = project(block.x - 0.74, 0.05, block.z - 2.4)
  const edge = project(block.x - 0.74 + radius, 0.05, block.z - 2.4)
  const rx = Math.max(6, Math.hypot(edge.x - center.x, edge.y - center.y))
  ctx.fillStyle = 'rgba(30, 30, 30, 0.16)'
  ctx.beginPath()
  ctx.ellipse(center.x, center.y, rx * 1.05, rx * 0.42, 0, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} block
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 */
function drawBlock(ctx, block, project) {
  const theme = themeOf(block)
  if (block.shape === 'circle') {
    drawCylinder(ctx, block, project, theme)
    return
  }
  const top = 5.5
  const hx = block.halfX
  const hz = block.halfZ
  side(ctx, [
    project(block.x - hx, top, block.z - hz),
    project(block.x - hx, top, block.z + hz),
    project(block.x - hx, 0, block.z + hz),
    project(block.x - hx, 0, block.z - hz)
  ], theme)
  side(ctx, [
    project(block.x - hx, top, block.z + hz),
    project(block.x + hx, top, block.z + hz),
    project(block.x + hx, 0, block.z + hz),
    project(block.x - hx, 0, block.z + hz)
  ], theme)
  face(ctx, [
    project(block.x - hx, top, block.z - hz),
    project(block.x + hx, top, block.z - hz),
    project(block.x + hx, top, block.z + hz),
    project(block.x - hx, top, block.z + hz)
  ], theme.top)
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number }[]} points
 * @param {{ side: string, band: string }} theme
 */
function side(ctx, points, theme) {
  face(ctx, points, theme.side)
  const topA = points[0]
  const topB = points[1]
  const botB = points[2]
  const botA = points[3]
  const mix = (top, bottom, t) => ({
    x: top.x * (1 - t) + bottom.x * t,
    y: top.y * (1 - t) + bottom.y * t
  })
  face(ctx, [
    mix(topA, botA, 0.22),
    mix(topB, botB, 0.22),
    mix(topB, botB, 0.78),
    mix(topA, botA, 0.78)
  ], theme.band)
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number }[]} points
 * @param {string} color
 */
function face(ctx, points, color) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} block
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 * @param {{ top: string, side: string }} theme
 */
function drawCylinder(ctx, block, project, theme) {
  const radius = block.hitRadius
  const top = project(block.x, 5.5, block.z)
  const bottom = project(block.x, 0, block.z)
  const edge = project(block.x + radius, 5.5, block.z)
  const depth = project(block.x, 5.5, block.z + radius)
  const rx = Math.max(4, Math.hypot(edge.x - top.x, edge.y - top.y))
  const ry = Math.max(2, Math.hypot(depth.x - top.x, depth.y - top.y))
  ctx.fillStyle = theme.side
  ctx.beginPath()
  ctx.moveTo(top.x - rx, top.y)
  ctx.lineTo(bottom.x - rx, bottom.y)
  ctx.lineTo(bottom.x + rx, bottom.y)
  ctx.lineTo(top.x + rx, top.y)
  ctx.fill()
  ctx.fillStyle = theme.top
  ctx.beginPath()
  ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, z: number, squash: number }} bottle
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 */
function drawBottle(ctx, bottle, project) {
  const squash = bottle.squash || 1
  const foot = REST_Y
  const bodyH = 2.55 * squash
  const neck = foot + bodyH
  const headY = neck + 0.72
  drawDisc(ctx, project, bottle.x, foot + 0.02, bottle.z, 1.15, 'rgba(40, 40, 40, 0.28)')
  drawTaper(ctx, project, bottle.x, bottle.z, foot, neck, 1.2, 0.82, '#f4f1ea')
  drawTaper(ctx, project, bottle.x, bottle.z, foot + bodyH * 0.42, foot + bodyH * 0.62, 0.9, 0.86, '#2c9f67')
  drawDisc(ctx, project, bottle.x, headY, bottle.z, 0.945, '#1c1c1c')
  const head = project(bottle.x, headY, bottle.z)
  const eye = project(bottle.x + 0.28, headY, bottle.z)
  const unit = Math.max(4, Math.hypot(eye.x - head.x, eye.y - head.y))
  ctx.fillStyle = '#f7f7f7'
  ctx.beginPath()
  ctx.arc(head.x - unit * 0.28, head.y - unit * 0.08, unit * 0.16, 0, Math.PI * 2)
  ctx.arc(head.x + unit * 0.22, head.y - unit * 0.08, unit * 0.16, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 * @param {number} x
 * @param {number} z
 * @param {number} y0
 * @param {number} y1
 * @param {number} r0
 * @param {number} r1
 * @param {string} color
 */
function drawTaper(ctx, project, x, z, y0, y1, r0, r1, color) {
  const c0 = project(x, y0, z)
  const c1 = project(x, y1, z)
  const e0 = project(x + r0, y0, z)
  const e1 = project(x + r1, y1, z)
  const rx0 = Math.hypot(e0.x - c0.x, e0.y - c0.y)
  const rx1 = Math.hypot(e1.x - c1.x, e1.y - c1.y)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(c0.x - rx0, c0.y)
  ctx.lineTo(c1.x - rx1, c1.y)
  ctx.lineTo(c1.x + rx1, c1.y)
  ctx.lineTo(c0.x + rx0, c0.y)
  ctx.fill()
  drawDisc(ctx, project, x, y1, z, r1, color)
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} radius
 * @param {string} color
 */
function drawDisc(ctx, project, x, y, z, radius, color) {
  const center = project(x, y, z)
  const edge = project(x + radius, y, z)
  const depth = project(x, y, z + radius)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(center.x, center.y, Math.hypot(edge.x - center.x, edge.y - center.y), Math.hypot(depth.x - center.x, depth.y - center.y), 0, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ text: string, x: number, y: number, z: number, life: number }} popup
 * @param {(x: number, y: number, z: number) => { x: number, y: number }} project
 */
function drawPopup(ctx, popup, project) {
  const point = project(popup.x, popup.y + 6.4, popup.z)
  ctx.globalAlpha = Math.max(0, popup.life)
  ctx.fillStyle = '#252525'
  ctx.font = '700 42px "Avenir Next", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(popup.text, point.x, point.y)
  ctx.globalAlpha = 1
}

/**
 * 分数挂在镜头上，位置用 GAME_SCORE_POS。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ width: number, height: number, halfW: number, halfH: number }} view
 * @param {number} score
 */
function drawScore(ctx, view, score) {
  const x = (-13 / view.halfW + 1) / 2 * view.width
  const y = (1 - 21 / view.halfH) / 2 * view.height
  ctx.globalAlpha = 0.8
  ctx.fillStyle = '#252525'
  ctx.font = '700 54px "Avenir Next", "PingFang SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(String(score), x, y)
  ctx.globalAlpha = 1
}
