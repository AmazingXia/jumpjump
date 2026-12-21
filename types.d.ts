/**
 * 策略能看到的一块跳台。
 * 坐标在水平面：x 向右，z 向屏幕里为负（与原作直跳 +x、侧跳 -z 一致）。
 */
interface BlockView {
  /** 方块种类，0 和 1 是开局两块 */
  order: number
  x: number
  z: number
  /** 用于摆放间距的半径，已按原作保留两位小数 */
  radius: number
  /** square 用 halfX/halfZ 做轴对齐判定，circle 用 hitRadius */
  shape: 'square' | 'circle'
  halfX: number
  halfZ: number
  hitRadius: number
  /** 落地后额外加减的分数；没有则为 null */
  bonus: number | null
}

/**
 * 一次起跳前的局面。策略只能根据这个对象决定蓄力，不能改它。
 */
interface Observation {
  seed: number
  /** 从 0 开始的第几次起跳 */
  jump: number
  score: number
  /** 原作 UI.double，本跳结算前的连击倍率 */
  combo: number
  /** 已经成功落地的次数 */
  succeed: number
  bottle: { x: number, z: number }
  current: BlockView
  next: BlockView
  limits: {
    minDistance: number
    maxDistance: number
    minRadiusScale: number
    maxRadiusScale: number
  }
}

/** 策略输出。duration 是按住的秒数，和原作 touchEnd 的 duration 同一单位。 */
interface Decision {
  duration: number
}

interface JumpResult {
  hit: number
  dead: boolean
  score: number
  combo: number
  gained: number
  perfect: boolean
  quick: boolean
  duration: number
  distSq: number
}

interface SeedReport {
  seed: number
  score: number
  jumps: number
  perfects: number
  dead: boolean
  hit: number
}

interface StrategyModule {
  name?: string
  decide: (state: Observation) => Decision | Promise<Decision>
  reset?: (seed: number) => void
}

/** 画面层音效控制，对齐原作 audioManager 触发时机 */
interface ViewAudio {
  unlock: () => Promise<void>
  startCharge: () => void
  stopCharge: () => void
  onLand: (result: JumpResult) => void
  restart: () => Promise<void>
  reset: () => void
  /** AudioContext 混音输出，供页内 MediaRecorder 采音 */
  stream: () => MediaStream | null
}
