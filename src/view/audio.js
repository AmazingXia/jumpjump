import { AUDIO } from '../config/audio.js'

/**
 * 浏览器音效，触发时机对齐原作 audioManager + index.js。
 * 经 AudioContext 混音，可一边扬声器播放，一边给 MediaRecorder 采音轨。
 * @returns {ViewAudio}
 */
export function createAudio() {
  /** @type {Map<string, HTMLAudioElement>} */
  const clips = new Map()
  /** @type {Map<string, MediaElementAudioSourceNode>} */
  const sources = new Map()
  /** @type {AudioContext | null} */
  let ctx = null
  /** @type {GainNode | null} */
  let master = null
  /** @type {MediaStreamAudioDestinationNode | null} */
  let capture = null
  let charging = false
  let doubleHit = 0

  for (const name of Object.keys(AUDIO)) load(name)

  function ensureGraph() {
    if (ctx) return
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 1
    capture = ctx.createMediaStreamDestination()
    master.connect(ctx.destination)
    master.connect(capture)
    for (const [name, el] of clips) wire(name, el)
  }

  /**
   * @param {string} name
   * @param {HTMLAudioElement} el
   */
  function wire(name, el) {
    if (!ctx || !master || sources.has(name)) return
    const node = ctx.createMediaElementSource(el)
    node.connect(master)
    sources.set(name, node)
  }

  /**
   * @param {string} name
   * @returns {HTMLAudioElement}
   */
  function load(name) {
    if (clips.has(name)) return clips.get(name)
    const el = new Audio(AUDIO[name])
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    if (name === 'scale_loop') el.loop = true
    clips.set(name, el)
    if (ctx) wire(name, el)
    return el
  }

  /** 用户手势时调用，恢复 AudioContext */
  async function unlock() {
    ensureGraph()
    if (ctx.state === 'suspended') await ctx.resume()
  }

  /**
   * @param {string} name
   */
  function play(name) {
    ensureGraph()
    const el = load(name)
    try {
      el.pause()
      el.currentTime = 0
      const pending = el.play()
      if (pending && typeof pending.catch === 'function') pending.catch(() => {})
    } catch {
      // 未解锁或资源未就绪时静默跳过
    }
  }

  /**
   * @param {string} name
   */
  function stop(name) {
    const el = clips.get(name)
    if (!el) return
    el.pause()
    try {
      el.currentTime = 0
    } catch {
      // ignore
    }
  }

  function startCharge() {
    charging = true
    stop('scale_loop')
    const intro = load('scale_intro')
    intro.onended = () => {
      if (charging) play('scale_loop')
    }
    play('scale_intro')
  }

  function stopCharge() {
    charging = false
    const intro = clips.get('scale_intro')
    if (intro) intro.onended = null
    stop('scale_intro')
    stop('scale_loop')
  }

  /**
   * @param {JumpResult} result
   */
  function onLand(result) {
    stopCharge()
    const hit = result.hit
    if (hit === 1) {
      play(`combo${Math.min(doubleHit + 1, 8)}`)
      doubleHit += 1
      play('success')
      return
    }
    if (hit === 7) {
      doubleHit = 0
      play('success')
      return
    }
    doubleHit = 0
    if (hit === 3 || hit === 4 || hit === 5) play('fall_2')
    else if (hit === 0 || hit === 6) play('fall')
  }

  async function restart() {
    await unlock()
    stopCharge()
    doubleHit = 0
    play('restart')
  }

  function reset() {
    stopCharge()
    doubleHit = 0
  }

  /** @returns {MediaStream | null} */
  function stream() {
    ensureGraph()
    return capture ? capture.stream : null
  }

  return { unlock, startCharge, stopCharge, onLand, restart, reset, stream }
}
