import * as THREE from '/node_modules/three/build/three.module.js'
import { BLOCK } from '../config/game.js'
import { lambertMap } from './assets.js'

const HEAD_R = 0.945

/**
 * 原作默认瓶子：head / middle / bottom 贴图。
 */
export function createBottle() {
  const headMaterial = lambertMap('head.png', { transparent: false })
  const middleMaterial = lambertMap('middle.png', { transparent: false })
  const middleTopMaterial = lambertMap('head.png', { transparent: false })
  const bottomMaterial = lambertMap('bottom.png', { transparent: false })

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(HEAD_R, 17, 17),
    headMaterial
  )
  head.castShadow = true
  head.position.y = 4.725

  const bottom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88 * HEAD_R, 1.27 * HEAD_R, 2.68 * HEAD_R, 20),
    bottomMaterial
  )
  bottom.rotation.y = 4.7
  bottom.castShadow = true

  const middle = new THREE.Group()
  const midCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(HEAD_R, 0.88 * HEAD_R, 1.2 * HEAD_R, 15),
    middleMaterial
  )
  midCylinder.rotation.y = 4.7
  midCylinder.position.y = 1.94 * HEAD_R
  midCylinder.castShadow = true
  const midCap = new THREE.Mesh(
    new THREE.SphereGeometry(HEAD_R, 17, 17),
    middleTopMaterial
  )
  midCap.scale.set(1, 0.54, 1)
  midCap.position.y = 2.54 * HEAD_R
  midCap.castShadow = true
  middle.add(midCylinder, midCap)

  const body = new THREE.Group()
  body.add(bottom, middle)

  const human = new THREE.Group()
  human.add(body, head)

  const bottle = new THREE.Group()
  bottle.add(human)
  bottle.position.y = 3.2 / 2 - 0.25

  const obj = new THREE.Object3D()
  obj.name = 'bottle'
  obj.add(bottle)
  obj.position.y = BLOCK.height / 2

  const particles = []
  const whiteMat = new THREE.MeshBasicMaterial({
    map: headMaterial.map,
    transparent: true,
    alphaTest: 0.5,
    visible: false
  })
  void whiteMat
  const particleMat = (path) => new THREE.MeshBasicMaterial({
    map: lambertMap(path, { transparent: false }).map,
    transparent: true,
    alphaTest: 0.5
  })
  const white = particleMat('white.png')
  const green = particleMat('green.png')
  for (let i = 0; i < 15; i += 1) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), white)
    mesh.rotation.set(-Math.PI / 5, -Math.PI / 4, -Math.PI / 5)
    mesh.visible = false
    particles.push(mesh)
    obj.add(mesh)
  }
  for (let i = 0; i < 5; i += 1) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), green)
    mesh.rotation.set(-Math.PI / 5, -Math.PI / 4, -Math.PI / 5)
    mesh.visible = false
    particles.push(mesh)
    obj.add(mesh)
  }

  /**
   * @param {{ x: number, y: number, z: number, squash?: number, facing?: 'straight' | 'left' }} state
   */
  function sync(state) {
    obj.position.x = state.x
    obj.position.y = state.y
    obj.position.z = state.z
    const squash = state.squash ?? 1
    const inflate = 1 + (1 - squash) * 0.55
    body.scale.set(inflate, squash, inflate)
    head.position.y = 4.725 - (1 - squash) * 2.4
    if (state.facing === 'left') human.rotation.set(0, Math.PI / 2, 0)
    else human.rotation.set(0, 0, 0)
  }

  return { obj, sync, head, body, particles }
}
