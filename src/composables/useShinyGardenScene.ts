import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GARDEN_MAX_ROAMERS } from '@/constants/referenceData'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import {
  createGrassTileTexture,
  createPokemonCenterTextureSet,
  createToonGradientMap,
  getPokemonCenterPalette,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import {
  buildPokemonCenter,
  createRoamer,
  createRoamerShadowParts,
  disposeObjectTree,
  disposeRenderer,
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
export const ISLAND_RADIUS = 7.4
/** Walkable meadow ring clear of the central cobblestone courtyard & Pokémon Center */
export const ROAM_MIN_RADIUS = 2.85
export const ROAM_MAX_RADIUS = ISLAND_RADIUS - 0.75
const COURTYARD_RADIUS = 2.35
const RING_RADIUS = 2.48
const ROAMER_SIZE = 1.55
const ROAM_SPEED = 0.65
const MIN_DIST = 15
const MAX_DIST = 30
const INITIAL_DIST = 24.5
const INITIAL_YAW = 0.22
const PITCH = 0.56
const TAP_MAX_MOVE_PX = 8
const TAP_INSPECT_DELAY_MS = 180
const TAP_HOP_SECONDS = 0.42
const SPARKLE_LIFE_SECONDS = 0.44

/** A point on the town square's walkable meadow ring, from two numbers in [0, 1) */
export const pickRoamPoint = (u: number, v: number): { x: number; z: number } => {
  const angle = u * Math.PI * 2
  // sqrt spreads points evenly over the ring's area instead of bunching near the courtyard
  const radius = Math.sqrt(
    ROAM_MIN_RADIUS * ROAM_MIN_RADIUS + v * (ROAM_MAX_RADIUS * ROAM_MAX_RADIUS - ROAM_MIN_RADIUS * ROAM_MIN_RADIUS)
  )
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
}

/** The courtyard's gold rim covers this much of a full turn */
export const badgeArc = (progress: number): number => Math.PI * 2 * Math.min(1, Math.max(0, progress))

export const clampGardenDistance = (distance: number): number => Math.min(MAX_DIST, Math.max(MIN_DIST, distance))

// ******************************
// TYPES
// ******************************
export type ShinyGardenOptions = {
  containerRef: Ref<HTMLElement | null>
  /** Caught shinies to roam the town square (at most GARDEN_MAX_ROAMERS); fixed for the life of the scene */
  roamerIds: readonly number[]
  /** Overall shiny progress, 0..1: fills the courtyard's gold rim */
  progress: Ref<number>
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
  let rim: THREE.Mesh<THREE.TorusGeometry, THREE.MeshToonMaterial> | null = null
  let sparkleGeo: THREE.BoxGeometry | null = null
  let sparkleMat: THREE.MeshBasicMaterial | null = null
  let hd2d: Hd2dPipeline | null = null
  let readyFallbackTimer: ReturnType<typeof setTimeout> | null = null
  let pickTimer: ReturnType<typeof setTimeout> | null = null
  let isDisposed = false
  let isOnScreen = true

  const roamers: Roamer[] = []
  const boostUntil = new Map<Roamer, number>()
  const pendingReveals: { roamer: Roamer; texture: THREE.Texture }[] = []
  const sparkles: SparkleParticle[] = []

  let yaw = INITIAL_YAW
  let targetYaw = INITIAL_YAW
  let dist = INITIAL_DIST
  let targetDist = INITIAL_DIST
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

  /** Flat grounded circular meadow base framed by a beveled stone curb (no hanging earth cone) */
  const buildTownBase = (gradientMap: THREE.Texture, grass: THREE.CanvasTexture) => {
    const base = new THREE.Group()
    const palette = getPokemonCenterPalette(options.mode)
    grass.repeat.set(9, 9)

    const sideMaterial = toonOf(gradientMap, { color: palette.treeMid })
    const turf = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS, 0.28, 48), [
      sideMaterial,
      toonOf(gradientMap, { map: grass }),
      sideMaterial
    ])
    turf.position.y = -0.14
    base.add(turf)

    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(ISLAND_RADIUS + 0.24, ISLAND_RADIUS + 0.34, 0.26, 48),
      toonOf(gradientMap, { color: palette.wallDeep })
    )
    curb.position.y = -0.15
    base.add(curb)

    return base
  }

  /** Cobblestone courtyard, glowing gold progress ring and compact 3D Pokémon Center in the middle */
  const buildCourtyard = (gradientMap: THREE.Texture, textures: PokemonCenterTextureSet) => {
    const group = new THREE.Group()
    const palette = getPokemonCenterPalette(options.mode)

    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(COURTYARD_RADIUS, COURTYARD_RADIUS + 0.03, 0.04, 36),
      toonOf(gradientMap, { color: palette.stone })
    )
    plaza.position.y = 0.02
    group.add(plaza)

    const track = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 0.055, 6, 64),
      toonOf(gradientMap, { color: palette.wallShade })
    )
    track.rotation.x = Math.PI / 2
    track.position.y = 0.025
    group.add(track)

    // Rx(+90°) maps local (sin θ, -cos θ, 0) to (sin θ, 0, -cos θ): starts at 12 o'clock (-Z) and sweeps clockwise
    const rimHolder = new THREE.Group()
    rimHolder.rotation.x = Math.PI / 2
    rimHolder.position.y = 0.04
    const shiny = readToken('shiny', '#f5c451')
    rim = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 0.095, 8, 64, Math.max(0.001, badgeArc(options.progress.value))),
      toonOf(gradientMap, { color: shiny, emissive: shiny, emissiveIntensity: 0.55 })
    )
    rim.rotation.z = -Math.PI / 2
    rimHolder.add(rim)
    group.add(rimHolder)

    const center = buildPokemonCenter(gradientMap, textures, options.mode)
    center.scale.setScalar(0.56)
    center.position.set(0, 0.03, -0.12)
    castShadows(center)
    group.add(center)

    return group
  }

  /** Low-profile town square details: radiating stepping stones, flower beds, benches and street lamps */
  const buildTownSquareProps = (gradientMap: THREE.Texture, textures: PokemonCenterTextureSet) => {
    const props = new THREE.Group()
    const palette = getPokemonCenterPalette(options.mode)
    const foliageMat = toonOf(gradientMap, { map: textures.treeFoliage })
    const woodMat = toonOf(gradientMap, { color: palette.trunk })
    const stoneMat = toonOf(gradientMap, { color: palette.stone })
    const outlineMat = toonOf(gradientMap, { color: palette.outline })

    // Stepping-stone paths leading from the front sliding door and courtyard sides
    const stones: [number, number, number, number][] = [
      [-0.22, 2.85, 0.72, 0.44],
      [-0.18, 3.65, 0.64, 0.4],
      [-0.24, 4.45, 0.68, 0.42],
      [-0.15, 5.25, 0.56, 0.36],
      [-3.05, 0.05, 0.52, 0.44],
      [3.05, 0.05, 0.52, 0.44],
      [0, -3.05, 0.56, 0.42]
    ]
    const stoneGeos = stones.map(([x, z, w, d]) => {
      const geo = new THREE.BoxGeometry(w, 0.045, d)
      geo.translate(x, 0.0225, z)
      return geo
    })
    props.add(new THREE.Mesh(mergeNormalized(stoneGeos), stoneMat))

    // Four low pixel flower beds / trimmed hedges tucked near the outer curb
    const bedAngles = [0.65, -0.65, 2.45, -2.45]
    const hedgeGeos: THREE.BufferGeometry[] = []
    const flowerByColor = new Map<string, THREE.BufferGeometry[]>()
    const flowerPalette = ['#ff9494', '#f5c451', '#7fe6dc', palette.grassDotA]

    bedAngles.forEach((angle, idx) => {
      const r = 6.55
      const bx = Math.cos(angle) * r
      const bz = Math.sin(angle) * r
      const hedge = new THREE.BoxGeometry(1.1, 0.28, 0.65)
      hedge.rotateY(-angle + Math.PI / 2)
      hedge.translate(bx, 0.14, bz)
      hedgeGeos.push(hedge)

      for (const offset of [-0.3, 0, 0.3]) {
        const tx = bx - Math.sin(angle) * offset
        const tz = bz + Math.cos(angle) * offset
        const bloom = new THREE.BoxGeometry(0.16, 0.12, 0.16)
        bloom.translate(tx, 0.34, tz)
        const color = flowerPalette[(idx + (offset > 0 ? 1 : 0)) % flowerPalette.length]!
        const bucket = flowerByColor.get(color) ?? []
        bucket.push(bloom)
        flowerByColor.set(color, bucket)
      }
    })
    props.add(new THREE.Mesh(mergeNormalized(hedgeGeos), foliageMat))
    for (const [color, geos] of flowerByColor.entries()) {
      props.add(new THREE.Mesh(mergeNormalized(geos), toonOf(gradientMap, { color })))
    }

    // Two tiny wooden park benches facing inward on the left and right edges
    const benchGeos: THREE.BufferGeometry[] = []
    for (const side of [-1, 1]) {
      const bx = side * 6.35
      const seat = new THREE.BoxGeometry(0.42, 0.12, 1.15)
      seat.translate(bx, 0.24, 0)
      const back = new THREE.BoxGeometry(0.1, 0.26, 1.15)
      back.translate(bx + side * 0.16, 0.38, 0)
      const legFront = new THREE.BoxGeometry(0.32, 0.18, 0.12)
      legFront.translate(bx, 0.09, 0.42)
      const legBack = new THREE.BoxGeometry(0.32, 0.18, 0.12)
      legBack.translate(bx, 0.09, -0.42)
      benchGeos.push(seat, back, legFront, legBack)
    }
    props.add(new THREE.Mesh(mergeNormalized(benchGeos), woodMat))

    // Three slim pixel street lamps spaced around the outer curb
    const lampAngles = [-2.05, -1.05, 0.95]
    const lampPostGeos: THREE.BufferGeometry[] = []
    const lampHeadGeos: THREE.BufferGeometry[] = []
    for (const angle of lampAngles) {
      const lx = Math.cos(angle) * 6.85
      const lz = Math.sin(angle) * 6.85
      const post = new THREE.BoxGeometry(0.1, 1.25, 0.1)
      post.translate(lx, 0.625, lz)
      const cap = new THREE.BoxGeometry(0.24, 0.08, 0.24)
      cap.translate(lx, 1.46, lz)
      lampPostGeos.push(post, cap)

      const lantern = new THREE.BoxGeometry(0.18, 0.2, 0.18)
      lantern.translate(lx, 1.32, lz)
      lampHeadGeos.push(lantern)
    }
    props.add(new THREE.Mesh(mergeNormalized(lampPostGeos), outlineMat))
    props.add(
      new THREE.Mesh(
        mergeNormalized(lampHeadGeos),
        toonOf(gradientMap, {
          color: palette.window,
          emissive: palette.emissiveWarm,
          emissiveIntensity: palette.windowGlow ? 0.95 : 0
        })
      )
    )

    return props
  }

  const updateRim = () => {
    if (!rim) return
    rim.geometry.dispose()
    rim.geometry = new THREE.TorusGeometry(RING_RADIUS, 0.095, 8, 64, Math.max(0.001, badgeArc(options.progress.value)))
  }

  const pickGardenPoint = () => pickRoamPoint(Math.random(), Math.random())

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
    })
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

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 90)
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
    centerTextures = createPokemonCenterTextureSet(options.mode)
    grassTexture = createGrassTileTexture(options.mode)

    const townBase = buildTownBase(gradientMap, grassTexture)
    const courtyard = buildCourtyard(gradientMap, centerTextures)
    const townProps = buildTownSquareProps(gradientMap, centerTextures)

    castShadows(townBase)
    courtyard.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.receiveShadow = true
    })
    castShadows(townProps)

    scene.add(townBase, courtyard, townProps)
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
        stepRoamer(roamer, delta, elapsed, ROAM_SPEED, pickGardenPoint)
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
    renderer = null
    scene = null
    camera = null
    rim = null
  }

  watch(options.progress, () => {
    updateRim()
    if (isReducedMotion) renderFrame()
  })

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
