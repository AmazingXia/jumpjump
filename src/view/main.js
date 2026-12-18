import { REST_Y } from '../config/game.js'
import { Match } from '../engine/match.js'
import { flightSample } from '../engine/physics.js'
import { decide, name } from '../../gork/index.js'
import { createRenderer } from './render.js'

const canvas = document.querySelector('#board')
const scoreNode = document.querySelector('#score')
const metaNode = document.querySelector('#meta')
const hintNode = document.querySelector('#hint')
const modeNode = document.querySelector('#mode')
const speedNode = document.querySelector('#speed')
const maskNode = document.querySelector('#mask')
const maskScoreNode = document.querySelector('#mask-score')
const renderer = createRenderer(canvas)

const view = {
  seed: 7,
  auto: true,
  speed: 1,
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
  settle: 0
}

bind()
restart(7)
requestAnimationFrame(frame)

/**
 * @param {number} seed
 */
function restart(seed) {
  view.seed = seed
  view.match = new Match(seed)
  view.blocks = []
  view.phase = 'idle'
  view.popup = null
  view.charge = 0
  maskNode.hidden = true
  syncBlocks(view.match.observe())
  placeBottle(view.match.observe())
}

function bind() {
  modeNode.addEventListener('click', () => {
    view.auto = !view.auto
    modeNode.textContent = view.auto ? `${name} 自动` : '手动按住'
    if (view.phase === 'charge' && view.auto) view.phase = 'idle'
  })
  speedNode.addEventListener('click', () => {
    view.speed = view.speed === 1 ? 2 : 1
    speedNode.textContent = `${view.speed}x`
  })
  document.querySelector('#restart').addEventListener('click', () => restart(view.seed + 1))
  document.querySelector('#again').addEventListener('click', () => restart(view.seed + 1))
  canvas.addEventListener('pointerdown', (event) => {
    if (view.auto || view.phase !== 'idle' || view.match.dead) return
    canvas.setPointerCapture(event.pointerId)
    view.charge = 0
    view.phase = 'charge'
  })
  canvas.addEventListener('pointerup', () => {
    if (view.auto || view.phase !== 'charge') return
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
  if (view.match.dead) return
  if (view.phase === 'idle' && view.auto) {
    const state = view.match.observe()
    view.chargeTarget = decide(state).duration
    view.charge = 0
    view.phase = 'charge'
  }
  if (view.phase === 'charge') {
    view.charge += dt
    const state = view.match.observe()
    const progress = Math.min(1, view.charge / 1.4)
    view.bottle.squash = 1 - progress * 0.42
    view.bottle.x = state.bottle.x
    view.bottle.z = state.bottle.z
    view.bottle.y = REST_Y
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
    maskScoreNode.textContent = `${result.score} 分`
    maskNode.hidden = false
    return
  }
  view.settle = 0
  view.phase = 'settle'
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
  scoreNode.textContent = String(state.score)
  metaNode.textContent = `连击 ${state.combo} · 种子 ${view.seed} · 第 ${state.jump + 1} 跳`
  if (view.match.dead) hintNode.textContent = '掉下去了'
  else if (!view.auto && view.phase === 'idle') hintNode.textContent = '按住画面蓄力，松开起跳'
  else if (view.phase === 'charge') hintNode.textContent = view.auto ? `${name} 蓄力 ${view.charge.toFixed(2)}s` : `蓄力 ${view.charge.toFixed(2)}s`
  else if (view.phase === 'fly') hintNode.textContent = '起跳'
  else hintNode.textContent = `${name} 准备下一跳`
}
