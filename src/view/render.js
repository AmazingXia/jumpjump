import * as THREE from 'three'
import { BLOCK } from '../config/game.js'
import { createBlock } from './block3d.js'
import { createBottle } from './bottle3d.js'
import { createGround, GROUND_COLORS } from './ground3d.js'

const DESIGN_W = 414
const DESIGN_H = 736
const EYE = { x: -30, y: 30, z: 30 }
const FRAME = { x: 3, y: 0, z: -4 }

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ scoreEl?: HTMLElement }} [hud]
 */
export function createRenderer(canvas, hud = {}) {
  const scene = new THREE.Scene()
  const focus = { x: 13, y: 0, z: -4 }
  let frustumSize = computeFrustum(canvas.clientWidth || DESIGN_W, canvas.clientHeight || DESIGN_H)
  let aspect = Math.max(0.01, canvas.clientWidth / Math.max(1, canvas.clientHeight))
  const camera = new THREE.OrthographicCamera(
    -frustumSize * aspect / 2,
    frustumSize * aspect / 2,
    frustumSize / 2,
    -frustumSize / 2,
    -10,
    85
  )
  camera.position.set(focus.x + EYE.x, focus.y + EYE.y, focus.z + EYE.z)
  camera.lookAt(focus.x, focus.y, focus.z)

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  })
  renderer.setClearColor(new THREE.Color(`rgb(${GROUND_COLORS[0].bottom.join(',')})`), 1)
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(pixelRatio)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const ground = createGround(frustumSize, aspect)
  camera.add(ground.obj)
  scene.add(camera)

  const ambient = new THREE.AmbientLight(0xffffff, 0.8)
  const shadowLight = new THREE.DirectionalLight(0xffffff, 0.28)
  shadowLight.position.set(0, 15, 10)
  shadowLight.castShadow = true
  shadowLight.shadow.camera.near = 5
  shadowLight.shadow.camera.far = 32
  shadowLight.shadow.camera.left = -10
  shadowLight.shadow.camera.right = 10
  shadowLight.shadow.camera.top = 10
  shadowLight.shadow.camera.bottom = -10
  shadowLight.shadow.mapSize.set(512, 512)
  scene.add(ambient, shadowLight)

  const bottle = createBottle()
  scene.add(bottle.obj)

  /** @type {Map<string, ReturnType<typeof createBlock>>} */
  const blockMap = new Map()
  const popup = createPopup()
  scene.add(popup.obj)

  /**
   * @param {object} sceneState
   */
  function draw(sceneState) {
    resize()
    const succeed = sceneState.match ? sceneState.match.succeed : 0
    ground.sync(succeed)
    const pair = GROUND_COLORS[Math.floor(succeed / 15) % GROUND_COLORS.length]
    renderer.setClearColor(new THREE.Color(`rgb(${pair.bottom.join(',')})`), 1)

    const aim = aimOf(sceneState)
    focus.x += (aim.x - focus.x) * 0.12
    focus.z += (aim.z - focus.z) * 0.12
    camera.position.set(focus.x + EYE.x, focus.y + EYE.y, focus.z + EYE.z)
    shadowLight.position.set(bottle.obj.position.x, 15, bottle.obj.position.z + 10)

    syncBlocks(sceneState.blocks || [])
    bottle.sync({
      x: sceneState.bottle.x,
      y: sceneState.bottle.y,
      z: sceneState.bottle.z,
      squash: sceneState.bottle.squash,
      facing: facingOf(sceneState)
    })
    syncPopup(sceneState.popup)
    renderer.render(scene, camera)
    paintScore(sceneState.match ? sceneState.match.score : 0, Boolean(sceneState.started) && !sceneState.match?.dead)
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const next = computeFrustum(width, height)
    const nextAspect = width / height
    if (Math.abs(next - frustumSize) > 0.01 || Math.abs(nextAspect - aspect) > 0.001) {
      frustumSize = next
      aspect = nextAspect
      camera.left = -frustumSize * aspect / 2
      camera.right = frustumSize * aspect / 2
      camera.top = frustumSize / 2
      camera.bottom = -frustumSize / 2
      camera.updateProjectionMatrix()
      ground.resize(frustumSize, aspect)
    }
    if (canvas.width !== Math.floor(width * pixelRatio) || canvas.height !== Math.floor(height * pixelRatio)) {
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(width, height, false)
    }
  }

  /**
   * 录制时可提到 3，输出约 1242×2208。
   * @param {number} ratio
   */
  function setPixelRatio(ratio) {
    pixelRatio = Math.max(1, ratio)
    renderer.setPixelRatio(pixelRatio)
    resize()
  }

  /**
   * @param {object[]} blocks
   */
  function syncBlocks(blocks) {
    const live = new Set()
    for (const block of blocks) {
      const key = `${block.order}:${block.x.toFixed(2)}:${block.z.toFixed(2)}`
      live.add(key)
      let entry = blockMap.get(key)
      if (!entry) {
        entry = createBlock({
          ...block,
          radiusScale: block.radius / BLOCK.radius,
          zFactor: block.halfX ? block.halfZ / block.halfX : 1
        })
        blockMap.set(key, entry)
        scene.add(entry.obj)
      }
      entry.sync({
        ...block,
        radiusScale: block.radius / BLOCK.radius,
        zFactor: block.halfX ? block.halfZ / block.halfX : 1
      })
    }
    for (const [key, entry] of blockMap) {
      if (live.has(key)) continue
      scene.remove(entry.obj)
      blockMap.delete(key)
    }
  }

  /**
   * @param {{ text: string, x: number, y: number, z: number, life: number } | null} data
   */
  function syncPopup(data) {
    if (!data) {
      popup.obj.visible = false
      return
    }
    popup.obj.visible = true
    popup.obj.position.set(data.x, data.y + 6.4, data.z)
    popup.setText(data.text)
    popup.material.opacity = Math.max(0, Math.min(1, data.life))
  }

  /**
   * 分数用设计稿比例固定在左上，贴近原作观感。
   * @param {number} score
   * @param {boolean} visible
   */
  function paintScore(score, visible) {
    if (!hud.scoreEl) return
    const maskOpen = !document.querySelector('#mask')?.hidden
    hud.scoreEl.hidden = !visible || maskOpen
    hud.scoreEl.textContent = String(score)
    // 主区域已是设计稿比例，分数用 cqi；这里只校正位置
    hud.scoreEl.style.transform = 'translate(8.7cqi, 8.7cqi)'
    hud.scoreEl.style.fontSize = ''
  }

  return { draw, setPixelRatio }
}

