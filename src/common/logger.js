import fs from 'fs'
import path from 'path'

const logDir = path.resolve(process.cwd(), 'src/logs')

/**
 * 追加一行到 src/logs。时间用本地时区，不用 ISO。
 * @param {string} file
 * @param {string} line
 */
export function appendLine(file, line) {
  fs.mkdirSync(logDir, { recursive: true })
  const time = new Date().toLocaleString('zh-CN', { hour12: false })
  fs.appendFileSync(path.join(logDir, file), `[${time}] ${line}\n`)
}
