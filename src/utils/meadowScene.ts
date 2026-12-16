import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { prefersReducedMotion } from '@/utils/helpers'
import { preloadSpriteImage } from '@/utils/spritePreload'
import {
  getPokemonCenterPalette,
  toPixelTexture,
  type PokemonCenterBuildingTextureSet,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import type { SpriteType, ThemeMode } from '@/types'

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
export const buildVoxelTree = (
  gradientMap: THREE.Texture,
  textures: Pick<PokemonCenterTextureSet, 'treeFoliage' | 'treeTrunk'>,
  materials?: { trunk: THREE.Material; foliage: THREE.Material }
): THREE.Group => {
  const trunk = materials?.trunk ?? new THREE.MeshToonMaterial({ gradientMap, map: textures.treeTrunk })
  const foliage = materials?.foliage ?? new THREE.MeshToonMaterial({ gradientMap, map: textures.treeFoliage })
  const tree = new THREE.Group()
  addBox(tree, [0.5, 1.1, 0.5], [0, 0.55, 0], trunk)
  addBox(tree, [1.75, 0.78, 1.75], [0, 1.45, 0], foliage)
  addBox(tree, [1.35, 0.68, 1.35], [0, 2.15, 0], foliage)
  addBox(tree, [0.85, 0.52, 0.85], [0, 2.7, 0], foliage)
  return tree
}

const chamferedPrism = (
  width: number,
  depth: number,
  chamfer: number,
  height: number,
  bottomScale = 1
): THREE.BufferGeometry => {
  const w = width / 2
  const d = depth / 2
  const shape = new THREE.Shape()
  shape.moveTo(-w + chamfer, -d)
  shape.lineTo(w - chamfer, -d)
  shape.lineTo(w, -d + chamfer)
  shape.lineTo(w, d - chamfer)
  shape.lineTo(w - chamfer, d)
  shape.lineTo(-w + chamfer, d)
  shape.lineTo(-w, d - chamfer)
  shape.lineTo(-w, -d + chamfer)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  geometry.rotateX(-Math.PI / 2)
  if (bottomScale !== 1) {
    const position = geometry.attributes.position!
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > height / 2) continue
      position.setX(i, position.getX(i) * bottomScale)
      position.setZ(i, position.getZ(i) * bottomScale)
    }
    geometry.computeVertexNormals()
  }
  return geometry
}

const archPrism = (width: number, topWidth: number, height: number, depth: number): THREE.BufferGeometry => {
  const w = width / 2
  const t = topWidth / 2
  const shape = new THREE.Shape()
  shape.moveTo(-w, 0)
  shape.lineTo(w, 0)
  shape.bezierCurveTo(w, height * 0.62, t + (w - t) * 0.45, height, t, height)
  shape.lineTo(-t, height)
  shape.bezierCurveTo(-t - (w - t) * 0.45, height, -w, height * 0.62, -w, 0)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 })
  geometry.translate(0, 0, -depth / 2)
  return geometry
}

const roofWingPrism = (width: number, height: number, chamfer: number, depth: number): THREE.BufferGeometry => {
  const w = width / 2
  const shape = new THREE.Shape()
  shape.moveTo(-w, 0)
  shape.lineTo(w, 0)
  shape.lineTo(w, height - chamfer)
  shape.lineTo(w - chamfer, height)
  shape.lineTo(-w + chamfer, height)
  shape.lineTo(-w, height - chamfer)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  geometry.translate(0, 0, -depth / 2)
  return geometry
}

