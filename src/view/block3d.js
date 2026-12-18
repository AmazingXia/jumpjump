import * as THREE from 'three'
import { BLOCK } from '../config/game.js'
import { basicMap, lambertMap, loadTexture } from './assets.js'

const R = BLOCK.radius
const H = BLOCK.height

/** 原作 block.js 调色板。 */
const THEME = {
  green: { a: 0x619066, b: 0xeeeeee, mid: 0x74a379 },
  gray: { a: 0xeeeeee, b: 0x9e9e9e, mid: 0xbbbbbb },
  black: { a: 0x6d6d6d, b: 0xcbcbcb, mid: 0x888888 },
  pale: { a: 0xeeeeee, b: 0x9e9e9e, mid: 0xbbbbbb }
}

const SHADOW_PLANE = 11

/**
 * @param {object} block BlockView + role
 * @returns {{ obj: THREE.Object3D, sync: (block: object) => void }}
 */
export function createBlock(block) {
  const order = block.order
  const themeName = themeNameOf(order)
  const theme = THEME[themeName]
  const green = lambert(theme.a)
  const white = lambert(theme.b)
  const mid = lambert(theme.mid)

  const obj = new THREE.Object3D()
  obj.name = 'block'
  const body = new THREE.Group()
  let height = H
  let shadowKind = 'box'

  if (order === 2 || order === 7) {
    height = H / 21 * 1.5
    shadowKind = 'desk'
    const stemH = H / 21 * 19.5
    const topH = H - stemH
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(R - 4, R - 2, stemH, 50),
      white
    )
    stem.position.y = -H / 21 * 10.5
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, topH, 50), green)
    top.castShadow = true
    top.receiveShadow = true
    body.add(stem, top)
  } else if (order === 3) {
    shadowKind = 'cylinder'
    const band = 5
    const rest = H - band
    const geom = mergeMeshes([
      { mesh: new THREE.Mesh(new THREE.CylinderGeometry(R, R, band, 50), white), y: -(H - band) / 2 },
      { mesh: new THREE.Mesh(new THREE.CylinderGeometry(R, R, rest, 50), green), y: band + rest / 2 - H / 2 },
      { mesh: new THREE.Mesh(new THREE.RingGeometry(0.6 * R, 0.8 * R, 30), mid), y: H / 2 + 0.01, rotX: -Math.PI / 2 }
    ])
    body.add(geom)
  } else if (order === 21 || order === 28 || order === 29) {
    shadowKind = 'cylinder'
    body.add(texturedCylinder(order))
  } else if (order === 1 || order === 8) {
    body.add(stripeBox(green, white, 5))
  } else if (order === 0 || order === 5 || order === 6 || order === 33 || order === 34 || order === 35) {
    body.add(bandBox(green, white, 3))
  } else if (order === 4) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 2 * R), green)
    box.castShadow = true
    box.receiveShadow = true
    const ring = new THREE.Mesh(new THREE.RingGeometry(1, 2, 30), white)
    const ringA = ring.clone()
    ringA.position.set(0, 0, R + 0.01)
    const ringB = ring.clone()
    ringB.rotation.y = -Math.PI / 2
    ringB.position.set(-R - 0.01, 0, 0)
    body.add(box, ringA, ringB)
  } else if (TEXTURE_BLOCK[order]) {
    body.add(TEXTURE_BLOCK[order]())
  } else if (block.shape === 'circle') {
    shadowKind = 'cylinder'
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(block.hitRadius || R, block.hitRadius || R, H, 50), green)
    mesh.castShadow = true
    mesh.receiveShadow = true
    body.add(mesh)
  } else {
    const hx = block.halfX || R
    const hz = block.halfZ || R
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2 * hx / (block.radiusScale || 1), H, 2 * hz / (block.radiusScale || 1)), green)
    mesh.castShadow = true
    mesh.receiveShadow = true
    body.add(mesh)
  }

  const shadow = createShadow(shadowKind, order)
  body.position.y = H / 2 - height / 2
  obj.add(shadow, body)

  /**
   * @param {object} next
   */
  function sync(next) {
    obj.position.set(next.x, 0, next.z)
    const scale = next.radiusScale || (next.radius ? next.radius / R : 1)
    obj.scale.set(scale, 1, scale)
    if (next.zFactor && next.zFactor !== 1) {
      obj.scale.z = scale * next.zFactor
    }
  }

  sync(block)
  return { obj, sync }
}

