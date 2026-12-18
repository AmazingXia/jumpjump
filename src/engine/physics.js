import { BLOCK, BOTTLE, GAME, REST_Y } from '../config/game.js'

/**
 * 把蓄力秒数换成竖直、水平速度。超过上限后再按住也不会更远。
 * @param {number} duration
 */
export function velocityOf(duration) {
  const vy = +Math.min(BOTTLE.velocityY + duration * BOTTLE.velocityYIncrement, BOTTLE.velocityYMax).toFixed(2)
  const vz = +Math.min(duration * BOTTLE.velocityZIncrement, BOTTLE.velocityZMax).toFixed(2)
  return { vy, vz }
}

/**
 * 从静止台面起跳，水平飞行时间。y 固定在台面，二次项的修正为 0。
 * @param {number} vy
 */
export function flightTime(vy) {
  const full = vy / GAME.gravity * 2
  const drop = REST_Y - REST_Y
  const rise = +((-vy + Math.sqrt(vy * vy - 2 * GAME.gravity * drop)) / -GAME.gravity).toFixed(2)
  return +(full - rise).toFixed(2)
}

/**
 * 飞行中的某一时刻。t 超过落地时间后停在落点。
 * @param {number} duration
 * @param {{ x: number, z: number }} from
 * @param {{ x: number, z: number }} to
 * @param {number} t
 */
export function flightSample(duration, from, to, t) {
  const { vy, vz } = velocityOf(duration)
  const total = flightTime(vy)
  const time = Math.max(0, Math.min(t, total))
  const dx = +(to.x - from.x).toFixed(2)
  const dz = +(to.z - from.z).toFixed(2)
  const length = Math.hypot(dx, dz)
  let x = from.x
  let z = from.z
  if (length > 0 && vz > 0) {
    const scale = (vz * time) / length
    x = from.x + dx * scale
    z = from.z + dz * scale
  }
  const y = REST_Y + vy * time - GAME.gravity / 2 * time * time
  return { x, y, z, total, vy, vz }
}

/**
 * 预测落点。方向先保留两位，再拉到 vz * 飞行时间 的长度。
 * @param {number} duration
 * @param {{ x: number, z: number }} from
 * @param {{ x: number, z: number }} to
 */
export function projectJump(duration, from, to) {
  const { vy, vz } = velocityOf(duration)
  const time = flightTime(vy)
  const dx = +(to.x - from.x).toFixed(2)
  const dz = +(to.z - from.z).toFixed(2)
  const length = Math.hypot(dx, dz)
  if (length === 0 || vz === 0 || time === 0) {
    return { x: +from.x.toFixed(2), z: +from.z.toFixed(2), vy, vz, time }
  }
  const scale = (vz * time) / length
  return {
    x: +(from.x + dx * scale).toFixed(2),
    z: +(from.z + dz * scale).toFixed(2),
    vy,
    vz,
    time
  }
}

/**
 * 点是否落在跳台可踩范围内。
 * @param {BlockView} block
 * @param {number} x
 * @param {number} z
 */
export function covers(block, x, z) {
  const dx = x - block.x
  const dz = z - block.z
  if (block.shape === 'circle') return dx * dx + dz * dz <= block.hitRadius * block.hitRadius
  return Math.abs(dx) <= block.halfX && Math.abs(dz) <= block.halfZ
}

/**
 * 落点判定，返回原作 hit：
 * 1 完美，7 踩中但没踩心，2 还在当前台，3/4/5/6 摔倒，0 掉空。
 * @param {BlockView} current
 * @param {BlockView} next
 * @param {{ x: number, z: number }} land
 */
export function judgeHit(current, next, land) {
  const x = land.x
  const z = land.z
  const halfW = BOTTLE.bodyWidth / 2
  const halfD = BOTTLE.bodyDepth / 2
  const dx = x - next.x
  const dz = z - next.z
  const distSq = dx * dx + dz * dz
  let hit = 0
  if (covers(next, x, z)) hit = distSq < GAME.perfectDistSq ? 1 : 7
  else if (covers(next, x - halfW, z) || covers(next, x, z + halfD)) hit = 5
  else if (covers(next, x, z - halfD) || covers(next, x + halfD, z)) hit = 3
  if (covers(current, x, z)) hit = 2
  else if (covers(current, x, z + halfD) || covers(current, x - halfW, z)) hit = hit ? 6 : 4
  return { hit, distSq }
}

/**
 * 记分一次后收紧后面的台子。平铺加分和连击加分各算一次。
 * @param {Observation['limits']} limits
 */
export function tighten(limits) {
  limits.minRadiusScale = Math.max(BLOCK.minRadiusScaleFloor, limits.minRadiusScale - BLOCK.radiusScaleStep)
  limits.maxRadiusScale = Math.max(BLOCK.maxRadiusScaleFloor, limits.maxRadiusScale - BLOCK.radiusScaleStep)
  limits.maxDistance = Math.min(BLOCK.maxDistanceCap, limits.maxDistance + BLOCK.distanceStep)
}
