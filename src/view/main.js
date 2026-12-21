import { REST_Y } from '../config/game.js'
import { Match } from '../engine/match.js'
import { flightSample } from '../engine/physics.js'
import { decide, name } from '../../gork/index.js'
import { createAudio } from './audio.js'
import { recordSession } from './record.js'
import { createRenderer } from './render.js'

const canvas = document.querySelector('#board')
const scoreNode = document.querySelector('#score')
const metaNode = document.querySelector('#meta')
const hintNode = document.querySelector('#hint')
const modeNode = document.querySelector('#mode')
const speedNode = document.querySelector('#speed')
const startNode = document.querySelector('#start')
const maskNode = document.querySelector('#mask')
const maskScoreNode = document.querySelector('#mask-score')
const maskBestNode = document.querySelector('#mask-best')
const renderer = createRenderer(canvas, { scoreEl: scoreNode })
const audio = createAudio()
const query = new URLSearchParams(location.search)
const recordSeconds = Number(query.get('record') || 0)
const recordDpr = Number(query.get('dpr') || 3)

const BEST_KEY = 'tiaoyitiao.bestScore'

const view = {
  seed: 7,
  auto: true,
  speed: 1,
  started: false,
  phase: 'idle',
  match: new Match(7),
  blocks: [],
  bottle: { x: 0, y: REST_Y, z: 0, squash: 1 },
  popup: null,
  charge: 0,
  chargeTarget: 0,
  flyT: 0,
  from: null,
  to: null,
  duration: 0,
  settle: 0,
  recording: false
}

bind()
restart(7, { keepStart: true })
requestAnimationFrame(frame)

/**
 * @param {number} seed
 * @param {{ keepStart?: boolean }} [opts]
 */
function restart(seed, opts = {}) {
  audio.stopCharge()
  view.seed = seed
  view.match = new Match(seed)
  view.blocks = []
  view.phase = 'idle'
  view.popup = null
  view.charge = 0
  maskNode.hidden = true
  if (!opts.keepStart) {
    view.started = true
    startNode.hidden = true
    audio.restart()
  } else {
    view.started = false
    startNode.hidden = false
    scoreNode.hidden = true
    audio.reset()
  }
  syncBlocks(view.match.observe())
  placeBottle(view.match.observe())
}

function bind() {
  document.addEventListener('contextmenu', (event) => {
    event.preventDefault()
  })
  document.querySelector('#play').addEventListener('click', async () => {
    view.started = true
    startNode.hidden = true
    scoreNode.hidden = false
    hintNode.hidden = true
    // 先同步起录（保留用户手势），再解锁音效
    if (recordSeconds > 0 && !view.recording) beginRecord(recordSeconds)
    await audio.restart()
  })
  document.querySelector('#home').addEventListener('click', () => {
    restart(view.seed, { keepStart: true })
  })
  document.querySelector('#again').addEventListener('click', () => restart(view.seed + 1))
  document.querySelector('#restart').addEventListener('click', () => restart(view.seed + 1))
  for (const id of ['relay', 'rank', 'msg', 'skin']) {
    document.querySelector(`#${id}`)?.addEventListener('click', (event) => {
      event.preventDefault()
    })
  }
  modeNode.addEventListener('click', () => {
    view.auto = !view.auto
    modeNode.textContent = view.auto ? `${name} 自动` : '手动按住'
    if (view.phase === 'charge' && view.auto) {
      audio.stopCharge()
      view.phase = 'idle'
    }
  })
  speedNode.addEventListener('click', () => {
    view.speed = view.speed === 1 ? 2 : 1
    speedNode.textContent = `${view.speed}x`
  })
  canvas.addEventListener('pointerdown', (event) => {
    if (!view.started || view.auto || view.phase !== 'idle' || view.match.dead) return
    canvas.setPointerCapture(event.pointerId)
    view.charge = 0
    view.phase = 'charge'
    audio.startCharge()
  })
  canvas.addEventListener('pointerup', () => {
    if (!view.started || view.auto || view.phase !== 'charge') return
    launch(Math.max(0.05, view.charge))
  })
}

/**
 * @param {number} now
 */
function frame(now) {
  if (!frame.last) frame.last = now
  const dt = Math.min(0.05, (now - frame.last) / 1000) * view.speed
  frame.last = now
  tick(dt)
  renderer.draw(view)
  paintHud()
  requestAnimationFrame(frame)
}

/**
 * @param {number} dt
 */