/**
 * @param {number} order
 */
function themeNameOf(order) {
  if (order >= 32 && order <= 35) return 'pale'
  return ['green', 'gray', 'black'][order % 3]
}

/**
 * @param {number} color
 */
function lambert(color) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true })
}

/**
 * @param {'box' | 'desk' | 'cylinder'} kind
 * @param {number} order
 */
function createShadow(kind, order) {
  const map = kind === 'desk'
    ? loadTexture('desk_shadow.png')
    : kind === 'cylinder'
      ? loadTexture('cylinder_shadow.png')
      : loadTexture('shadow.png')
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    alphaTest: 0.01,
    depthWrite: false
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SHADOW_PLANE, SHADOW_PLANE), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = -1
  if (kind === 'desk') {
    mesh.position.set(0, -H / 2 - 0.001 * order, -4.5)
    mesh.scale.y = 1.2
  } else if (kind === 'cylinder') {
    mesh.position.set(-0.1, -H / 2 - 0.001 * order, -2.8)
    mesh.scale.y = 1.4
  } else {
    mesh.position.set(-0.74, -H / 2 - 0.001 * order, -2.73)
    mesh.scale.y = 1.4
  }
  return mesh
}

/**
 * @param {THREE.Material} green
 * @param {THREE.Material} white
 * @param {number} band
 */
function bandBox(green, white, band) {
  const rest = (H - band) / 2
  return mergeMeshes([
    { mesh: new THREE.Mesh(new THREE.BoxGeometry(2 * R, rest, 2 * R), green), y: -band / 2 - rest / 2 },
    { mesh: new THREE.Mesh(new THREE.BoxGeometry(2 * R, band, 2 * R), white), y: 0 },
    { mesh: new THREE.Mesh(new THREE.BoxGeometry(2 * R, rest, 2 * R), green), y: band / 2 + rest / 2 }
  ])
}

/**
 * @param {THREE.Material} green
 * @param {THREE.Material} white
 * @param {number} slices
 */
function stripeBox(green, white, slices) {
  const slice = H / slices
  const parts = []
  for (let i = 0; i < slices; i += 1) {
    const mat = i % 2 === 0 ? green : white
    const y = (i - (slices - 1) / 2) * slice
    parts.push({ mesh: new THREE.Mesh(new THREE.BoxGeometry(2 * R, slice, 2 * R), mat), y })
  }
  return mergeMeshes(parts)
}

/**
 * @param {{ mesh: THREE.Mesh, y?: number, rotX?: number }[]} parts
 */
function mergeMeshes(parts) {
  const group = new THREE.Group()
  for (const part of parts) {
    const mesh = part.mesh
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (part.y != null) mesh.position.y = part.y
    if (part.rotX != null) mesh.rotation.x = part.rotX
    group.add(mesh)
  }
  return group
}

/**
 * @param {string} path
 * @param {number} [depth]
 * @param {number} [height]
 */
function texturedBox(path, depth = 2 * R, height = H) {
  const mat = lambertMap(path)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2 * R, height, depth), mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/**
 * @param {number} order
 */
