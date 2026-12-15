import * as THREE from 'three'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { toPixelTexture, type PokemonCenterTextureSet } from '@/utils/pokemonCenterTexture'
import type { SpriteType } from '@/types'

// Shared building blocks for the three.js meadow scenes (long-press inspect, Home shiny garden).
// Colours come from the live CSS tokens, so Dark/Light and the game colour apply.

/** The DOM meadow tile is 64 CSS px (meadow-ground mixin) */
export const MEADOW_TILE_PX = 64

/** A design token's current value, e.g. readToken('accent') */
export const readToken = (name: string, fallback: string): string => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
  return value || fallback
}

export const isWebGLAvailable = (): boolean => {
  try {
    const canvas = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')))
  } catch {
    return false
  }
}

export const addBox = (
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  material: THREE.Material | THREE.Material[]
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
  mesh.position.set(...pos)
  parent.add(mesh)
  return mesh
}

/** A tiered pixel tree, matching the 2D meadow's trees */
export const buildVoxelTree = (gradientMap: THREE.Texture, textures: PokemonCenterTextureSet): THREE.Group => {
  const trunk = new THREE.MeshToonMaterial({ gradientMap, map: textures.treeTrunk })
  const foliage = new THREE.MeshToonMaterial({ gradientMap, map: textures.treeFoliage })
  const tree = new THREE.Group()
  addBox(tree, [0.5, 1.1, 0.5], [0, 0.55, 0], trunk)
  addBox(tree, [1.75, 0.78, 1.75], [0, 1.45, 0], foliage)
  addBox(tree, [1.35, 0.68, 1.35], [0, 2.15, 0], foliage)
  addBox(tree, [0.85, 0.52, 0.85], [0, 2.7, 0], foliage)
  return tree
}

/**
 * The DOM meadow's SVG tile (reset.scss) on a repeating pixel texture, so 3D grass matches the 2D page.
 * The texture starts as plain `surface-0` and the tufts appear once the SVG decodes.
 */
export const createMeadowTileTexture = (isAlive: () => boolean = () => true): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = MEADOW_TILE_PX * 2
  canvas.height = MEADOW_TILE_PX * 2
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = readToken('surface-0', '#122922')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  const texture = toPixelTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping

  const match = /url\((["'])(.*?)\1\)/.exec(readToken('meadow-ground-image', ''))
  if (ctx && match?.[2]) {
    const img = new Image()
    img.onload = () => {
      if (!isAlive()) return
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      texture.needsUpdate = true
    }
    img.src = match[2]
  }
  return texture
}

/** A shiny sprite as a texture (pixel styles stay crisp); falls back to official artwork, else null */
export const loadSpriteTexture = (id: number, style: SpriteType): Promise<THREE.Texture | null> =>
  new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => {
      const texture = new THREE.Texture(img)
      texture.colorSpace = THREE.SRGBColorSpace
      if (style === 'default' || style === 'showdown') {
        texture.magFilter = THREE.NearestFilter
        texture.minFilter = THREE.NearestFilter
        texture.generateMipmaps = false
      }
      texture.needsUpdate = true
      resolve(texture)
    }
    img.onerror = () => {
      if (style === 'artwork') resolve(null)
      else loadSpriteTexture(id, 'artwork').then(resolve)
    }
    img.src = getPokemonSpriteUrl(id, style)
  })

/** Free every geometry, material and texture under `root` */
export const disposeObjectTree = (root: THREE.Object3D) => {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if ((value as THREE.Texture | null)?.isTexture) (value as THREE.Texture).dispose()
      })
      material.dispose()
    })
  })
}

/** Stop, free and detach a renderer, releasing its WebGL context right away */
export const disposeRenderer = (renderer: THREE.WebGLRenderer) => {
  renderer.setAnimationLoop(null)
  renderer.dispose()
  renderer.forceContextLoss()
  renderer.domElement.remove()
}
