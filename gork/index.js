import { GAME, judgeHit, projectJump } from '../src/strategy/api.js'

export const name = 'gork'

/**
 * 在 0–3 秒里按 1 毫秒搜索落点。
 * 优先完美踩心；连击倍率回到 1 且不是第一跳时，优先短于 0.8 秒的完美，吃 quick。
 * @param {Observation} state
 * @returns {Decision}
 */
export function decide(state) {
  const wantQuick = state.jump > 0 && state.combo === 1
  let best = null
  const steps = GAME.maxDuration * 1000
  for (let step = 0; step <= steps; step += 1) {
    const duration = step / 1000
    const land = projectJump(duration, state.bottle, state.next)
    const judged = judgeHit(state.current, state.next, land)
    const candidate = {
      duration,
      tier: tierOf(judged.hit),
      distSq: judged.distSq,
      quick: duration < GAME.quickSeconds
    }
    if (!best || better(candidate, best, wantQuick)) best = candidate
  }
  return { duration: best.duration }
}

/**
 * @param {number} hit
 */
function tierOf(hit) {
  if (hit === 1) return 0
  if (hit === 7) return 1
  if (hit === 2) return 2
  return 3
}

/**
 * @param {{ tier: number, quick: boolean, distSq: number, duration: number }} next
 * @param {{ tier: number, quick: boolean, distSq: number, duration: number }} prev
 * @param {boolean} wantQuick
 */
function better(next, prev, wantQuick) {
  if (next.tier !== prev.tier) return next.tier < prev.tier
  if (wantQuick && next.tier === 0 && next.quick !== prev.quick) return next.quick
  if (next.distSq !== prev.distSq) return next.distSq < prev.distSq
  return next.duration < prev.duration
}
