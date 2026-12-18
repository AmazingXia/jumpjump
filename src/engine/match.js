import { BLOCK, GAME } from '../config/game.js'
import { createBlock, rollRadius, viewBlock } from './blocks.js'
import { judgeHit, projectJump, tighten } from './physics.js'
import { createRng } from './random.js'

/**
 * 一局跳一跳。相同种子、相同落点序列会走出相同的台子。
 */
export class Match {
  /**
   * @param {number} seed
   */
  constructor(seed) {
    this.seed = seed
    this.rng = createRng(seed)
    this.limits = {
      minDistance: BLOCK.minDistance,
      maxDistance: BLOCK.maxDistance,
      minRadiusScale: BLOCK.minRadiusScale,
      maxRadiusScale: BLOCK.maxRadiusScale
    }
    this.score = 0
    this.combo = 1
    this.succeed = 0
    this.jumpIndex = 0
    this.dead = false
    this.lastHit = 0
    this.perfects = 0
    this.lastAddBonus = -2
    this.lastBonusOrder = null
    this.showRelaxScore = 0
    this.relaxLeft = 0
    this.bottle = { x: 0, z: 0 }
    const removed = new Set(GAME.removedOrders)
    this.pool = []
    for (let order = 0; order <= GAME.poolMaxOrder; order += 1) {
      if (!removed.has(order)) this.pool.push(createBlock(order))
    }
    this.pool.sort((a, b) => a.order - b.order)
    this.current = this.pool.shift()
    this.next = this.pool.shift()
    this.current.x = 0
    this.current.z = 0
    this.next.x = GAME.initialNextX
    this.next.z = 0
    applyFixedScale(this.current)
    applyFixedScale(this.next)
    this.inUse = [this.current, this.next]
  }

  /**
   * @returns {Observation}
   */
  observe() {
    return {
      seed: this.seed,
      jump: this.jumpIndex,
      score: this.score,
      combo: this.combo,
      succeed: this.succeed,
      bottle: { x: this.bottle.x, z: this.bottle.z },
      current: viewBlock(this.current),
      next: viewBlock(this.next),
      limits: { ...this.limits }
    }
  }

  /**
   * @param {number} duration
   * @returns {JumpResult}
   */
  jump(duration) {
    if (this.dead) return this.result(0, false, 0, duration)
    const state = this.observe()
    const land = projectJump(duration, state.bottle, state.next)
    const judged = judgeHit(state.current, state.next, land)
    this.lastHit = judged.hit
    this.jumpIndex += 1
    const distance = +(this.limits.minDistance + this.rng() * (this.limits.maxDistance - this.limits.minDistance)).toFixed(2)
    const straight = this.rng() > 0.5 ? 1 : 0
    if (judged.hit === 1 || judged.hit === 7) {
      const third = this.generateNext()
      const quick = this.succeed > 0 && duration < GAME.quickSeconds
      this.succeed += 1
      this.bottle = { x: land.x, z: land.z }
      this.place(third, distance, straight)
      if (this.inUse.length >= GAME.inUseRecycle) this.pool.push(this.inUse.shift())
      const gained = this.addJumpScore(judged.hit === 1, quick)
      const bonus = this.next.bonus || 0
      if (this.next.bonus !== null) {
        this.score += this.next.bonus
        tighten(this.limits)
      }
      this.current = this.next
      this.next = third
      if (judged.hit === 1) this.perfects += 1
      return this.result(gained + bonus, quick, judged.distSq, duration)
    }
    if (judged.hit === 2) {
      this.bottle = { x: land.x, z: land.z }
      return this.result(0, false, judged.distSq, duration)
    }
    this.dead = true
    return this.result(0, false, judged.distSq, duration)
  }

