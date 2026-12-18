import * as THREE from '/node_modules/three/build/three.module.js'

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
  const uniforms = {
    topColor: { value: new THREE.Color('rgb(215, 219, 230)') },
    bottomColor: { value: new THREE.Color('rgb(188, 190, 199)') }
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec2 vUv;
      void main() {
        float h = vUv.y;
        gl_FragColor = vec4(mix(bottomColor, topColor, clamp(h, 0.0, 1.0)), 1.0);
      }
    `,
    depthWrite: false
  })
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(frustumSize * aspect, frustumSize),
    material
  )
  const root = new THREE.Object3D()
  root.add(mesh)
  root.position.z = -84
  let current = 0

  /**
   * @param {number} succeed
   */
  function sync(succeed) {
    const next = Math.floor(succeed / 15) % GROUND_COLORS.length
    if (next === current) return
    current = next
    const pair = GROUND_COLORS[current]
    uniforms.topColor.value.setRGB(pair.top[0] / 255, pair.top[1] / 255, pair.top[2] / 255)
    uniforms.bottomColor.value.setRGB(pair.bottom[0] / 255, pair.bottom[1] / 255, pair.bottom[2] / 255)
  }

  return { obj: root, sync }
}
