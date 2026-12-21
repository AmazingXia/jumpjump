/**
 * 页内录屏：canvas 画面 + audio.stream() 音轨，结束后 POST 到本地服务。
 * @param {HTMLCanvasElement} canvas
 * @param {{ stream: () => MediaStream | null }} audio
 * @param {{ seconds?: number, fps?: number }} [opts]
 * @returns {Promise<{ bytes: number, file: string }>}
 */
export async function recordSession(canvas, audio, opts = {}) {
  const seconds = opts.seconds ?? 120
  const fps = opts.fps ?? 30
  const audioStream = audio.stream()
  const videoStream = canvas.captureStream(fps)
  const mixed = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...(audioStream ? audioStream.getAudioTracks() : [])
  ])
  const mime = pickMime()
  /** @type {BlobPart[]} */
  const chunks = []
  // 3x 约 1242×2208，用 20Mbps
  const recorder = new MediaRecorder(mixed, mime ? { mimeType: mime, videoBitsPerSecond: 20_000_000 } : undefined)
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data)
  }
  const stopped = new Promise((resolve, reject) => {
    recorder.onstop = resolve
    recorder.onerror = () => reject(new Error('MediaRecorder error'))
  })
  recorder.start(1000)
  const startedAt = performance.now()
  console.log('record.start===>', { seconds, mime, audioTracks: mixed.getAudioTracks().length, startedAt })
  // 用 rAF 计时，减少后台页 setTimeout 被节流导致录超长
  await waitFrames(seconds)
  console.log('record.stop===>', { elapsedMs: performance.now() - startedAt, chunks: chunks.length })
  if (recorder.state !== 'inactive') recorder.stop()
  await stopped
  videoStream.getTracks().forEach((track) => track.stop())
  const blob = new Blob(chunks, { type: mime || 'video/webm' })
  console.log('record.upload===>', { bytes: blob.size })
  const res = await fetch('/__record', {
    method: 'POST',
    headers: { 'content-type': blob.type || 'video/webm' },
    body: blob
  })
  if (!res.ok) throw new Error(`upload failed ${res.status}`)
  const info = await res.json()
  console.log('record.done===>', info)
  return info
}

/** @returns {string} */
function pickMime() {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ]
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) return type
  }
  return ''
}

/**
 * 按真实流逝时间等待，每帧检查，避免后台 tab 节流 setTimeout。
 * @param {number} seconds
 */
function waitFrames(seconds) {
  const end = performance.now() + seconds * 1000
  return new Promise((resolve) => {
    function tick(now) {
      if (now >= end) {
        resolve()
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}
