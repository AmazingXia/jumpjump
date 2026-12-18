import * as THREE from 'three'

/** 原作 ground.js 七组渐变。 */
export const GROUND_COLORS = [
  { top: [215, 219, 230], bottom: [188, 190, 199] },
  { top: [252, 235, 227], bottom: [227, 190, 195] },
  { top: [217, 237, 245], bottom: [188, 218, 191] },
  { top: [248, 228, 189], bottom: [231, 192, 136] },
  { top: [214, 230, 249], bottom: [153, 183, 208] },
  { top: [255, 250, 204], bottom: [239, 232, 152] },
  { top: [217, 218, 246], bottom: [164, 172, 212] }
]

/**
 * 挂在相机上的全屏渐变地面，与原作一致。
 * @param {number} frustumSize
 * @param {number} aspect
 */
export function createGround(frustumSize, aspect) {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false
  })
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(frustumSize * aspect * 1.2, frustumSize * 1.2),
    material
  )
  const root = new THREE.Object3D()
  root.add(mesh)
  root.position.z = -84
  root.renderOrder = -10
  let current = 0
  paint(GROUND_COLORS[0])

  /**
   * @param {{ top: number[], bottom: number[] }} pair
   */
  function paint(pair) {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
    gradient.addColorStop(0, rgb(pair.top))
    gradient.addColorStop(1, rgb(pair.bottom))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    texture.needsUpdate = true
  }

  /**
   * @param {number} succeed
   */
  function sync(succeed) {
    const next = Math.floor(succeed / 15) % GROUND_COLORS.length
    if (next === current) return
    current = next
    paint(GROUND_COLORS[current])
  }

  /**
   * @param {number} size
   * @param {number} nextAspect
   */
  function resize(size, nextAspect) {
    mesh.geometry.dispose()
    mesh.geometry = new THREE.PlaneGeometry(size * nextAspect * 1.2, size * 1.2)
  }

  return { obj: root, sync, resize, currentColor: () => GROUND_COLORS[current] }
}

/**
 * @param {number[]} channels
 */
function rgb(channels) {
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`
}