/** Toon-shaded 3D pixel-art Pokémon Center shaped like PixelPokemonCenter.vue, with glowing night windows */
export const buildPokemonCenter = (
  gradientMap: THREE.Texture,
  textures: PokemonCenterBuildingTextureSet,
  mode: ThemeMode
): THREE.Group => {
  const palette = getPokemonCenterPalette(mode)
  const isDark = mode === 'dark'
  const toon = (params: THREE.MeshToonMaterialParameters) => new THREE.MeshToonMaterial({ gradientMap, ...params })
  const plinth = toon({ color: palette.wallShade })
  const wall = toon({ color: palette.wall })
  const frontWall = toon({
    map: textures.frontWall,
    emissiveMap: textures.frontEmissive,
    emissive: 0xffffff,
    emissiveIntensity: isDark ? 0.9 : 0
  })
  const sideWall = toon({
    map: textures.sideWall,
    emissiveMap: textures.sideEmissive,
    emissive: 0xffffff,
    emissiveIntensity: isDark ? 0.9 : 0
  })
  const canopy = toon({ color: palette.canopy })
  const roof = toon({ map: textures.roofRibs })
  const seam = toon({ color: palette.outline })
  // A Poké Ball crest is always Poké Ball red (README: ball-trim never changes)
  const crestRed = toon({ color: readToken('ball-trim', palette.crestRed) })
  const crestWhite = toon({ color: palette.crestWhite })

  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const collect = (
    material: THREE.Material,
    geometry: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    if (rotY !== 0) geometry.rotateY(rotY)
    geometry.translate(x, y, z)
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    if (flat !== geometry) geometry.dispose()
    flat.clearGroups()
    let list = buckets.get(material)
    if (!list) {
      list = []
      buckets.set(material, list)
    }
    list.push(flat)
  }

  const wallWidth = 5
  const wallDepth = 2.8
  const wallChamfer = 0.45
  const wallBase = 0.2
  const wallHeight = 1.85
  const wallMid = wallBase + wallHeight / 2
  collect(plinth, chamferedPrism(5.3, 3.1, 0.6, wallBase), 0, 0, 0)
  collect(wall, chamferedPrism(wallWidth, wallDepth, wallChamfer, wallHeight), 0, wallBase, 0)
  collect(
    frontWall,
    new THREE.PlaneGeometry(wallWidth - wallChamfer * 2, wallHeight),
    0,
    wallMid,
    wallDepth / 2 + 0.006
  )
  const sideWidth = wallDepth - wallChamfer * 2
  const sideOffset = wallWidth / 2 + 0.006
  collect(sideWall, new THREE.PlaneGeometry(sideWidth, wallHeight), -sideOffset, wallMid, 0, -Math.PI / 2)
  collect(sideWall, new THREE.PlaneGeometry(sideWidth, wallHeight), sideOffset, wallMid, 0, Math.PI / 2)
  collect(sideWall, new THREE.PlaneGeometry(sideWidth, wallHeight), 0, wallMid, -wallDepth / 2 - 0.006, Math.PI)

  const eaveBase = 2
  const eaveHeight = 0.42
  const seamTop = eaveBase + eaveHeight + 0.06
  collect(canopy, chamferedPrism(5.7, 3.5, 0.7, eaveHeight, 0.9), 0, eaveBase, 0)
  collect(seam, chamferedPrism(5.74, 3.54, 0.7, 0.06), 0, eaveBase + eaveHeight, 0)

  const roofDepth = 3.1
  const wingHeight = 1.05
  collect(roof, roofWingPrism(5.5, wingHeight, 0.5, roofDepth), 0, seamTop, 0)
  collect(roof, archPrism(2.9, 0.9, 0.55, roofDepth), 0, seamTop + wingHeight, 0)

  const bandHeight = 0.5
  const hoodBase = seamTop + bandHeight + 0.05
  collect(canopy, chamferedPrism(4.3, 0.9, 0.25, bandHeight), 0, seamTop, 1.4)
  collect(seam, new THREE.BoxGeometry(3.04, 0.05, 0.62), 0, hoodBase - 0.025, 1.5)
  collect(canopy, archPrism(3, 1, 0.42, 0.6), 0, hoodBase, 1.5)

  const crestY = eaveBase + eaveHeight + 0.03
  const disc = (radius: number, material: THREE.Material, z: number) => {
    const geometry = new THREE.CylinderGeometry(radius, radius, 0.06, 20)
    geometry.rotateX(Math.PI / 2)
    collect(material, geometry, 0, crestY, z)
  }
  disc(0.52, seam, 1.88)
  disc(0.46, crestWhite, 1.92)
  disc(0.3, crestRed, 1.96)
  disc(0.2, seam, 1.98)
  disc(0.14, crestWhite, 2.01)

  const center = new THREE.Group()
  for (const [material, geos] of buckets.entries()) {
    const merged = geos.length === 1 ? geos[0]! : mergeGeometries(geos)
    if (merged) {
      if (geos.length > 1) geos.forEach((geo) => geo.dispose())
      center.add(new THREE.Mesh(merged, material))
    } else {
      geos.forEach((geo) => center.add(new THREE.Mesh(geo, material)))
    }
  }
  return center
}

