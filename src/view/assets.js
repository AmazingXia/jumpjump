import * as THREE from '/node_modules/three/build/three.module.js'

const loader = new THREE.TextureLoader()
const cache = new Map()

/**
 * @param {string} path res 下相对路径，如 head.png
 * @returns {THREE.Texture}
 */
export function loadTexture(path) {
  const key = path.startsWith('/') ? path : `/res/${path}`
  if (cache.has(key)) return cache.get(key)
  const texture = loader.load(key)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  cache.set(key, texture)
  return texture
}

/**
 * @param {string} path
 * @param {object} [opts]
 */
export function basicMap(path, opts = {}) {
  return new THREE.MeshBasicMaterial({
    map: loadTexture(path),
    transparent: opts.transparent !== false,
    alphaTest: opts.alphaTest ?? 0.01,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true
  })
}

/**
 * @param {string} path
 * @param {object} [opts]
 */
export function lambertMap(path, opts = {}) {
  return new THREE.MeshLambertMaterial({
    map: loadTexture(path),
    transparent: Boolean(opts.transparent),
    alphaTest: opts.alphaTest ?? 0,
    side: opts.side ?? THREE.FrontSide
  })
}
