import path from 'path'
import { fileURLToPath } from 'url'
import { CONTEST } from './config/contest.js'
import { runContest } from './contest/runner.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)

const only = readList('--only')
const seeds = readList('--seeds')
const jumps = readValue('--jumps')

runContest({
  root,
  only: only.length ? only : null,
  seeds: seeds.length ? seeds.map(Number) : CONTEST.seeds,
  maxJumps: jumps ? Number(jumps) : CONTEST.maxJumps,
  trace: args.includes('--trace')
}).catch((error) => {
  console.error(error)
  process.exitCode = 1
})

/**
 * @param {string} flag
 */
function readValue(flag) {
  const index = args.indexOf(flag)
  if (index < 0) return ''
  return args[index + 1] || ''
}

/**
 * @param {string} flag
 */
function readList(flag) {
  const value = readValue(flag)
  if (!value) return []
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}