/**
 * 按画布（手机主区域）宽高算正交视锥，对齐设计稿 414×736。
 * @param {number} [width]
 * @param {number} [height]
 */
function computeFrustum(width = DESIGN_W, height = DESIGN_H) {
  return height / width / DESIGN_H * DESIGN_W * 60
}

/**
 * @param {object} scene
 */
function aimOf(scene) {
  const current = scene.blocks.find((block) => block.role === 'current')
  const next = scene.blocks.find((block) => block.role === 'next')
  if (!current || !next) return { x: 13, z: -4 }
  return {
    x: (current.x + next.x) / 2 + FRAME.x,
    z: (current.z + next.z) / 2 + FRAME.z
  }
}

/**
 * @param {object} scene
 */
function facingOf(scene) {
  const current = scene.blocks.find((block) => block.role === 'current')
  const next = scene.blocks.find((block) => block.role === 'next')
  if (!current || !next) return 'straight'
  return Math.abs(next.x - current.x) >= Math.abs(next.z - current.z) ? 'straight' : 'left'
}

function createPopup() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    toneMapped: false
  })
  const obj = new THREE.Sprite(material)
  obj.scale.set(6, 3, 1)
  obj.visible = false

  /**
   * @param {string} text
   */
  function setText(text) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'rgba(37, 37, 37, 0.9)'
    ctx.font = '700 64px "JumpNum", "Avenir Next", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2)
    texture.needsUpdate = true
  }

  return { obj, material, setText }
}