function texturedCylinder(order) {
  if (order === 21) {
    const group = new THREE.Group()
    const height = H / 21 * 4
    const desk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7 * R, 0.8 * R, height, 50),
      lambertMap('westore_desk.png')
    )
    desk.castShadow = true
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7 * R, 0.5 * R, H / 21 * 17, 50),
      new THREE.MeshBasicMaterial({ color: 0x4d4d4d })
    )
    pole.position.y = -(H - height) / 2
    const logo = new THREE.Mesh(
      new THREE.CircleGeometry(0.7 * R, 50),
      basicMap('westore.png')
    )
    logo.rotation.x = -Math.PI / 2
    logo.position.y = height / 2 + 0.02
    group.add(desk, pole, logo)
    return group
  }
  if (order === 28) {
    const group = new THREE.Group()
    const bottom = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H * 0.55, 50),
      lambertMap('paper_bottom.png')
    )
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.92, R * 0.92, H * 0.45, 50),
      lambertMap('paper_top.png')
    )
    top.position.y = H * 0.35
    bottom.position.y = -H * 0.1
    group.add(bottom, top)
    return group
  }
  if (order === 29) {
    return new THREE.Mesh(
      new THREE.CylinderGeometry(0.4 * R, 0.4 * R, H, 50),
      lambertMap('medicine.png')
    )
  }
  return new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 50), lambert(0x619066))
}

const TEXTURE_BLOCK = {
  9: () => {
    const group = new THREE.Group()
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 2 * R), lambert(0xed7c38))
    box.castShadow = true
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), basicMap('game.png'))
    sticker.position.set(0, 0.1, R + 0.01)
    group.add(box, sticker)
    return group
  },
  10: () => {
    const group = new THREE.Group()
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 2 * R), lambert(0xfbe65e))
    box.castShadow = true
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), basicMap('emotion.png'))
    face.position.set(0, 0, R + 1.02)
    group.add(box, face)
    return group
  },
  11: () => faceBox(0xb4e842, 'green_face.png'),
  12: () => faceBox(0xf2f2f2, 'white_face.png'),
  13: () => texturedBox('money.png'),
  14: () => texturedBox('tit.png'),
  15: () => texturedBox('bag.png'),
  16: () => texturedBox('dict.png'),
  17: () => {
    const group = new THREE.Group()
    const h = H / 3
    const top = new THREE.Mesh(new THREE.BoxGeometry(2 * R, h, 2 * R), lambertMap('box_top.png'))
    const mid = new THREE.Mesh(new THREE.BoxGeometry(2 * R, h, 2 * R), lambertMap('box_middle.png'))
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(2 * R, h, 2 * R), lambertMap('box_bottom.png'))
    mid.position.y = -h
    bottom.position.y = -2 * h
    group.add(top, mid, bottom)
    return group
  },
  18: () => texturedBox('express.png'),
  19: () => {
    const group = new THREE.Group()
    const h = H / 21 * 4
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2 * R, h + 0.1, 2 * R),
      new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 })
    )
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.05 * R, H / 21 * 17, 2.05 * R),
      lambertMap('sing.png')
    )
    body.position.y = -H / 21 * 10.5
    const record = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9 * R, 0.9 * R, 0.4, 50),
      new THREE.MeshBasicMaterial({ color: 0x2c2c2c })
    )
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9 * R, 40), basicMap('record.png'))
    disc.rotation.x = -Math.PI / 2
    disc.position.y = 0.26
    record.add(disc)
    group.add(glass, body, record)
    return group
  },
  20: () => texturedBox('disk.png', 2 * R / 38 * 48),
  22: () => {
    const group = new THREE.Group()
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 2 * R), lambert(0xffffff))
    const gift = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), basicMap('gift.png'))
    gift.position.set(0, 0, R + 0.01)
    group.add(box, gift)
    return group
  },
  23: () => texturedBox('stool.png'),
  25: () => texturedBox('clock.png'),
  26: () => texturedBox('well.png'),
  27: () => {
    const group = new THREE.Group()
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H * 0.7, 50), lambertMap('golf_bottom.png'))
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H * 0.3, 50), lambertMap('golf_top.png'))
    top.position.y = H * 0.35
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), basicMap('flag.png'))
    flag.position.set(0, H * 0.7, 0)
    group.add(bottom, top, flag)
    return group
  },
  32: () => bandBox(lambert(0xeeeeee), lambert(0x9e9e9e), 3)
}

/**
 * @param {number} color
 * @param {string} face
 */
function faceBox(color, face) {
  const group = new THREE.Group()
  const box = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 2 * R), lambert(color))
  box.castShadow = true
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), basicMap(face))
  sticker.position.set(0.5, -1, R + 0.01)
  group.add(box, sticker)
  return group
}