const meadowTileImageCache = new Map<string, HTMLImageElement>()

/**
 * The DOM meadow's SVG tile (reset.scss) on a repeating pixel texture, so 3D grass matches the 2D page.
 * Decoded SVGs are cached by URL so revisits draw tufts synchronously without a flat-green flash.
 */
export const createMeadowTileTexture = (
  isAlive: () => boolean = () => true,
  onReady?: () => void
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = MEADOW_TILE_PX * 2
  canvas.height = MEADOW_TILE_PX * 2
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = readToken('surface-0', '#0d1a16')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  const texture = toPixelTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping

  const match = /url\((["'])(.*?)\1\)/.exec(readToken('meadow-ground-image', ''))
  const url = match?.[2]
  if (!ctx || !url) {
    onReady?.()
    return texture
  }

  const cached = meadowTileImageCache.get(url)
  if (cached) {
    ctx.drawImage(cached, 0, 0, canvas.width, canvas.height)
    texture.needsUpdate = true
    onReady?.()
    return texture
  }

  const img = new Image()
  img.onload = async () => {
    try {
      await img.decode?.()
    } catch {
      // SVG data URLs already finished decoding at onload in browsers without async SVG decode
    }
    meadowTileImageCache.set(url, img)
    if (!isAlive()) return
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    texture.needsUpdate = true
    onReady?.()
  }
  img.onerror = () => {
    if (isAlive()) onReady?.()
  }
  img.src = url
  return texture
}

const FOOT_SCAN_PX = 64
const FOOT_ALPHA = 20
let footScanCanvas: HTMLCanvasElement | null = null
let footScanCtx: CanvasRenderingContext2D | null = null
const footGapCache = new WeakMap<object, number>()

/** The empty share of an RGBA image below its lowest visible pixel, from 0 (feet on the edge) to 1 */
export const findFootGap = (rgba: ArrayLike<number>, width: number, height: number): number => {
  for (let row = height - 1; row >= 0; row--) {
    for (let col = 0; col < width; col++) {
      if (rgba[(row * width + col) * 4 + 3]! > FOOT_ALPHA) return (height - 1 - row) / height
    }
  }
  return 0
}

/** How much empty space a sprite image has under its feet, as a share of its height */
export const measureFootGap = (image: CanvasImageSource): number => {
  if (typeof image === 'object' && image !== null) {
    const cached = footGapCache.get(image)
    if (cached !== undefined) return cached
  }
  if (!footScanCanvas) {
    footScanCanvas = document.createElement('canvas')
    footScanCanvas.width = FOOT_SCAN_PX
    footScanCanvas.height = FOOT_SCAN_PX
    footScanCtx = footScanCanvas.getContext('2d', { willReadFrequently: true })
  }
  if (!footScanCtx) return 0
  try {
    footScanCtx.clearRect(0, 0, FOOT_SCAN_PX, FOOT_SCAN_PX)
    footScanCtx.drawImage(image, 0, 0, FOOT_SCAN_PX, FOOT_SCAN_PX)
    const gap = findFootGap(footScanCtx.getImageData(0, 0, FOOT_SCAN_PX, FOOT_SCAN_PX).data, FOOT_SCAN_PX, FOOT_SCAN_PX)
    if (typeof image === 'object' && image !== null) {
      footGapCache.set(image, gap)
    }
    return gap
  } catch {
    return 0
  }
}

/** A Pokémon sprite as a texture (pixel styles stay crisp); falls back to official artwork, else null */
export const loadSpriteTexture = async (
  id: number,
  style: SpriteType,
  isShiny = true
): Promise<THREE.Texture | null> => {
  const img = await preloadSpriteImage(id, style, isShiny)
  if (!img) return null
  const texture = new THREE.Texture(img)
  texture.colorSpace = THREE.SRGBColorSpace
  if (style === 'default') {
    texture.magFilter = THREE.NearestFilter
    texture.minFilter = THREE.NearestFilter
    texture.generateMipmaps = false
  }
  texture.needsUpdate = true
  return texture
}

/** Free every light shadow target, geometry, material and texture under `root` */
export const disposeObjectTree = (root: THREE.Object3D) => {
  root.traverse((object) => {
    if ((object as THREE.Light).isLight) {
      ;(object as THREE.Light).dispose()
      return
    }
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

const ROAMER_APPEAR_SECONDS = 0.28

const easeOutBack = (t: number): number => {
  const c = 1.6
  const x = Math.min(1, Math.max(0, t)) - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

export type Roamer = {
  sprite: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  shadow: THREE.Mesh
  position: THREE.Vector3
  goal: THREE.Vector3
  restSeconds: number
  phase: number
  size: number
  /** -1 while loading, 0..1 while springing into view, 1 once settled */
  appearProgress: number
}

/** Shared geometry, blob shadow, and 1×1 transparent placeholder texture for a scene's roamers */
export const createRoamerShadowParts = (size: number) => {
  const placeholderTexture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
  placeholderTexture.needsUpdate = true
  const geometry = new THREE.CircleGeometry(size * 0.36, 16)
  const material = new THREE.MeshBasicMaterial({
    color: readToken('meadow-outline', '#14221d'),
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  })
  const spriteGeometry = new THREE.PlaneGeometry(size, size)
  return {
    geometry,
    material,
    spriteGeometry,
    placeholderTexture,
    dispose: () => {
      geometry.dispose()
      material.dispose()
      spriteGeometry.dispose()
      placeholderTexture.dispose()
    }
  }
}

export type CreateRoamerOptions = {
  id: number
  spriteStyle: SpriteType
  isShiny?: boolean
  size: number
  phase: number
  /** A random walkable point in the parent's space */
  pickPoint: () => RoamPoint
  shadowParts: ReturnType<typeof createRoamerShadowParts>
  /** False once the scene is disposed, so a late texture is freed instead of used */
  isAlive: () => boolean
  /** Optional hook to defer reveal into a per-frame upload budget */
  onTextureReady?: (roamer: Roamer, texture: THREE.Texture) => void
}

export const placeRoamer = (roamer: Roamer, hop: number) => {
  roamer.sprite.position.set(roamer.position.x, roamer.size * 0.45 + hop, roamer.position.z)
  roamer.shadow.position.set(roamer.position.x, 0.01, roamer.position.z)
}

/** Bind a loaded texture and reveal both sprite and shadow (no shader recompile since map was bound at init) */
export const revealRoamer = (roamer: Roamer, texture: THREE.Texture, instant = false) => {
  roamer.sprite.material.map = texture
  roamer.sprite.visible = true
  roamer.shadow.visible = true
  if (instant) {
    roamer.appearProgress = 1
    roamer.sprite.scale.setScalar(1)
    roamer.shadow.scale.setScalar(1)
  } else {
    roamer.appearProgress = 0
    roamer.sprite.scale.setScalar(0.01)
    roamer.shadow.scale.setScalar(0.01)
  }
}

/** Advance a roamer's pop-in spring until it settles at full scale */
export const stepRoamerAppear = (roamer: Roamer, delta: number) => {
  if (roamer.appearProgress < 0 || roamer.appearProgress >= 1) return
  roamer.appearProgress = Math.min(1, roamer.appearProgress + delta / ROAMER_APPEAR_SECONDS)
  roamer.sprite.scale.setScalar(Math.max(0.01, easeOutBack(roamer.appearProgress)))
  roamer.shadow.scale.setScalar(Math.max(0.01, roamer.appearProgress))
}

/** A shiny sprite plane and its blob shadow, added to `parent`; both stay hidden until the texture arrives */
export const createRoamer = (parent: THREE.Object3D, options: CreateRoamerOptions): Roamer => {
  const start = options.pickPoint()
  const goal = options.pickPoint()
  const material = new THREE.MeshBasicMaterial({
    map: options.shadowParts.placeholderTexture,
    transparent: true,
    alphaTest: 0.08
  })
  const sprite = new THREE.Mesh(options.shadowParts.spriteGeometry, material)
  // HD-2D: the pixel sprite casts a real sun shadow (alphaTest cuts it to the silhouette)
  sprite.castShadow = true
  sprite.visible = false
  const shadow = new THREE.Mesh(options.shadowParts.geometry, options.shadowParts.material)
  shadow.rotation.x = -Math.PI / 2
  shadow.visible = false
  parent.add(sprite, shadow)

  const roamer: Roamer = {
    sprite,
    shadow,
    position: new THREE.Vector3(start.x, 0, start.z),
    goal: new THREE.Vector3(goal.x, 0, goal.z),
    restSeconds: Math.random() * 2,
    phase: options.phase,
    size: options.size,
    appearProgress: -1
  }
  placeRoamer(roamer, 0)

  void loadSpriteTexture(options.id, options.spriteStyle, options.isShiny ?? true).then((texture) => {
    if (!options.isAlive() || !texture) {
      texture?.dispose()
      return
    }
    if (options.onTextureReady) {
      options.onTextureReady(roamer, texture)
    } else {
      revealRoamer(roamer, texture, prefersReducedMotion())
    }
  })
  return roamer
}

const toGoal = new THREE.Vector3()

const segmentClosestDistanceToOrigin = (ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax
  const dz = bz - az
  const lenSq = dx * dx + dz * dz
  if (lenSq <= 1e-12) return Math.hypot(ax, az)
  const t = Math.min(1, Math.max(0, -(ax * dx + az * dz) / lenSq))
  return Math.hypot(ax + t * dx, az + t * dz)
}

/**
 * Walk towards the goal with little hops, rest a moment there, then pick a new goal.
 * When `minRadius > 0`, steer along a polar arc around the central circle and clamp radially so nothing clips inside.
 */
export const stepRoamer = (
  roamer: Roamer,
  delta: number,
  elapsed: number,
  speed: number,
  pickPoint: () => RoamPoint,
  minRadius = 0
) => {
  if (roamer.appearProgress < 0) return
  stepRoamerAppear(roamer, delta)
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

  const stepLen = Math.min(distance, speed * delta)
  if (
    minRadius > 0 &&
    segmentClosestDistanceToOrigin(roamer.position.x, roamer.position.z, roamer.goal.x, roamer.goal.z) < minRadius
  ) {
    const curR = Math.max(minRadius, Math.hypot(roamer.position.x, roamer.position.z))
    const goalR = Math.max(minRadius, Math.hypot(roamer.goal.x, roamer.goal.z))
    const curAngle = Math.atan2(roamer.position.z, roamer.position.x)
    const goalAngle = Math.atan2(roamer.goal.z, roamer.goal.x)
    let deltaAngle = Math.atan2(Math.sin(goalAngle - curAngle), Math.cos(goalAngle - curAngle))
    if (Math.abs(Math.abs(deltaAngle) - Math.PI) < 1e-4) {
      deltaAngle = Math.sin(roamer.phase) >= 0 ? Math.PI : -Math.PI
    }
    const absDelta = Math.abs(deltaAngle)
    const angularStep = Math.min(absDelta, stepLen / curR)
    const nextAngle = curAngle + Math.sign(deltaAngle || 1) * angularStep
    const frac = absDelta > 1e-6 ? Math.min(1, angularStep / absDelta) : 1
    const nextR = Math.max(minRadius, curR + (goalR - curR) * frac)
    roamer.position.set(Math.cos(nextAngle) * nextR, 0, Math.sin(nextAngle) * nextR)
  } else {
    roamer.position.addScaledVector(toGoal.normalize(), stepLen)
  }

  if (minRadius > 0) {
    const radius = Math.hypot(roamer.position.x, roamer.position.z)
    if (radius < minRadius) {
      if (radius <= 1e-6) {
        roamer.position.set(minRadius, 0, 0)
      } else {
        const scale = minRadius / radius
        roamer.position.x *= scale
        roamer.position.z *= scale
      }
    }
  }

  placeRoamer(roamer, Math.abs(Math.sin(elapsed * 9 + roamer.phase)) * 0.1)
}