function tick(dt) {
  if (view.popup) {
    view.popup.life -= dt
    view.popup.y += dt * 1.4
    if (view.popup.life <= 0) view.popup = null
  }
  if (!view.started || view.match.dead) return
  if (view.phase === 'idle' && view.auto) {
    const state = view.match.observe()
    view.chargeTarget = decide(state).duration
    view.charge = 0
    view.phase = 'charge'
    audio.startCharge()
  }
  if (view.phase === 'charge') {
    view.charge += dt
    const state = view.match.observe()
    const progress = Math.min(1, view.charge / 1.4)
    view.bottle.squash = 1 - progress * 0.42
    view.bottle.x = state.bottle.x
    view.bottle.z = state.bottle.z
    view.bottle.y = REST_Y - progress * 0.55
    if (view.auto && view.charge >= view.chargeTarget) launch(view.chargeTarget)
  }
  if (view.phase === 'fly') {
    view.flyT += dt
    const sample = flightSample(view.duration, view.from, view.to, view.flyT)
    view.bottle.x = sample.x
    view.bottle.y = sample.y
    view.bottle.z = sample.z
    view.bottle.squash = 1
    if (view.flyT >= sample.total) land()
  }
  if (view.phase === 'settle') {
    view.settle += dt
    if (view.settle >= 0.28) view.phase = 'idle'
  }
}

/**
 * @param {number} duration
 */
function launch(duration) {
  audio.stopCharge()
  const state = view.match.observe()
  view.duration = duration
  view.from = { x: state.bottle.x, z: state.bottle.z }
  view.to = { x: state.next.x, z: state.next.z }
  view.flyT = 0
  view.phase = 'fly'
  view.bottle.squash = 1
}

function land() {
  const result = view.match.jump(view.duration)
  const state = view.match.observe()
  syncBlocks(state)
  view.bottle.x = state.bottle.x
  view.bottle.z = state.bottle.z
  view.bottle.y = REST_Y
  view.bottle.squash = 1
  audio.onLand(result)
  if (result.gained) {
    view.popup = {
      text: `${result.gained > 0 ? '+' : ''}${result.gained}`,
      x: view.bottle.x,
      y: REST_Y + 2,
      z: view.bottle.z,
      life: 0.8
    }
  }
  if (result.dead) {
    view.phase = 'dead'
    const best = saveBest(result.score)
    maskScoreNode.textContent = String(result.score)
    maskBestNode.textContent = `历史最高分：${best}`
    maskNode.hidden = false
    scoreNode.hidden = true
    if (view.recording) {
      // 录制中死亡则自动再开一局，保证录满时长
      setTimeout(() => restart(view.seed + 1), 600)
    }
    return
  }
  view.settle = 0
  view.phase = 'settle'
}

/**
 * @param {number} seconds
 */
async function beginRecord(seconds) {
  view.recording = true
  document.querySelector('#tools').hidden = true
  hintNode.hidden = true
  const phone = document.querySelector('#phone')
  const prev = {
    width: phone.style.width,
    height: phone.style.height,
    maxWidth: phone.style.maxWidth,
    maxHeight: phone.style.maxHeight
  }
  // 锁死设计稿尺寸，3x → 1242×2208
  phone.style.width = '414px'
  phone.style.height = '736px'
  phone.style.maxWidth = '414px'
  phone.style.maxHeight = '736px'
  const dpr = Number.isFinite(recordDpr) && recordDpr > 0 ? recordDpr : 3
  renderer.setPixelRatio(dpr)
  console.log('record.dpr===>', { dpr, width: canvas.width, height: canvas.height })
  try {
    const info = await recordSession(canvas, audio, { seconds })
    console.log('record.info===>', info)
  } catch (error) {
    console.log('record.error===>', error)
  } finally {
    view.recording = false
    phone.style.width = prev.width
    phone.style.height = prev.height
    phone.style.maxWidth = prev.maxWidth
    phone.style.maxHeight = prev.maxHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    document.querySelector('#tools').hidden = false
  }
}

/**
 * @param {Observation} state
 */
function syncBlocks(state) {
  const previous = view.blocks.find((block) => block.role === 'current')
  const past = view.blocks.filter((block) => block.role === 'past')
  const moved = previous && (previous.order !== state.current.order || previous.x !== state.current.x || previous.z !== state.current.z)
  if (moved) past.push({ ...previous, role: 'past' })
  view.blocks = past.slice(-5).concat([
    { ...state.current, role: 'current' },
    { ...state.next, role: 'next' }
  ])
}

/**
 * @param {Observation} state
 */
function placeBottle(state) {
  view.bottle.x = state.bottle.x
  view.bottle.y = REST_Y
  view.bottle.z = state.bottle.z
  view.bottle.squash = 1
}

function paintHud() {
  const state = view.match.observe()
  metaNode.textContent = `连击 ${state.combo} · 种子 ${view.seed} · 第 ${state.jump + 1} 跳`
  if (view.recording) {
    hintNode.hidden = true
    return
  }
  // 官方无底部 hint；调试文案默认隐藏，仅手动模式露出
  if (!view.started || view.match.dead || view.auto) {
    hintNode.hidden = true
    return
  }
  hintNode.hidden = false
  if (view.phase === 'idle') hintNode.textContent = '按住画面蓄力，松开起跳'
  else if (view.phase === 'charge') hintNode.textContent = `蓄力 ${view.charge.toFixed(2)}s`
  else hintNode.hidden = true
}

/**
 * @param {number} score
 */
function saveBest(score) {
  const prev = Number(localStorage.getItem(BEST_KEY) || 0)
  const best = Math.max(prev, score)
  localStorage.setItem(BEST_KEY, String(best))
  return best
}
