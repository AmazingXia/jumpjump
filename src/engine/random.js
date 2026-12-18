/**
 * 原作随机数。先线性同余，再压成 0.00–0.99 的两位小数。
 * @param {number} seed
 * @returns {() => number}
 */
export function createRng(seed) {
  let state = seed

  return function random() {
    state = (9301 * state + 49297) % 233280
    return Math.floor(state / 233280 * 100) / 100
  }
}
