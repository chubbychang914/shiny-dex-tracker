import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GARDEN_MAX_ROAMERS } from '@/constants/referenceData'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import {
  createCobbleTileTexture,
  createLushGrassTileTexture,
  createPokemonCenterTextureSet,
  createToonGradientMap,
  getPokemonCenterPalette,
  type PokemonCenterPalette,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import {
  buildPokemonCenter,
  createRoamer,
  createRoamerShadowParts,
  disposeObjectTree,
  disposeRenderer,
  placeRoamer,
  readToken,
  revealRoamer,
  stepRoamer,
  type Roamer
} from '@/utils/meadowScene'
import { addHd2dLights, castShadows, createHd2dPipeline, type Hd2dPipeline } from '@/utils/hd2dScene'
import type { InspectOriginRect } from '@/stores/pokemonInspect'
import type { SpriteType, ThemeMode } from '@/types'

// ******************************
// CONSTANTS & PURE HELPERS
// ******************************
export const ISLAND_RADIUS = 8.0
export const CURB_OUTER_RADIUS = ISLAND_RADIUS + 0.38
/** Walkable meadow ring clear of the central courtyard & Pokémon Center */
export const ROAM_MIN_RADIUS = 3.5
export const ROAM_MAX_RADIUS = ISLAND_RADIUS - 1.55
export const FENCE_RADIUS = 7.35
export const FENCE_POST_COUNT = 20
export const GATE_ANGLE = Math.PI / 2
const COURTYARD_RADIUS = 2.65
const CENTER_SCALE = 0.66
const ROAMER_SIZE = 1.85
export const ROAMER_MIN_SPACING = 2.0
const ROAM_SPEED = 0.65
const FOV = 36
const MIN_DIST = 15
const MAX_DIST = 32
const INITIAL_DIST = 23.8
const MAX_HORIZONTAL_FILL = 0.955
const INITIAL_YAW = 0.22
const PITCH = 0.56
const TAP_MAX_MOVE_PX = 8
const TAP_INSPECT_DELAY_MS = 180
const TAP_HOP_SECONDS = 0.42
const SPARKLE_LIFE_SECONDS = 0.44

export type FencePostSpec = {
  x: number
  z: number
  angle: number
  isGatePillar: boolean
}

export type FenceSegmentSpec = {
  start: FencePostSpec
  end: FencePostSpec
  midX: number
  midZ: number
  length: number
  rotationY: number
}

export type FenceLayout = {
  posts: FencePostSpec[]
  segments: FenceSegmentSpec[]
  gate: {
    leftPillar: FencePostSpec
    rightPillar: FencePostSpec
    span: number
    angle: number
  }
}

/** A point on the town square's walkable ring, from two numbers in [0, 1) */
export const pickRoamPoint = (u: number, v: number): { x: number; z: number } => {
  const angle = u * Math.PI * 2
  // sqrt spreads points evenly over the ring's area instead of bunching near the courtyard
  const radius = Math.sqrt(
    ROAM_MIN_RADIUS * ROAM_MIN_RADIUS + v * (ROAM_MAX_RADIUS * ROAM_MAX_RADIUS - ROAM_MIN_RADIUS * ROAM_MIN_RADIUS)
  )
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
}

/** Circular fence posts, connecting bays, and front gate pillars around the meadow perimeter */
export const getFenceLayout = (): FenceLayout => {
  const posts: FencePostSpec[] = []
  for (let i = 0; i < FENCE_POST_COUNT; i++) {
    const angle = GATE_ANGLE + ((i + 0.5) / FENCE_POST_COUNT) * Math.PI * 2
    posts.push({
      x: Math.cos(angle) * FENCE_RADIUS,
      z: Math.sin(angle) * FENCE_RADIUS,
      angle,
      isGatePillar: i === 0 || i === FENCE_POST_COUNT - 1
    })
  }

  const segments: FenceSegmentSpec[] = []
  for (let i = 0; i < posts.length - 1; i++) {
    const start = posts[i]!
    const end = posts[i + 1]!
    const dx = end.x - start.x
    const dz = end.z - start.z
    segments.push({
      start,
      end,
      midX: (start.x + end.x) * 0.5,
      midZ: (start.z + end.z) * 0.5,
      length: Math.hypot(dx, dz),
      rotationY: Math.atan2(-dz, dx)
    })
  }

  const leftPillar = posts[0]!
  const rightPillar = posts[posts.length - 1]!
  const span = Math.hypot(rightPillar.x - leftPillar.x, rightPillar.z - leftPillar.z)

  return {
    posts,
    segments,
    gate: { leftPillar, rightPillar, span, angle: GATE_ANGLE }
  }
}

/** Keep a ground position inside the walkable meadow ring */
export const clampToRoamRing = (pos: { x: number; z: number }): void => {
  const radius = Math.hypot(pos.x, pos.z)
  if (radius <= 1e-6) {
    pos.x = ROAM_MIN_RADIUS
    pos.z = 0
    return
  }
  if (radius < ROAM_MIN_RADIUS || radius > ROAM_MAX_RADIUS) {
    const clamped = Math.min(ROAM_MAX_RADIUS, Math.max(ROAM_MIN_RADIUS, radius))
    const scale = clamped / radius
    pos.x *= scale
    pos.z *= scale
  }
}

/** Push overlapping roamers apart in-place while keeping every position inside the walkable ring */
export const separateRoamers = (
  positions: { x: number; z: number }[],
  minSpacing = ROAMER_MIN_SPACING,
  iterations = 8
): void => {
  const minSpacingSq = minSpacing * minSpacing
  for (let iter = 0; iter < iterations; iter++) {
    let anyOverlap = false
    for (let i = 0; i < positions.length; i++) {
      const a = positions[i]!
      for (let j = i + 1; j < positions.length; j++) {
        const b = positions[j]!
        const dx = b.x - a.x
        const dz = b.z - a.z
        const distSq = dx * dx + dz * dz
        if (distSq >= minSpacingSq) continue

        anyOverlap = true
        let nx: number
        let nz: number
        let overlap: number
        if (distSq <= 1e-12) {
          const angle = i * 2.39996 + j
          nx = Math.cos(angle)
          nz = Math.sin(angle)
          overlap = minSpacing
        } else {
          const dist = Math.sqrt(distSq)
          nx = dx / dist
          nz = dz / dist
          overlap = minSpacing - dist
        }

        const halfPush = overlap * 0.5
        a.x -= nx * halfPush
        a.z -= nz * halfPush
        b.x += nx * halfPush
        b.z += nz * halfPush
        clampToRoamRing(a)
        clampToRoamRing(b)
      }
    }
    if (!anyOverlap) break
  }
}

export const clampGardenDistance = (distance: number): number => Math.min(MAX_DIST, Math.max(MIN_DIST, distance))

/** Fit the outer curb within narrow/square viewports so the island never clips horizontally */
export const fitGardenDistance = (aspect: number): number => {
  const safeAspect = Math.max(0.5, aspect)
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const minHorizDist = CURB_OUTER_RADIUS / (MAX_HORIZONTAL_FILL * safeAspect * tanHalfFov * 1.02)
  return clampGardenDistance(Math.max(INITIAL_DIST, minHorizDist))
}

// ******************************
// TYPES
// ******************************
export type ShinyGardenOptions = {
  containerRef: Ref<HTMLElement | null>
  /** Caught shinies to roam the meadow (at most GARDEN_MAX_ROAMERS); fixed for the life of the scene */
  roamerIds: readonly number[]
  spriteStyle: SpriteType
  isShiny?: boolean
  mode: ThemeMode
  /** Called when the user taps a roaming shiny, passing its screen-space quad for Inspect */
  onPick?: (pokemonId: number, originRect: InspectOriginRect) => void
  /** Pauses rendering while another overlay (like Inspect) covers the garden */
  paused?: Ref<boolean>
}

type SparkleParticle = {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  life: number
}

type AmbientMote = {
  mesh: THREE.Mesh
  angle: number
  radius: number
  baseY: number
  speed: number
  phase: number
}

// ******************************
// COMPOSABLE
// ******************************
export const useShinyGardenScene = (options: ShinyGardenOptions) => {
  const isWebGLSupported = ref(isWebGLAvailable())
  const isReady = ref(false)
  const isReducedMotion = prefersReducedMotion()
  const maxUploadsPerFrame = options.spriteStyle === 'home' || options.spriteStyle === 'artwork' ? 1 : 2

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let timer: THREE.Timer | null = null
  let resizeObserver: ResizeObserver | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let centerTextures: PokemonCenterTextureSet | null = null
  let grassTexture: THREE.CanvasTexture | null = null
  let roamerParts: ReturnType<typeof createRoamerShadowParts> | null = null
  let sparkleGeo: THREE.BoxGeometry | null = null
  let sparkleMat: THREE.MeshBasicMaterial | null = null
  let moteGeo: THREE.BoxGeometry | null = null
  let moteMat: THREE.MeshBasicMaterial | null = null
  let hd2d: Hd2dPipeline | null = null
  let readyFallbackTimer: ReturnType<typeof setTimeout> | null = null
  let pickTimer: ReturnType<typeof setTimeout> | null = null
  let isDisposed = false
  let isOnScreen = true

  const roamers: Roamer[] = []
  const roamerPositions: THREE.Vector3[] = []
  const boostUntil = new Map<Roamer, number>()
  const pendingReveals: { roamer: Roamer; texture: THREE.Texture }[] = []
  const sparkles: SparkleParticle[] = []
  const motes: AmbientMote[] = []

  let yaw = INITIAL_YAW
  let targetYaw = INITIAL_YAW
  let dist = INITIAL_DIST
  let targetDist = INITIAL_DIST
  let hasUserZoomed = false
  const pointers = new Map<number, { x: number; y: number }>()
  let pinchStartDistance = 0
  let pinchStartDist = 0
  let tapPointerId: number | null = null
  let tapStart = { x: 0, y: 0 }
  let tapMaxMove = 0
  let hadPinch = false

  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

  // ******************************
  // BUILDERS
  // ******************************
  const toonOf = (gradientMap: THREE.Texture, params: THREE.MeshToonMaterialParameters) =>
    new THREE.MeshToonMaterial({ gradientMap, ...params })

  const mergeNormalized = (geometries: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const parts = geometries.map((geometry) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry
      if (flat !== geometry) geometry.dispose()
      flat.clearGroups()
      return flat
    })
    const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts)
    if (merged) {
      if (parts.length > 1) parts.forEach((part) => part.dispose())
      return merged
    }
    return parts[0]!
  }

  const courtyardStoneColor = (): THREE.Color => new THREE.Color(options.mode === 'dark' ? '#d6dcd0' : '#efe5d1')

  /** Lush circular pixel-grass island framed by an earthy dirt cutaway rim */
  const buildTownBase = (gradientMap: THREE.Texture, grass: THREE.CanvasTexture, palette: PokemonCenterPalette) => {
    const base = new THREE.Group()
    grass.repeat.set(ISLAND_RADIUS, ISLAND_RADIUS)

    const overhangColor = options.mode === 'dark' ? '#2a632f' : '#3e823b'
    const grassSideMat = toonOf(gradientMap, { color: overhangColor })
    const turf = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS + 0.08, 0.16, 48), [
      grassSideMat,
      toonOf(gradientMap, { map: grass }),
      grassSideMat
    ])
    turf.position.y = -0.08
    base.add(turf)

    const dirtRim = new THREE.Mesh(
      new THREE.CylinderGeometry(ISLAND_RADIUS + 0.04, CURB_OUTER_RADIUS, 0.42, 48),
      toonOf(gradientMap, { color: palette.trunk })
    )
    dirtRim.position.y = -0.35
    base.add(dirtRim)

    const soilLip = new THREE.Mesh(
      new THREE.CylinderGeometry(CURB_OUTER_RADIUS - 0.02, CURB_OUTER_RADIUS - 0.16, 0.12, 48),
      toonOf(gradientMap, { color: palette.trunkDark })
    )
    soilLip.position.y = -0.6
    base.add(soilLip)

    return base
  }

  /** Warm pale stone courtyard dais and compact 3D Pokémon Center in the middle */
  const buildCourtyard = (gradientMap: THREE.Texture, textures: PokemonCenterTextureSet, daisColor: THREE.Color) => {
    const group = new THREE.Group()

    const daisTexture = createCobbleTileTexture(daisColor)
    daisTexture.repeat.set(COURTYARD_RADIUS * 2, COURTYARD_RADIUS * 2)
    const daisSideMat = toonOf(gradientMap, {
      color: daisColor.clone().multiplyScalar(options.mode === 'dark' ? 0.72 : 0.76)
    })
    const daisTopMat = toonOf(gradientMap, { map: daisTexture })
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(COURTYARD_RADIUS, COURTYARD_RADIUS + 0.04, 0.05, 40), [
      daisSideMat,
      daisTopMat,
      daisSideMat
    ])
    plaza.position.y = 0.025
    group.add(plaza)

    const center = buildPokemonCenter(gradientMap, textures, options.mode)
    center.scale.setScalar(CENTER_SCALE)
    center.position.set(0, 0.05, -0.14)
    castShadows(center)
    group.add(center)

    return group
  }

  /** Low cream-white Day Care split-rail fence with open double ranch gate and Poké Ball finials */
  const buildGardenFence = (gradientMap: THREE.Texture, palette: PokemonCenterPalette): THREE.Group => {
    const fenceGroup = new THREE.Group()
    const isDark = options.mode === 'dark'

    const railColor = isDark ? '#d9d4c7' : '#f4efe3'
    const trimColor = isDark ? '#a8a293' : '#cfc6b4'
    const darkColor = isDark ? '#24332e' : '#364540'
    const ballRedColor = readToken('ball-trim', palette.crestRed)

    const railGeos: THREE.BufferGeometry[] = []
    const trimGeos: THREE.BufferGeometry[] = []
    const darkGeos: THREE.BufferGeometry[] = []
    const ballRedGeos: THREE.BufferGeometry[] = []

    const layout = getFenceLayout()

    for (const post of layout.posts) {
      if (post.isGatePillar) continue
      const shaft = new THREE.BoxGeometry(0.18, 0.64, 0.18)
      shaft.rotateY(-post.angle)
      shaft.translate(post.x, 0.32, post.z)
      railGeos.push(shaft)

      const cap = new THREE.BoxGeometry(0.22, 0.06, 0.22)
      cap.rotateY(-post.angle)
      cap.translate(post.x, 0.67, post.z)
      trimGeos.push(cap)
    }

    for (const seg of layout.segments) {
      for (const railY of [0.23, 0.49]) {
        const rail = new THREE.BoxGeometry(seg.length, 0.085, 0.07)
        rail.rotateY(seg.rotationY)
        rail.translate(seg.midX, railY, seg.midZ)
        railGeos.push(rail)
      }
    }

    for (const pillar of [layout.gate.leftPillar, layout.gate.rightPillar]) {
      const plinth = new THREE.BoxGeometry(0.36, 0.12, 0.36)
      plinth.translate(pillar.x, 0.06, pillar.z)
      trimGeos.push(plinth)

      const shaft = new THREE.BoxGeometry(0.26, 0.84, 0.26)
      shaft.translate(pillar.x, 0.54, pillar.z)
      railGeos.push(shaft)

      const cap = new THREE.BoxGeometry(0.32, 0.07, 0.32)
      cap.translate(pillar.x, 0.995, pillar.z)
      trimGeos.push(cap)

      // Miniature Poké Ball finial atop each gate pillar
      const lowerHalf = new THREE.BoxGeometry(0.24, 0.09, 0.24)
      lowerHalf.translate(pillar.x, 1.075, pillar.z)
      railGeos.push(lowerHalf)

      const centerBand = new THREE.BoxGeometry(0.26, 0.05, 0.26)
      centerBand.translate(pillar.x, 1.145, pillar.z)
      darkGeos.push(centerBand)

      const upperHalf = new THREE.BoxGeometry(0.24, 0.09, 0.24)
      upperHalf.translate(pillar.x, 1.215, pillar.z)
      ballRedGeos.push(upperHalf)

      const buttonPip = new THREE.BoxGeometry(0.08, 0.08, 0.04)
      buttonPip.translate(pillar.x, 1.145, pillar.z + 0.13)
      railGeos.push(buttonPip)
    }

    const hingeInset = 0.13
    const leafWidth = 1.0

    const addGateLeaf = (side: -1 | 1) => {
      const pillar = side < 0 ? layout.gate.leftPillar : layout.gate.rightPillar
      const hingeX = pillar.x - side * hingeInset
      const hingeZ = pillar.z
      const dir = -side

      const placeLocal = (
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        bucket: THREE.BufferGeometry[]
      ) => {
        geo.translate(hingeX + lx * dir, ly, hingeZ + lz)
        bucket.push(geo)
      }

      placeLocal(new THREE.BoxGeometry(0.09, 0.66, 0.08), 0.045, 0.41, 0, railGeos)
      placeLocal(new THREE.BoxGeometry(0.09, 0.78, 0.08), leafWidth - 0.045, 0.47, 0, railGeos)
      placeLocal(new THREE.BoxGeometry(leafWidth - 0.08, 0.085, 0.07), leafWidth * 0.5, 0.22, 0, railGeos)
      placeLocal(new THREE.BoxGeometry(leafWidth - 0.08, 0.085, 0.07), leafWidth * 0.5, 0.64, 0, railGeos)

      const brace = new THREE.BoxGeometry(0.84, 0.07, 0.055)
      brace.rotateZ(dir * 0.44)
      placeLocal(brace, leafWidth * 0.5, 0.43, 0.005, trimGeos)

      for (const strapY of [0.22, 0.64]) {
        placeLocal(new THREE.BoxGeometry(0.16, 0.05, 0.1), 0.07, strapY, 0, darkGeos)
      }
      placeLocal(new THREE.BoxGeometry(0.06, 0.1, 0.11), leafWidth - 0.09, 0.48, 0, darkGeos)
    }

    addGateLeaf(-1)
    addGateLeaf(1)

    const addMergedBucket = (geos: THREE.BufferGeometry[], color: THREE.ColorRepresentation) => {
      if (!geos.length) return
      const mesh = new THREE.Mesh(mergeNormalized(geos), toonOf(gradientMap, { color }))
      mesh.castShadow = true
      mesh.receiveShadow = true
      fenceGroup.add(mesh)
    }

    addMergedBucket(railGeos, railColor)
    addMergedBucket(trimGeos, trimColor)
    addMergedBucket(darkGeos, darkColor)
    addMergedBucket(ballRedGeos, ballRedColor)

    return fenceGroup
  }

  /** Nature props: front stepping-stone walkway through the gate and wildflower tufts inside the fence */
  const buildMeadowProps = (gradientMap: THREE.Texture, palette: PokemonCenterPalette, daisColor: THREE.Color) => {
    const props = new THREE.Group()
    const stoneMat = toonOf(gradientMap, { color: daisColor })

    // Stepping stones leading from the Pokémon Center courtyard out through the front gate
    const stones: [number, number, number, number][] = [
      [-0.12, 3.38, 0.78, 0.46],
      [0.06, 4.2, 0.72, 0.44],
      [-0.08, 5.02, 0.76, 0.46],
      [0.05, 5.84, 0.74, 0.44],
      [0.0, 6.64, 0.84, 0.46],
      [0.0, 7.3, 1.12, 0.44]
    ]
    const stoneGeos = stones.map(([x, z, w, d]) => {
      const geo = new THREE.BoxGeometry(w, 0.045, d)
      geo.translate(x, 0.0225, z)
      return geo
    })
    const steppingStones = new THREE.Mesh(mergeNormalized(stoneGeos), stoneMat)
    steppingStones.receiveShadow = true
    props.add(steppingStones)

    // Wildflower tufts tucked neatly inside the fence perimeter away from the front gate
    const flowerSpots: [number, number][] = [
      [-5.6, -3.8],
      [-4.4, 5.2],
      [2.4, -6.3],
      [4.4, 5.2],
      [6.55, -1.6],
      [-6.55, 1.4]
    ]
    const flowerByColor = new Map<string, THREE.BufferGeometry[]>()
    const flowerPalette = ['#ff9494', '#f5c451', '#7fe6dc', palette.grassDotA]
    flowerSpots.forEach(([fx, fz], idx) => {
      const offsets: [number, number][] = [
        [0, 0],
        [0.24, -0.14]
      ]
      offsets.forEach(([ox, oz], sub) => {
        const bloom = new THREE.BoxGeometry(0.18, 0.1, 0.18)
        bloom.translate(fx + ox, 0.05, fz + oz)
        const color = flowerPalette[(idx + sub) % flowerPalette.length]!
        const bucket = flowerByColor.get(color) ?? []
        bucket.push(bloom)
        flowerByColor.set(color, bucket)
      })
    })
    for (const [color, geos] of flowerByColor.entries()) {
      const tuft = new THREE.Mesh(mergeNormalized(geos), toonOf(gradientMap, { color }))
      tuft.castShadow = true
      tuft.receiveShadow = true
      props.add(tuft)
    }

    return props
  }

  const buildAmbientMotes = (palette: PokemonCenterPalette) => {
    if (!scene || isReducedMotion) return
    moteGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09)
    moteMat = new THREE.MeshBasicMaterial({
      color: options.mode === 'dark' ? palette.emissiveBright : palette.grassDotA
    })
    for (let i = 0; i < 7; i++) {
      const mesh = new THREE.Mesh(moteGeo, moteMat)
      const angle = (i / 7) * Math.PI * 2
      const radius = 2.4 + (i % 4) * 1.35
      const baseY = 0.75 + (i % 3) * 0.55
      mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius)
      scene.add(mesh)
      motes.push({
        mesh,
        angle,
        radius,
        baseY,
        speed: 0.16 + (i % 3) * 0.07,
        phase: i * 1.3
      })
    }
  }

  const pickGardenPoint = () => {
    const minSpacingSq = ROAMER_MIN_SPACING * ROAMER_MIN_SPACING
    let bestPoint = pickRoamPoint(Math.random(), Math.random())
    let bestMinDistSq = -1

    for (let attempt = 0; attempt < 16; attempt++) {
      const candidate = attempt === 0 ? bestPoint : pickRoamPoint(Math.random(), Math.random())
      let minDistSq = Infinity
      for (const other of roamers) {
        const dPosSq = (candidate.x - other.position.x) ** 2 + (candidate.z - other.position.z) ** 2
        const dGoalSq = (candidate.x - other.goal.x) ** 2 + (candidate.z - other.goal.z) ** 2
        if (dPosSq < minDistSq) minDistSq = dPosSq
        if (dGoalSq < minDistSq) minDistSq = dGoalSq
      }
      if (minDistSq >= minSpacingSq) return candidate
      if (minDistSq > bestMinDistSq) {
        bestMinDistSq = minDistSq
        bestPoint = candidate
      }
    }
    return bestPoint
  }

  const flushPendingReveals = (limit: number) => {
    let uploaded = 0
    while (uploaded < limit && pendingReveals.length > 0) {
      const next = pendingReveals.shift()!
      renderer?.initTexture(next.texture)
      revealRoamer(next.roamer, next.texture, isReducedMotion)
      uploaded += 1
    }
  }

  const buildRoamers = () => {
    if (!scene) return
    roamerParts = createRoamerShadowParts(ROAMER_SIZE)
    options.roamerIds.slice(0, GARDEN_MAX_ROAMERS).forEach((id, idx) => {
      const roamer = createRoamer(scene!, {
        id,
        spriteStyle: options.spriteStyle,
        isShiny: options.isShiny,
        size: ROAMER_SIZE,
        phase: idx * 1.7,
        pickPoint: pickGardenPoint,
        shadowParts: roamerParts!,
        isAlive: () => !isDisposed,
        onTextureReady: (readyRoamer, texture) => {
          pendingReveals.push({ roamer: readyRoamer, texture })
          if (isReducedMotion) {
            flushPendingReveals(Infinity)
            renderFrame()
          }
        }
      })
      roamer.sprite.userData.pokemonId = id
      roamers.push(roamer)
      roamerPositions.push(roamer.position)
    })
    separateRoamers(roamerPositions, ROAMER_MIN_SPACING, 16)
    for (const roamer of roamers) {
      placeRoamer(roamer, 0)
    }
  }

  const spawnSparkleBurst = (origin: THREE.Vector3) => {
    if (!scene || isReducedMotion) return
    if (!sparkleGeo) sparkleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16)
    if (!sparkleMat) sparkleMat = new THREE.MeshBasicMaterial({ color: readToken('shiny', '#f5c451') })

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.3
      const mesh = new THREE.Mesh(sparkleGeo, sparkleMat)
      mesh.position.copy(origin)
      scene.add(mesh)
      sparkles.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(angle) * 1.7, 1.6 + (i % 2) * 0.45, Math.sin(angle) * 1.7),
        life: SPARKLE_LIFE_SECONDS
      })
    }
  }

  const projectSpriteRect = (sprite: THREE.Mesh): InspectOriginRect | null => {
    if (!camera || !renderer) return null
    const rect = renderer.domElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null

    const half = (ROAMER_SIZE / 2) * sprite.scale.x
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(half)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(half)
    const corners = [
      sprite.position.clone().sub(right).add(up),
      sprite.position.clone().add(right).add(up),
      sprite.position.clone().sub(right).sub(up),
      sprite.position.clone().add(right).sub(up)
    ]

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const corner of corners) {
      corner.project(camera)
      const sx = rect.left + (corner.x + 1) * 0.5 * rect.width
      const sy = rect.top + (1 - corner.y) * 0.5 * rect.height
      minX = Math.min(minX, sx)
      minY = Math.min(minY, sy)
      maxX = Math.max(maxX, sx)
      maxY = Math.max(maxY, sy)
    }

    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY)
    }
  }

  const buildScene = () => {
    const container = options.containerRef.value
    if (!container) return
    const width = container.clientWidth || 360
    const height = container.clientHeight || 300

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' })
    } catch {
      isWebGLSupported.value = false
      isReady.value = true
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    // Transparent: the town square sits cleanly on the page's tufted meadow
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    container.appendChild(renderer.domElement)

    const initialDist = fitGardenDistance(width / height)
    dist = initialDist
    targetDist = initialDist

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 90)
    // HD-2D (README): tilt-shift lens and warm grade; the canvas is see-through, so no bloom or vignette
    hd2d = createHd2dPipeline(renderer, scene, camera, {
      width,
      height,
      mode: options.mode,
      isOpaque: false,
      blurPx: 1.5
    })
    addHd2dLights(renderer, scene, options.mode, ISLAND_RADIUS + 1.5)

    const gradientMap = createToonGradientMap()
    const palette = getPokemonCenterPalette(options.mode)
    centerTextures = createPokemonCenterTextureSet(options.mode)
    grassTexture = createLushGrassTileTexture(options.mode)
    const daisColor = courtyardStoneColor()

    const townBase = buildTownBase(gradientMap, grassTexture, palette)
    const courtyard = buildCourtyard(gradientMap, centerTextures, daisColor)
    const gardenFence = buildGardenFence(gradientMap, palette)
    const meadowProps = buildMeadowProps(gradientMap, palette, daisColor)

    castShadows(townBase)
    courtyard.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.receiveShadow = true
    })

    scene.add(townBase, courtyard, gardenFence, meadowProps)
    buildAmbientMotes(palette)
    buildRoamers()

    timer = new THREE.Timer()
    timer.connect(document)

    // Pre-compile color & alpha-tested shadow shaders before any shiny texture arrives
    const probeRoamer = roamers[0]
    const hideProbeAfterWarmup = Boolean(probeRoamer && probeRoamer.appearProgress < 0)
    if (hideProbeAfterWarmup) probeRoamer!.sprite.visible = true
    renderer.compile(scene, camera)
    renderFrame()
    if (hideProbeAfterWarmup && probeRoamer!.appearProgress < 0) probeRoamer!.sprite.visible = false

    isReady.value = true
    syncLoop()

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(([entry]) => {
        if (!entry || !renderer || !camera) return
        const { width: w, height: h } = entry.contentRect
        if (w <= 0 || h <= 0) return
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
        hd2d?.setSize(w, h)
        if (!hasUserZoomed) {
          targetDist = fitGardenDistance(w / h)
          if (isReducedMotion) dist = targetDist
        }
      })
      resizeObserver.observe(container)
    }
    // Scrolled out of view: stop rendering
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(([entry]) => {
        isOnScreen = entry?.isIntersecting ?? true
        syncLoop()
      })
      intersectionObserver.observe(container)
    }
  }

  // ******************************
  // FRAME
  // ******************************
  const renderFrame = () => {
    if (!renderer || !scene || !camera || !timer) return
    timer.update()
    const delta = Math.min(0.05, timer.getDelta())
    const elapsed = timer.getElapsed()

    flushPendingReveals(isReducedMotion ? Infinity : maxUploadsPerFrame)

    const damp = isReducedMotion ? 1 : 1 - Math.exp(-8 * delta)
    yaw += (targetYaw - yaw) * damp
    dist += (targetDist - dist) * damp
    camera.position.set(
      Math.sin(yaw) * Math.cos(PITCH) * dist,
      1 + Math.sin(PITCH) * dist,
      Math.cos(yaw) * Math.cos(PITCH) * dist
    )
    camera.lookAt(0, 0.1, 0)

    if (!isReducedMotion) {
      for (const roamer of roamers) {
        stepRoamer(roamer, delta, elapsed, ROAM_SPEED, pickGardenPoint, ROAM_MIN_RADIUS)
      }
      separateRoamers(roamerPositions)
      const clearGoalDistSq = (ROAMER_MIN_SPACING * 0.9) ** 2
      for (const roamer of roamers) {
        if (roamer.restSeconds <= 0) {
          for (const other of roamers) {
            if (other === roamer) continue
            const dx = roamer.goal.x - other.position.x
            const dz = roamer.goal.z - other.position.z
            if (dx * dx + dz * dz < clearGoalDistSq) {
              const next = pickGardenPoint()
              roamer.goal.set(next.x, 0, next.z)
              break
            }
          }
        }
        roamer.sprite.position.x = roamer.position.x
        roamer.sprite.position.z = roamer.position.z
        roamer.shadow.position.x = roamer.position.x
        roamer.shadow.position.z = roamer.position.z
        const boostEnd = boostUntil.get(roamer)
        if (boostEnd !== undefined) {
          const remaining = boostEnd - elapsed
          if (remaining <= 0) {
            boostUntil.delete(roamer)
          } else {
            const hopOffset = Math.sin((remaining / TAP_HOP_SECONDS) * Math.PI) * 0.65
            roamer.sprite.position.y += hopOffset
          }
        }
      }
      const isDark = options.mode === 'dark'
      for (const mote of motes) {
        const a = mote.angle + elapsed * mote.speed
        const y = mote.baseY + Math.sin(elapsed * 1.6 + mote.phase) * 0.22
        mote.mesh.position.set(Math.cos(a) * mote.radius, y, Math.sin(a) * mote.radius)
        if (isDark) {
          mote.mesh.scale.setScalar(Math.max(0.2, 0.65 + 0.45 * Math.sin(elapsed * 2.8 + mote.phase)))
        } else {
          mote.mesh.rotation.set(elapsed * 0.9 + mote.phase, elapsed * 1.2, 0)
        }
      }
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const particle = sparkles[i]!
        particle.life -= delta
        if (particle.life <= 0) {
          particle.mesh.removeFromParent()
          sparkles.splice(i, 1)
          continue
        }
        particle.mesh.position.addScaledVector(particle.velocity, delta)
        particle.velocity.y -= 3.6 * delta
        particle.mesh.scale.setScalar(Math.max(0.01, particle.life / SPARKLE_LIFE_SECONDS))
      }
    }

    roamers.forEach((roamer) => roamer.sprite.quaternion.copy(camera!.quaternion))

    if (hd2d) {
      // The lens focuses on the town square's middle; zooming in narrows the sharp band a touch
      hd2d.setFocus(0.54, 0.75 + ((MAX_DIST - dist) / (MAX_DIST - MIN_DIST)) * 0.25)
      hd2d.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  /** Render only while the garden is visible, on screen, and not covered by Inspect */
  const syncLoop = () => {
    if (!renderer) return
    const isPaused = Boolean(options.paused?.value)
    const shouldRun = !isDisposed && isOnScreen && !document.hidden && !isPaused
    // Reduced motion: nothing moves on its own, so a frame is drawn only when something changes
    renderer.setAnimationLoop(shouldRun && !isReducedMotion ? renderFrame : null)
    if (shouldRun && isReducedMotion) renderFrame()
  }

  // ******************************
  // POINTER: drag sideways to turn, pinch to zoom, tap a shiny to inspect
  // ******************************
  const pinchSpan = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  const handlePointerDown = (event: PointerEvent) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      hadPinch = true
      tapPointerId = null
      pinchStartDistance = pinchSpan()
      pinchStartDist = targetDist
    } else if (pointers.size === 1) {
      hadPinch = false
      tapPointerId = event.pointerId
      tapStart = { x: event.clientX, y: event.clientY }
      tapMaxMove = 0
    }
  }

  const handlePointerMove = (event: PointerEvent) => {
    const last = pointers.get(event.pointerId)
    if (!last) return
    const dx = event.clientX - last.x
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (event.pointerId === tapPointerId) {
      tapMaxMove = Math.max(tapMaxMove, Math.hypot(event.clientX - tapStart.x, event.clientY - tapStart.y))
    }
    if (pointers.size === 2 && pinchStartDistance > 0) {
      hasUserZoomed = true
      targetDist = clampGardenDistance((pinchStartDist * pinchStartDistance) / Math.max(1, pinchSpan()))
    } else if (pointers.size === 1) {
      targetYaw -= dx * 0.01
    }
    if (isReducedMotion) renderFrame()
  }

  const handleTapPick = (clientX: number, clientY: number) => {
    if (!camera || !renderer || !options.onPick) return
    const rect = renderer.domElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointerNdc, camera)
    const visibleSprites = roamers.filter((r) => r.sprite.visible).map((r) => r.sprite)
    const [hit] = raycaster.intersectObjects(visibleSprites, false)
    if (!hit) return

    const sprite = hit.object as THREE.Mesh
    const pokemonId = sprite.userData.pokemonId as number | undefined
    if (!pokemonId) return

    const roamer = roamers.find((r) => r.sprite === sprite)
    if (roamer && timer) {
      boostUntil.set(roamer, timer.getElapsed() + TAP_HOP_SECONDS)
      roamer.restSeconds = Math.max(roamer.restSeconds, TAP_HOP_SECONDS)
      spawnSparkleBurst(sprite.position)
    }

    const originRect = projectSpriteRect(sprite)
    if (!originRect) return

    if (pickTimer) clearTimeout(pickTimer)
    const delay = isReducedMotion ? 0 : TAP_INSPECT_DELAY_MS
    pickTimer = setTimeout(() => {
      pickTimer = null
      if (!isDisposed) options.onPick?.(pokemonId, originRect)
    }, delay)
  }

  const handlePointerUp = (event: PointerEvent) => {
    const isCleanTap =
      event.type === 'pointerup' && event.pointerId === tapPointerId && !hadPinch && tapMaxMove < TAP_MAX_MOVE_PX
    pointers.delete(event.pointerId)
    if (event.pointerId === tapPointerId) tapPointerId = null
    if (pointers.size < 2) pinchStartDistance = 0
    if (isCleanTap) handleTapPick(event.clientX, event.clientY)
  }

  // ******************************
  // LIFECYCLE
  // ******************************
  const handleContextLost = (event: Event) => {
    event.preventDefault()
    isWebGLSupported.value = false
  }

  const dispose = () => {
    isDisposed = true
    if (readyFallbackTimer) {
      clearTimeout(readyFallbackTimer)
      readyFallbackTimer = null
    }
    if (pickTimer) {
      clearTimeout(pickTimer)
      pickTimer = null
    }
    while (pendingReveals.length > 0) {
      pendingReveals.pop()!.texture.dispose()
    }
    for (const particle of sparkles) {
      particle.mesh.removeFromParent()
    }
    sparkles.length = 0
    sparkleGeo?.dispose()
    sparkleGeo = null
    sparkleMat?.dispose()
    sparkleMat = null
    for (const mote of motes) {
      mote.mesh.removeFromParent()
    }
    motes.length = 0
    moteGeo?.dispose()
    moteGeo = null
    moteMat?.dispose()
    moteMat = null
    boostUntil.clear()

    document.removeEventListener('visibilitychange', syncLoop)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    timer?.dispose()
    if (scene) disposeObjectTree(scene)
    hd2d?.dispose()
    hd2d = null
    roamerParts?.placeholderTexture.dispose()
    roamerParts = null
    centerTextures?.dispose()
    centerTextures = null
    grassTexture?.dispose()
    grassTexture = null
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      disposeRenderer(renderer)
    }
    roamers.length = 0
    roamerPositions.length = 0
    renderer = null
    scene = null
    camera = null
  }

  if (options.paused) {
    watch(options.paused, syncLoop)
  }

  onMounted(() => {
    if (!isWebGLSupported.value) {
      isReady.value = true
      return
    }
    buildScene()
    document.addEventListener('visibilitychange', syncLoop)
  })

  onBeforeUnmount(dispose)

  return { isWebGLSupported, isReady, handlePointerDown, handlePointerMove, handlePointerUp }
}