  /**
   * 成功起跳时抽出再下一块。随机数顺序跟原作 touchEnd 一致：先间距和方向，再洗牌和半径。
   */
  generateNext() {
    if (this.relaxLeft) {
      this.relaxLeft -= 1
      const relax = useBlock(this.pool, this.inUse, [33, 34, 35])
      if (relax) return relax
    }
    if (this.score - this.showRelaxScore >= GAME.relaxScoreGap) {
      const sofa = useBlock(this.pool, this.inUse, [32])
      this.showRelaxScore = this.score
      this.relaxLeft = 1
      if (sofa) return sofa
    }
    let threshold = GAME.bonusInterval
    if (this.score > 1000) threshold = GAME.bonusIntervalAfter1000
    shuffle(this.pool, this.rng)
    const wantBonus = this.succeed - this.lastAddBonus >= threshold
    let picked = null
    for (let i = 0; i < this.pool.length; i += 1) {
      const block = this.pool[i]
      const ok = wantBonus ? block.order >= 13 : block.order < 13
      if (!ok) continue
      if (block.order >= 13) {
        if (this.lastBonusOrder !== null && this.lastBonusOrder === block.order) continue
        if (this.score < GAME.order29MinScore && block.order === 29) continue
        if (block.order >= 32 && block.order <= 35) continue
        this.lastAddBonus = this.succeed
        this.lastBonusOrder = block.order
      }
      this.pool.splice(i, 1)
      this.inUse.push(block)
      picked = block
      break
    }
    if (!picked) picked = this.takeNormalFromUse()
    rollRadius(picked, this.rng, this.limits)
    return picked
  }

  /**
   * 池子里没有符合条件的台时，从场上最旧的普通台回收一块。
   */
  takeNormalFromUse() {
    let block = this.inUse.shift()
    while (block && block.order >= 13) {
      this.pool.push(block)
      block = this.inUse.shift()
    }
    if (!block) throw new Error('没有可用的普通跳台')
    this.inUse.push(block)
    return block
  }

  /**
   * @param {ReturnType<typeof createBlock>} third
   * @param {number} distance
   * @param {number} straight
   */
  place(third, distance, straight) {
    const gap = this.next.radius + distance + third.radius
    third.x = this.next.x
    third.z = this.next.z
    if (straight) third.x += gap
    else third.z -= gap
  }

  /**
   * @param {boolean} perfect
   * @param {boolean} quick
   */
  addJumpScore(perfect, quick) {
    if (perfect) this.combo = this.combo === 1 ? 2 : this.combo + 2
    else this.combo = 1
    if (quick && this.combo <= 2) this.combo *= 2
    this.combo = Math.min(GAME.comboCap, this.combo)
    const gained = this.combo
    this.score += gained
    tighten(this.limits)
    return gained
  }

  /**
   * @param {number} gained
   * @param {boolean} quick
   * @param {number} distSq
   * @param {number} duration
   */
  result(gained, quick, distSq, duration) {
    return {
      hit: this.lastHit,
      dead: this.dead,
      score: this.score,
      combo: this.combo,
      gained,
      perfect: this.lastHit === 1,
      quick,
      duration,
      distSq
    }
  }
}

/**
 * 开局两块使用固定缩放 1，不消耗随机数。
 * @param {ReturnType<typeof createBlock>} block
 */
function applyFixedScale(block) {
  rollRadius(block, () => 1, {
    minDistance: 1,
    maxDistance: 1,
    minRadiusScale: 1,
    maxRadiusScale: 1
  })
}

/**
 * @param {ReturnType<typeof createBlock>[]} list
 * @param {number[]} orders
 */
function useBlock(list, inUse, orders) {
  for (const order of orders) {
    const index = list.findIndex((block) => block.order === order)
    if (index < 0) continue
    const [block] = list.splice(index, 1)
    inUse.push(block)
    return block
  }
  return null
}

/**
 * @param {ReturnType<typeof createBlock>[]} list
 * @param {() => number} rng
 */
function shuffle(list, rng) {
  for (let tail = list.length - 1; tail > 0; tail -= 1) {
    const index = Math.floor(rng() * (tail + 1))
    const swap = list[tail]
    list[tail] = list[index]
    list[index] = swap
  }
}
