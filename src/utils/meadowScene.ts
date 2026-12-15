import * as THREE from 'three'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { toPixelTexture, type PokemonCenterTextureSet } from '@/utils/pokemonCenterTexture'
import type { SpriteType } from '@/types'

// Shared building blocks for the three.js meadow scenes (long-press inspect, Home shiny garden, Games rooms).
// Colours come from the live CSS tokens, so Dark/Light and the game colour apply.

/** The DOM meadow tile is 64 CSS px (meadow-ground mixin) */
export const MEADOW_TILE_PX = 64

/** A design token's current value, e.g. readToken('accent') */
export const readToken = (name: string, fallback: string): string => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
  return value || fallback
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

// ******************************
// ROAMERS: shiny sprites that wander, rest and hop (Home garden, Games rooms)
// ******************************
export type RoamPoint = { x: number; z: number }

export type Roamer = {
  sprite: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  shadow: THREE.Mesh
  position: THREE.Vector3
  goal: THREE.Vector3
  restSeconds: number
  phase: number
  size: number
}

/** A soft round blob shadow, shared by a scene's roamers */
export const createRoamerShadowParts = (size: number) => ({
  geometry: new THREE.CircleGeometry(size * 0.36, 16),
  material: new THREE.MeshBasicMaterial({
    color: readToken('meadow-outline', '#0b1a16'),
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  })
})

export type CreateRoamerOptions = {
  id: number
  spriteStyle: SpriteType
  size: number
  phase: number
  /** A random walkable point in the parent's space */
  pickPoint: () => RoamPoint
  shadowParts: ReturnType<typeof createRoamerShadowParts>
  /** False once the scene is disposed, so a late texture is freed instead of used */
  isAlive: () => boolean
  onTextureLoaded?: () => void
}

export const placeRoamer = (roamer: Roamer, hop: number) => {
  roamer.sprite.position.set(roamer.position.x, roamer.size * 0.45 + hop, roamer.position.z)
  roamer.shadow.position.set(roamer.position.x, 0.01, roamer.position.z)
}

/** A shiny sprite plane and its blob shadow, added to `parent`; it shows once its texture loads */
export const createRoamer = (parent: THREE.Object3D, options: CreateRoamerOptions): Roamer => {
  const start = options.pickPoint()
  const goal = options.pickPoint()
  const material = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.08 })
  const sprite = new THREE.Mesh(new THREE.PlaneGeometry(options.size, options.size), material)
  // HD-2D: the pixel sprite casts a real sun shadow (alphaTest cuts it to the silhouette)
  sprite.castShadow = true
  sprite.visible = false
  const shadow = new THREE.Mesh(options.shadowParts.geometry, options.shadowParts.material)
  shadow.rotation.x = -Math.PI / 2
  parent.add(sprite, shadow)

  const roamer: Roamer = {
    sprite,
    shadow,
    position: new THREE.Vector3(start.x, 0, start.z),
    goal: new THREE.Vector3(goal.x, 0, goal.z),
    restSeconds: Math.random() * 2,
    phase: options.phase,
    size: options.size
  }
  placeRoamer(roamer, 0)

  void loadSpriteTexture(options.id, options.spriteStyle).then((texture) => {
    if (!options.isAlive() || !texture) {
      texture?.dispose()
      return
    }
    material.map = texture
    material.needsUpdate = true
    sprite.visible = true
    options.onTextureLoaded?.()
  })
  return roamer
}

const toGoal = new THREE.Vector3()

/** Walk towards the goal with little hops, rest a moment there, then pick a new goal */
export const stepRoamer = (
  roamer: Roamer,
  delta: number,
  elapsed: number,
  speed: number,
  pickPoint: () => RoamPoint
) => {
  if (roamer.restSeconds > 0) {
    roamer.restSeconds -= delta
    placeRoamer(roamer, 0)
    return
  }
  toGoal.copy(roamer.goal).sub(roamer.position)
  const distance = toGoal.length()
  if (distance < 0.05) {
    const next = pickPoint()
    roamer.goal.set(next.x, 0, next.z)
    roamer.restSeconds = 1 + Math.random() * 2.5
    return
  }
  roamer.position.addScaledVector(toGoal.normalize(), Math.min(distance, speed * delta))
  placeRoamer(roamer, Math.abs(Math.sin(elapsed * 9 + roamer.phase)) * 0.1)
}
