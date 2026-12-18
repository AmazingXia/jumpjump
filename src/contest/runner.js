import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import { appendLine } from '../common/logger.js'
import { CONTEST } from '../config/contest.js'
import { Match } from '../engine/match.js'

/**
 * 找出已经接入的策略并打完全部种子。
 * @param {{ root: string, seeds?: number[], maxJumps?: number, dirs?: string[], only?: string[], trace?: boolean }} options
 */
export async function runContest(options) {
  const seeds = options.seeds || CONTEST.seeds
  const maxJumps = options.maxJumps || CONTEST.maxJumps
  const dirs = options.only?.length ? options.only : (options.dirs || CONTEST.strategyDirs)
  const strategies = await loadStrategies(options.root, dirs)
  if (!strategies.length) {
    console.log('没有可运行的策略。请在 gork、gpt 或 claude 目录放置导出 decide 的 index.js')
    return []
  }
  const board = []
  for (const strategy of strategies) {
    const rounds = []
    for (const seed of seeds) {
      const report = await playSeed(strategy, seed, maxJumps, options.trace)
      rounds.push(report)
      const line = `${strategy.name} seed=${seed} score=${report.score} jumps=${report.jumps} perfects=${report.perfects} dead=${report.dead} hit=${report.hit}`
      console.log(line)
      appendLine('contest.log', line)
    }
    const total = rounds.reduce((sum, round) => sum + round.score, 0)
    const perfects = rounds.reduce((sum, round) => sum + round.perfects, 0)
    const jumps = rounds.reduce((sum, round) => sum + round.jumps, 0)
    board.push({
      name: strategy.name,
      total,
      perfects,
      jumps,
      rounds
    })
  }
  board.sort((a, b) => b.total - a.total || b.perfects - a.perfects)
  console.log('')
  console.log('名次  策略    总分    完美  起跳')
  board.forEach((row, index) => {
    console.log(`${String(index + 1).padStart(2, ' ')}    ${row.name.padEnd(6, ' ')}  ${String(row.total).padStart(6, ' ')}  ${String(row.perfects).padStart(4, ' ')}  ${String(row.jumps).padStart(4, ' ')}`)
  })
  appendLine('contest.log', board.map((row, index) => `${index + 1}:${row.name}:${row.total}`).join(' '))
  return board
}

/**
 * @param {string} root
 * @param {string[]} dirs
 */
async function loadStrategies(root, dirs) {
  const strategies = []
  for (const dir of dirs) {
    const file = path.join(root, dir, 'index.js')
    if (!fs.existsSync(file)) continue
    const loaded = await import(pathToFileURL(file).href)
    if (typeof loaded.decide !== 'function') continue
    strategies.push({ name: loaded.name || dir, loaded })
  }
  return strategies
}

/**
 * @param {{ name: string, loaded: StrategyModule }} strategy
 * @param {number} seed
 * @param {number} maxJumps
 * @param {boolean} trace
 */
async function playSeed(strategy, seed, maxJumps, trace) {
  if (typeof strategy.loaded.reset === 'function') strategy.loaded.reset(seed)
  const match = new Match(seed)
  let jumps = 0
  while (jumps < maxJumps && !match.dead) {
    const state = match.observe()
    let duration = 0
    try {
      const decision = await strategy.loaded.decide(state)
      duration = readDuration(decision)
    } catch (error) {
      match.dead = true
      match.lastHit = -1
      appendLine('contest.log', `${strategy.name} decide 失败 seed=${seed} ${error.message}`)
      break
    }
    const result = match.jump(duration)
    jumps += 1
    if (trace && jumps <= 8) {
      console.log(`  #${jumps} dur=${duration.toFixed(3)} hit=${result.hit} +${result.gained} score=${result.score} combo=${result.combo} next=${state.next.order}`)
    }
  }
  return {
    seed,
    score: match.score,
    jumps,
    perfects: match.perfects,
    dead: match.dead,
    hit: match.lastHit
  }
}

/**
 * @param {Decision} decision
 */
function readDuration(decision) {
  const value = decision && decision.duration
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.min(5, Math.max(0, value))
}
