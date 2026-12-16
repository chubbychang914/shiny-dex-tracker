import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GARDEN_MAX_ROAMERS } from '@/constants/referenceData'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import { createToonGradientMap, createTreeTextureSet, type TreeTextureSet } from '@/utils/pokemonCenterTexture'
import {
  createMeadowTileTexture,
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
import type { SpriteType, ThemeMode } from '@/types'

// ******************************
// CONSTANTS & PURE HELPERS
// ******************************
export const ISLAND_RADIUS = 5
/** Roamers keep out of the badge pedestal in the middle and off the island's edge */
export const ROAM_MIN_RADIUS = 1.8
export const ROAM_MAX_RADIUS = ISLAND_RADIUS - 0.9
const ROAMER_SIZE = 1.55
const ROAM_SPEED = 0.55
const MIN_DIST = 9
const MAX_DIST = 19
const PITCH = 0.48

/** A point on the island's walkable ring, from two numbers in [0, 1) */
export const pickRoamPoint = (u: number, v: number): { x: number; z: number } => {
  const angle = u * Math.PI * 2
  // sqrt spreads points evenly over the ring's area instead of bunching near the middle
  const radius = Math.sqrt(
    ROAM_MIN_RADIUS * ROAM_MIN_RADIUS + v * (ROAM_MAX_RADIUS * ROAM_MAX_RADIUS - ROAM_MIN_RADIUS * ROAM_MIN_RADIUS)
  )
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
}

/** The badge's gold rim covers this much of a full turn */
export const badgeArc = (progress: number): number => Math.PI * 2 * Math.min(1, Math.max(0, progress))

export const clampGardenDistance = (distance: number): number => Math.min(MAX_DIST, Math.max(MIN_DIST, distance))

// ******************************
// TYPES
// ******************************
export type ShinyGardenOptions = {
  containerRef: Ref<HTMLElement | null>
  /** Caught shinies to roam the island (at most GARDEN_MAX_ROAMERS); fixed for the life of the scene */
  roamerIds: readonly number[]
  /** Overall shiny progress, 0..1: fills the badge's gold rim */
  progress: Ref<number>
  spriteStyle: SpriteType
  isShiny?: boolean
  mode: ThemeMode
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
  let treeTextures: TreeTextureSet | null = null
  let roamerParts: ReturnType<typeof createRoamerShadowParts> | null = null
  let rim: THREE.Mesh<THREE.TorusGeometry, THREE.MeshToonMaterial> | null = null
  let badge: THREE.Group | null = null
  let hd2d: Hd2dPipeline | null = null
  let readyFallbackTimer: ReturnType<typeof setTimeout> | null = null
  let isDisposed = false
  let isOnScreen = true
  const roamers: Roamer[] = []
  const pendingReveals: { roamer: Roamer; texture: THREE.Texture }[] = []

  let yaw = 0.5
  let targetYaw = 0.5
  let dist = 16
  let targetDist = 16
  const pointers = new Map<number, { x: number; y: number }>()
  let pinchStartDistance = 0
  let pinchStartDist = 0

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

  const buildIsland = (gradientMap: THREE.Texture, onGrassReady: () => void) => {
    const island = new THREE.Group()

    const grass = createMeadowTileTexture(() => !isDisposed, onGrassReady)
    grass.repeat.set(5, 5)
    const sideMaterial = toonOf(gradientMap, { color: readToken('meadow-tree-mid', '#3b7a4f') })
    const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS, 0.5, 12), [
      sideMaterial,
      toonOf(gradientMap, { map: grass }),
      sideMaterial
    ])
    top.position.y = -0.25
    island.add(top)

    // A chunky earth underside, stepped like pixel art and merged into one mesh
    const earthMaterial = toonOf(gradientMap, { color: readToken('meadow-trunk', '#6b4a32') })
    const stepRadii: [number, number, number][] = [
      [ISLAND_RADIUS - 0.1, ISLAND_RADIUS - 0.9, 0.9],
      [ISLAND_RADIUS - 0.9, 2.2, 1.2],
      [2.2, 0.6, 1.1]
    ]
    let y = -0.5
    const stepGeometries = stepRadii.map(([radiusTop, radiusBottom, height]) => {
      const step = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 10)
      step.translate(0, y - height / 2, 0)
      y -= height
      return step
    })
    island.add(new THREE.Mesh(mergeNormalized(stepGeometries), earthMaterial))
    return island
  }

  const buildTrees = (gradientMap: THREE.Texture, textures: TreeTextureSet) => {
    const treeSpots: [number, number, number][] = [
      [-3.4, -2.6, 0.75],
      [3.3, -2.9, 0.85],
      [-3.9, 1.6, 0.65],
      [3.8, 1.9, 0.7]
    ]
    const trunks: THREE.BufferGeometry[] = []
    const foliage: THREE.BufferGeometry[] = []
    const foliageTiers: [[number, number, number], number][] = [
      [[1.75, 0.78, 1.75], 1.45],
      [[1.35, 0.68, 1.35], 2.15],
      [[0.85, 0.52, 0.85], 2.7]
    ]
    for (const [x, z, scale] of treeSpots) {
      const trunk = new THREE.BoxGeometry(0.5, 1.1, 0.5)
      trunk.scale(scale, scale, scale)
      trunk.translate(x, 0.55 * scale, z)
      trunks.push(trunk)
      for (const [size, posY] of foliageTiers) {
        const tier = new THREE.BoxGeometry(...size)
        tier.scale(scale, scale, scale)
        tier.translate(x, posY * scale, z)
        foliage.push(tier)
      }
    }
    const trees = new THREE.Group()
    trees.add(
      new THREE.Mesh(mergeNormalized(trunks), toonOf(gradientMap, { map: textures.treeTrunk })),
      new THREE.Mesh(mergeNormalized(foliage), toonOf(gradientMap, { map: textures.treeFoliage }))
    )
    return trees
  }

  /** A Poké Ball medal on a stand; its gold rim fills with overall progress */
  const buildBadge = (gradientMap: THREE.Texture) => {
    const group = new THREE.Group()
    const stand = toonOf(gradientMap, { color: readToken('meadow-wall', '#e6eeeb') })
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.35, 16), stand)
    base.position.y = 0.175
    group.add(base)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10), stand)
    post.position.y = 0.8
    group.add(post)

    const medal = new THREE.Group()
    medal.position.y = 2.05
    const white = toonOf(gradientMap, { color: '#f5f7fc' })
    // A Poké Ball is always Poké Ball red (README: ball-trim never changes)
    const red = toonOf(gradientMap, { color: readToken('ball-trim', '#dc1f28'), side: THREE.DoubleSide })
    const outline = toonOf(gradientMap, { color: readToken('meadow-outline', '#0b1a16') })

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.18, 36), white)
    disc.rotation.x = Math.PI / 2
    medal.add(disc)
    for (const side of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.9, 36, 0, Math.PI), red)
      cap.position.z = side * 0.092
      if (side < 0) cap.rotation.y = Math.PI
      medal.add(cap)
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.2), outline)
    medal.add(band)
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.24, 20), outline)
    ring.rotation.x = Math.PI / 2
    medal.add(ring)
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20), white)
    button.rotation.x = Math.PI / 2
    medal.add(button)

    const track = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.06, 6, 64),
      toonOf(gradientMap, { color: readToken('meadow-wall-shade', '#acc2bb') })
    )
    medal.add(track)
    const shiny = readToken('shiny', '#f5c451')
    rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.09, 8, 64, Math.max(0.001, badgeArc(options.progress.value))),
      toonOf(gradientMap, { color: shiny, emissive: shiny, emissiveIntensity: 0.45 })
    )
    // Fill clockwise from the top
    rim.rotation.z = Math.PI / 2
    rim.scale.x = -1
    medal.add(rim)

    group.add(medal)
    badge = medal
    return group
  }

  const updateRim = () => {
    if (!rim) return
    rim.geometry.dispose()
    rim.geometry = new THREE.TorusGeometry(1.02, 0.09, 8, 64, Math.max(0.001, badgeArc(options.progress.value)))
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
      roamers.push(
        createRoamer(scene!, {
          id,
          spriteStyle: options.spriteStyle,
          isShiny: options.isShiny,
          size: ROAMER_SIZE,
          phase: idx * 1.7,
          pickPoint: pickGardenPoint,
          shadowParts: roamerParts!,
          isAlive: () => !isDisposed,
          onTextureReady: (roamer, texture) => {
            pendingReveals.push({ roamer, texture })
            if (isReducedMotion) {
              flushPendingReveals(Infinity)
              renderFrame()
            }
          }
        })
      )
    })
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
    // Transparent: the island floats over the page's own meadow
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    container.appendChild(renderer.domElement)

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80)
    // HD-2D (README): tilt-shift lens and warm grade; the canvas is see-through, so no bloom or vignette
    hd2d = createHd2dPipeline(renderer, scene, camera, {
      width,
      height,
      mode: options.mode,
      isOpaque: false,
      blurPx: 1.5
    })
    addHd2dLights(renderer, scene, options.mode, ISLAND_RADIUS + 1)

    let grassReady = false
    let warmedUp = false
    const markReady = () => {
      if (!isDisposed && grassReady && warmedUp) isReady.value = true
    }

    const gradientMap = createToonGradientMap()
    treeTextures = createTreeTextureSet(options.mode)
    const island = buildIsland(gradientMap, () => {
      grassReady = true
      markReady()
      if (isReducedMotion && warmedUp) renderFrame()
    })
    const badgeStand = buildBadge(gradientMap)
    const trees = buildTrees(gradientMap, treeTextures)
    castShadows(island)
    castShadows(badgeStand)
    castShadows(trees)
    scene.add(island, badgeStand, trees)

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

    warmedUp = true
    markReady()
    if (!isReady.value) {
      readyFallbackTimer = setTimeout(() => {
        if (!isDisposed) isReady.value = true
      }, 120)
    }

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
      roamers.forEach((roamer) => stepRoamer(roamer, delta, elapsed, ROAM_SPEED, pickGardenPoint))
      if (badge) badge.rotation.y = Math.sin(elapsed * 0.6) * 0.5
    }
    roamers.forEach((roamer) => roamer.sprite.quaternion.copy(camera!.quaternion))

    if (hd2d) {
      // The lens focuses on the island's middle; zooming in narrows the sharp band a touch
      hd2d.setFocus(0.52, 0.75 + ((MAX_DIST - dist) / (MAX_DIST - MIN_DIST)) * 0.25)
      hd2d.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  /** Render only while the garden is on screen and the tab is visible */
  const syncLoop = () => {
    if (!renderer) return
    const shouldRun = !isDisposed && isOnScreen && !document.hidden
    // Reduced motion: nothing moves on its own, so a frame is drawn only when something changes
    renderer.setAnimationLoop(shouldRun && !isReducedMotion ? renderFrame : null)
    if (shouldRun && isReducedMotion) renderFrame()
  }

  // ******************************
  // POINTER: drag sideways to turn the island, pinch to zoom (vertical drags still scroll the page)
  // ******************************
  const pinchSpan = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  const handlePointerDown = (event: PointerEvent) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      pinchStartDistance = pinchSpan()
      pinchStartDist = targetDist
    }
  }

  const handlePointerMove = (event: PointerEvent) => {
    const last = pointers.get(event.pointerId)
    if (!last) return
    const dx = event.clientX - last.x
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2 && pinchStartDistance > 0) {
      targetDist = clampGardenDistance((pinchStartDist * pinchStartDistance) / Math.max(1, pinchSpan()))
    } else if (pointers.size === 1) {
      targetYaw -= dx * 0.01
    }
    if (isReducedMotion) renderFrame()
  }

  const handlePointerUp = (event: PointerEvent) => {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinchStartDistance = 0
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
    while (pendingReveals.length > 0) {
      pendingReveals.pop()!.texture.dispose()
    }
    document.removeEventListener('visibilitychange', syncLoop)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    timer?.dispose()
    if (scene) disposeObjectTree(scene)
    hd2d?.dispose()
    hd2d = null
    roamerParts?.placeholderTexture.dispose()
    roamerParts = null
    treeTextures?.dispose()
    treeTextures = null
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      disposeRenderer(renderer)
    }
    roamers.length = 0
    renderer = null
    scene = null
    camera = null
    rim = null
    badge = null
  }

  watch(options.progress, () => {
    updateRim()
    if (isReducedMotion) renderFrame()
  })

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
