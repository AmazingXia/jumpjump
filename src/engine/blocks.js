import { BLOCK } from '../config/game.js'

/**
 * 影响落点和分数的台子差异。
 * hitFactor：圆柱碰撞半径相对 spacing 半径的比例。
 * zFactor：矩形台在 z 方向相对 x 的半宽比例。
 * frozen：不会再随机缩放。
 */
const SPECS = {
  2: { shape: 'circle' },
  3: { shape: 'circle' },
  7: { shape: 'circle' },
  15: { bonus: 20 },
  17: { bonus: 10 },
  19: { bonus: 30, minScale: 0.9 },
  20: { zFactor: 48 / 38 },
  21: { shape: 'circle', hitFactor: 0.7, minScale: 0.8 },
  28: { shape: 'circle', hitFactor: 30 / 38 },
  29: { shape: 'circle', hitFactor: 0.4, minScale: 0.8 },
  32: { bonus: -20, frozen: true },
  33: { frozen: true },
  34: { frozen: true },
  35: { frozen: true }
}

/**
 * @param {number} order
 */
export function createBlock(order) {
  const spec = SPECS[order] || {}
  const block = {
    order,
    x: 0,
    z: 0,
    radiusScale: 1,
    radius: BLOCK.radius,
    bonus: spec.bonus ?? null,
    shape: spec.shape || 'square',
    hitFactor: spec.hitFactor || 1,
    zFactor: spec.zFactor || 1,
    minScale: spec.minScale ?? null,
    frozen: Boolean(spec.frozen),
    halfX: BLOCK.radius,
    halfZ: BLOCK.radius,
    hitRadius: BLOCK.radius
  }
  applyScale(block, 1)
  return block
}

/**
 * @param {ReturnType<typeof createBlock>} block
 * @param {number} scale
 */
export function applyScale(block, scale) {
  block.radiusScale = +scale.toFixed(2)
  block.radius = +(block.radiusScale * BLOCK.radius).toFixed(2)
  const reach = block.radiusScale * BLOCK.radius
  block.halfX = reach
  block.halfZ = reach * block.zFactor
  block.hitRadius = reach * block.hitFactor
}

/**
 * 按原作 change() 抽一次半径。冻结的台子不消耗随机数。
 * @param {ReturnType<typeof createBlock>} block
 * @param {() => number} rng
 * @param {Observation['limits']} limits
 */
export function rollRadius(block, rng, limits) {
  if (block.frozen) return
  const raw = rng() * (limits.maxRadiusScale - limits.minRadiusScale) + limits.minRadiusScale
  let scale = raw
  if (block.order >= 9) {
    const floor = block.minScale ?? (block.order >= 13 ? 0.7 : 0.6)
    scale = Math.max(raw, floor)
  }
  applyScale(block, scale)
}

/**
 * @param {ReturnType<typeof createBlock>} block
 * @returns {BlockView}
 */
export function viewBlock(block) {
  return {
    order: block.order,
    x: block.x,
    z: block.z,
    radius: block.radius,
    shape: block.shape,
    halfX: block.halfX,
    halfZ: block.halfZ,
    hitRadius: block.hitRadius,
    bonus: block.bonus
  }
}
