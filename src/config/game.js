/** 瓶子。速度上限和躯干宽度来自原作 BOTTLE。 */
export const BOTTLE = {
  bodyWidth: 2.34,
  bodyDepth: 2.34,
  velocityY: 135,
  velocityYIncrement: 15,
  velocityZIncrement: 70,
  velocityYMax: 180,
  velocityZMax: 150
}

/** 跳台尺寸和难度收缩。每记一次分，半径区间变窄、最远间距变长。 */
export const BLOCK = {
  radius: 5,
  height: 5.5,
  minRadiusScale: 0.8,
  maxRadiusScale: 1,
  minDistance: 1,
  maxDistance: 17,
  minRadiusScaleFloor: 0.25,
  maxRadiusScaleFloor: 0.6,
  maxDistanceCap: 22,
  radiusScaleStep: 0.005,
  distanceStep: 0.03
}

/**
 * 对局规则。
 * removedOrders：单人版不进池的付费/活动台。
 * perfectDistSq：落点到台心距离平方小于该值算完美。
 * quickSeconds：上一跳已经落地、且本次蓄力短于该值，记 quick。
 */
export const GAME = {
  gravity: 720,
  perfectDistSq: 0.5,
  quickSeconds: 0.8,
  removedOrders: [24, 26, 27, 30, 31],
  initialNextX: 20,
  maxDuration: 3,
  poolMaxOrder: 35,
  bonusInterval: 5,
  bonusIntervalAfter1000: 6,
  relaxScoreGap: 1000,
  order29MinScore: 100,
  comboCap: 32,
  inUseRecycle: 9
}

/** 瓶子站在台面上的高度。成功落地后 squeeze 会把 y 拉回这里。 */
export const REST_Y = BLOCK.height / 2
