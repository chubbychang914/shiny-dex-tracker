import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import {
  createPokemonCenterTextureSet,
  createToonGradientMap,
  getPokemonCenterPalette,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import {
  addBox,
  buildVoxelTree,
  createMeadowTileTexture,
  disposeObjectTree,
  disposeRenderer,
  loadSpriteTexture,
  MEADOW_TILE_PX,
  readToken
} from '@/utils/meadowScene'
import {
  addHd2dLights,
  castShadows,
  createHd2dPipeline,
  createShadowCatcher,
  type Hd2dPipeline
} from '@/utils/hd2dScene'
import type { InspectOriginRect } from '@/stores/pokemonInspect'
import type { SpriteType, ThemeMode } from '@/types'

// ******************************
// CONSTANTS & PURE HELPERS
// ******************************
const FOV = 40
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const SPRITE_SIZE = 1.7
const PEDESTAL_TOP = 0.22
/** Height of a sprite's centre above the meadow: the point the camera looks at */
const FOCUS_HEIGHT = PEDESTAL_TOP + SPRITE_SIZE * 0.46
const FAMILY_SPACING = 2.1
const FLOOR_SIZE = 90

export const INSPECT_INTRO_PITCH = 1.5
export const INSPECT_REST_PITCH = 0.34
export const INSPECT_REST_DIST = 8
const MIN_YAW = -0.95
const MAX_YAW = 0.95
const MIN_PITCH = 0.1
const MAX_PITCH = 1.1

const TILT_IN_MS = 900
const TILT_OUT_MS = 560

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
export const easeInCubic = (t: number): number => Math.pow(Math.min(1, Math.max(0, t)), 3)
/** Pop-up-book rise with a small overshoot, like $EaseBounce */
export const easeOutBack = (t: number): number => {
  const c = 1.6
  const x = Math.min(1, Math.max(0, t)) - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

/** Camera distance at which a sprite fills `rectHeight` CSS px of a `viewHeight` px tall view */
export const computeMatchDistance = (viewHeight: number, rectHeight: number): number => {
  const distance = (SPRITE_SIZE * viewHeight) / (2 * TAN_HALF_FOV * Math.max(1, rectHeight))
  return Math.min(80, Math.max(INSPECT_REST_DIST + 1, distance))
}

/**
 * Where each family member stands: left to right in evolution order on a gentle arc that bends away from
 * the camera, shifted so the inspected Pokémon sits at the origin (where the camera starts).
 */
export const computeFamilyLayout = (count: number, originIndex: number): { x: number; z: number }[] => {
  const raw = Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * FAMILY_SPACING
    return { x, z: -0.07 * x * x }
  })
  const origin = raw[originIndex] ?? { x: 0, z: 0 }
  return raw.map(({ x, z }) => ({ x: x - origin.x, z: z - origin.z }))
}

export const clampOrbit = (yaw: number, pitch: number) => ({
  yaw: Math.min(MAX_YAW, Math.max(MIN_YAW, yaw)),
  pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch))
})

const lerp = THREE.MathUtils.lerp

// ******************************
// TYPES
// ******************************
export type InspectSceneOptions = {
  containerRef: Ref<HTMLElement | null>
  /** The evolution family in order; fixed for the life of the scene */
  familyIds: readonly number[]
  originId: number
  focusId: Ref<number>
  caughtIds: Ref<ReadonlySet<number>>
  spriteStyle: SpriteType
  isShiny?: boolean
  mode: ThemeMode
  originRect: InspectOriginRect | null
  /** Where the focused Pokémon rests, as a fraction of the view height (the card covers the rest) */
  restFocusY: number
  onPick: (id: number) => void
}

type FamilyMember = {
  id: number
  group: THREE.Group
  sprite: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  ringMaterial: THREE.MeshToonMaterial
  position: THREE.Vector3
}

// ******************************
// COMPOSABLE
// ******************************
export const usePokemonInspectScene = (options: InspectSceneOptions) => {
  const isWebGLSupported = ref(isWebGLAvailable())
  const isReducedMotion = prefersReducedMotion()

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let timer: THREE.Timer | null = null
  let resizeObserver: ResizeObserver | null = null
  let centerTextures: PokemonCenterTextureSet | null = null
  let floorTexture: THREE.CanvasTexture | null = null
  let hd2d: Hd2dPipeline | null = null
  let isDisposed = false
  let pendingFrame = 0
  let lastViewCenterX = NaN
  let lastViewCenterY = NaN
  let lastViewW = 0
  let lastViewH = 0

  let viewW = 390
  let viewH = 844
  const members: FamilyMember[] = []
  // Scenery that rises out of the grass on the way in (and sinks on the way out), with its stagger
  const risers: { object: THREE.Object3D; delay: number }[] = []

  // Camera state
  let phase: 'in' | 'idle' | 'out' = 'in'
  let phaseMs = 0
  let introDist = 14
  let introPx = { x: 0, y: 0 }
  let yaw = 0
  let pitch = INSPECT_INTRO_PITCH
  let dist = introDist
  let targetYaw = 0
  let targetPitch = INSPECT_REST_PITCH
  const lookAt = new THREE.Vector3(0, FOCUS_HEIGHT, 0)
  const lookAtGoal = new THREE.Vector3(0, FOCUS_HEIGHT, 0)
  let outStart = { yaw: 0, pitch: 0, dist: 0, lookAt: new THREE.Vector3() }
  let onOutDone: (() => void) | null = null

  // Pointer
  let pointerId: number | null = null
  let pointerStartX = 0
  let pointerStartY = 0
  let lastX = 0
  let lastY = 0
  let hasDragged = false

  const restPx = () => ({ x: viewW / 2, y: viewH * options.restFocusY })

  // ******************************
  // BUILDERS
  // ******************************
  /** The DOM meadow's tile, its phase lined up with the grid under the inspected sprite */
  const createMeadowFloor = (tileWorld: number, anchorPx: { x: number; y: number }) => {
    const texture = createMeadowTileTexture(() => !isDisposed)
    const repeat = FLOOR_SIZE / tileWorld
    texture.repeat.set(repeat, repeat)
    texture.offset.set((anchorPx.x / MEADOW_TILE_PX - repeat / 2) % 1, (-anchorPx.y / MEADOW_TILE_PX - repeat / 2) % 1)
    return texture
  }

  const buildPokemonCenter = (gradientMap: THREE.Texture, textures: PokemonCenterTextureSet) => {
    const palette = getPokemonCenterPalette(options.mode)
    const isDark = options.mode === 'dark'
    const toon = (params: THREE.MeshToonMaterialParameters) => new THREE.MeshToonMaterial({ gradientMap, ...params })
    const wallCap = toon({ color: palette.wallShade })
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
    const canopyFront = toon({ map: textures.canopyFront })
    const canopySide = toon({ map: textures.canopySide })
    const canopySolid = toon({ color: palette.canopy })
    const domeFront = toon({ map: textures.domeFront })
    const domeTop = toon({ map: textures.domeTop })
    // A Poké Ball crest is always Poké Ball red (README: ball-trim never changes)
    const crestTop = toon({ color: readToken('ball-trim', palette.crestRed) })
    const crestBand = toon({ color: palette.crestWhite })
    const seam = toon({ color: palette.outline })

    const center = new THREE.Group()
    addBox(center, [5.4, 0.36, 3.2], [0, 0.18, 0], wallCap)
    addBox(center, [5, 2.08, 2.8], [0, 1.4, 0], [sideWall, sideWall, wallCap, wallCap, frontWall, sideWall])
    addBox(
      center,
      [5.54, 0.62, 3.36],
      [0, 2.75, 0],
      [canopySide, canopySide, canopySolid, canopySolid, canopyFront, canopySide]
    )
    addBox(center, [1.5, 0.38, 0.24], [0, 3.16, 1.56], canopySolid)
    addBox(center, [0.92, 0.2, 0.12], [0, 2.94, 1.74], crestTop)
    addBox(center, [0.92, 0.18, 0.12], [0, 2.66, 1.74], crestBand)
    addBox(center, [0.96, 0.1, 0.14], [0, 2.8, 1.75], seam)
    const dome = [domeFront, domeFront, domeTop, domeTop, domeFront, domeFront]
    addBox(center, [4.9, 0.48, 2.84], [0, 3.3, 0], dome)
    addBox(center, [3.5, 0.44, 2.14], [0, 3.74, 0], dome)
    return center
  }

  const buildFamily = (gradientMap: THREE.Texture) => {
    if (!scene) return
    const originIndex = Math.max(0, options.familyIds.indexOf(options.originId))
    const layout = computeFamilyLayout(options.familyIds.length, originIndex)
    const pedestalMaterial = new THREE.MeshToonMaterial({ gradientMap, color: readToken('meadow-wall', '#e6eeeb') })
    const pedestalGeometry = new THREE.CylinderGeometry(0.62, 0.7, PEDESTAL_TOP, 20)
    const ringGeometry = new THREE.TorusGeometry(0.64, 0.05, 6, 28)
    const spriteGeometry = new THREE.PlaneGeometry(SPRITE_SIZE, SPRITE_SIZE)

    options.familyIds.forEach((id, idx) => {
      const { x, z } = layout[idx]!
      const group = new THREE.Group()
      group.position.set(x, 0, z)

      const pedestal = new THREE.Mesh(pedestalGeometry, pedestalMaterial)
      pedestal.position.y = PEDESTAL_TOP / 2
      group.add(pedestal)

      const ringMaterial = new THREE.MeshToonMaterial({ gradientMap, color: readToken('accent', '#dc1f28') })
      const ring = new THREE.Mesh(ringGeometry, ringMaterial)
      ring.rotation.x = Math.PI / 2
      ring.position.y = PEDESTAL_TOP
      group.add(ring)

      const spriteMaterial = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.08 })
      const sprite = new THREE.Mesh(spriteGeometry, spriteMaterial)
      sprite.position.y = FOCUS_HEIGHT
      sprite.visible = false
      sprite.userData.pokemonId = id
      group.add(sprite)

      scene!.add(group)
      members.push({ id, group, sprite, ringMaterial, position: new THREE.Vector3(x, FOCUS_HEIGHT, z) })
      // The inspected Pokémon is there from the first frame; its family rises in after the scenery
      if (id !== options.originId) risers.push({ object: group, delay: 0.5 + Math.abs(idx - originIndex) * 0.06 })

      void loadSpriteTexture(id, options.spriteStyle, options.isShiny ?? true).then((texture) => {
        if (isDisposed || !texture) {
          texture?.dispose()
          return
        }
        spriteMaterial.map = texture
        spriteMaterial.needsUpdate = true
        sprite.visible = true
        invalidate()
      })
    })
    updateCaughtRings()
  }

  // A caught ring glows gold (HD-2D bloom picks it up); an uncaught one is plain stone
  const updateCaughtRings = () => {
    const shiny = readToken('shiny', '#f5c451')
    const plain = readToken('meadow-wall-shade', '#acc2bb')
    members.forEach((member) => {
      const isCaught = options.caughtIds.value.has(member.id)
      member.ringMaterial.color.set(isCaught ? shiny : plain)
      member.ringMaterial.emissive.set(isCaught ? shiny : 0x000000)
      member.ringMaterial.emissiveIntensity = isCaught ? 0.7 : 0
    })
    invalidate()
  }

  const buildScene = () => {
    const container = options.containerRef.value
    if (!container) return
    viewW = container.clientWidth || window.innerWidth
    viewH = container.clientHeight || window.innerHeight

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    } catch {
      isWebGLSupported.value = false
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(viewW, viewH)
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    container.appendChild(renderer.domElement)

    // The camera starts straight above the inspected sprite, exactly over its tile
    const rect = options.originRect
    introPx = rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : restPx()
    introDist = rect ? computeMatchDistance(viewH, rect.height) : 14
    const floorWorldPerPx = (2 * TAN_HALF_FOV * (introDist + FOCUS_HEIGHT)) / viewH

    const isDark = options.mode === 'dark'
    const surface = readToken('surface-0', isDark ? '#122922' : '#e3f2e8')
    scene = new THREE.Scene()
    scene.background = new THREE.Color(surface)
    // Depth haze: things far behind the focus fade into the page colour (distances follow the camera)
    scene.fog = new THREE.Fog(surface, 30, 60)
    camera = new THREE.PerspectiveCamera(FOV, viewW / viewH, 0.1, 220)
    hd2d = createHd2dPipeline(renderer, scene, camera, {
      width: viewW,
      height: viewH,
      mode: options.mode,
      isOpaque: true
    })
    const sun = addHd2dLights(renderer, scene, options.mode, 13)

    const gradientMap = createToonGradientMap()
    centerTextures = createPokemonCenterTextureSet(options.mode)

    floorTexture = createMeadowFloor(MEADOW_TILE_PX * floorWorldPerPx, introPx)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE),
      new THREE.MeshBasicMaterial({ map: floorTexture })
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor, createShadowCatcher(FLOOR_SIZE, options.mode))

    buildFamily(gradientMap)

    // The family's footprint: the Pokémon Center stands behind it, trees at its corners
    const xs = members.map((m) => m.position.x)
    const zs = members.map((m) => m.position.z)
    const minX = Math.min(...xs) - 2
    const maxX = Math.max(...xs) + 2
    const backZ = Math.min(...zs) - 2.4
    const frontZ = Math.max(...zs) + 2.2
    const midX = (minX + maxX) / 2
    sun.position.set(midX + 6, 11, 7)
    sun.target.position.set(midX, 0, backZ / 2)
    members.forEach((member) => castShadows(member.group))

    const center = buildPokemonCenter(gradientMap, centerTextures)
    center.position.set(midX, 0, backZ - 3.6)
    castShadows(center)
    scene.add(center)
    risers.push({ object: center, delay: 0.32 })

    const treeMaterials = {
      trunk: new THREE.MeshToonMaterial({ gradientMap, map: centerTextures.treeTrunk }),
      foliage: new THREE.MeshToonMaterial({ gradientMap, map: centerTextures.treeFoliage })
    }
    const treeSpots: [number, number][] = [
      [minX - 1.6, backZ - 1.4],
      [maxX + 1.6, backZ - 1.4],
      [minX - 2.1, frontZ - 1.6],
      [maxX + 2.1, frontZ - 1.6]
    ]
    treeSpots.forEach(([x, z], idx) => {
      const tree = buildVoxelTree(gradientMap, centerTextures!, treeMaterials)
      tree.position.set(x, 0, z)
      castShadows(tree)
      scene!.add(tree)
      risers.push({ object: tree, delay: 0.26 + idx * 0.05 })
    })

    if (isReducedMotion) {
      phase = 'idle'
      yaw = 0
      pitch = INSPECT_REST_PITCH
      dist = INSPECT_REST_DIST
    } else {
      phase = 'in'
      phaseMs = 0
      pitch = INSPECT_INTRO_PITCH
      dist = introDist
      risers.forEach(({ object }) => object.scale.set(1, 0.001, 1))
    }

    timer = new THREE.Timer()
    timer.connect(document)
    syncLoop()

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(([entry]) => {
        if (!entry || !renderer || !camera) return
        const { width, height } = entry.contentRect
        if (width <= 0 || height <= 0) return
        viewW = width
        viewH = height
        renderer.setSize(width, height)
        hd2d?.setSize(width, height)
        invalidate()
      })
      resizeObserver.observe(container)
    }
  }

  // ******************************
  // FRAME
  // ******************************
  const applyRise = (progress: number, sinking: boolean) => {
    risers.forEach(({ object, delay }) => {
      const scale = sinking
        ? 1 - easeInCubic(progress * 1.4 - delay * 0.4)
        : easeOutBack((progress - delay) / Math.max(0.2, 1 - delay))
      object.scale.y = Math.max(0.001, scale)
    })
  }

  const setViewCenter = (px: { x: number; y: number }) => {
    if (!camera) return
    if (px.x === lastViewCenterX && px.y === lastViewCenterY && viewW === lastViewW && viewH === lastViewH) {
      return
    }
    lastViewCenterX = px.x
    lastViewCenterY = px.y
    lastViewW = viewW
    lastViewH = viewH
    camera.setViewOffset(viewW, viewH, viewW / 2 - px.x, viewH / 2 - px.y, viewW, viewH)
  }

  const renderFrame = () => {
    pendingFrame = 0
    if (!renderer || !scene || !camera || !timer) return
    timer.update()
    const delta = Math.min(0.05, timer.getDelta())
    const elapsed = timer.getElapsed()
    const rest = restPx()
    let viewCenter = rest
    // How much of the HD-2D lens shows: none on the flat tile, all of it once tilted into the meadow
    let lens = 1

    if (phase === 'in') {
      phaseMs += delta * 1000
      const progress = Math.min(1, phaseMs / TILT_IN_MS)
      const eased = easeOutCubic(progress)
      pitch = lerp(INSPECT_INTRO_PITCH, targetPitch, eased)
      yaw = lerp(0, targetYaw, eased)
      dist = lerp(introDist, INSPECT_REST_DIST, eased)
      viewCenter = { x: lerp(introPx.x, rest.x, eased), y: lerp(introPx.y, rest.y, eased) }
      lens = eased
      applyRise(progress, false)
      if (progress >= 1) phase = 'idle'
    } else if (phase === 'out') {
      phaseMs += delta * 1000
      const progress = Math.min(1, phaseMs / TILT_OUT_MS)
      const eased = easeOutCubic(progress)
      pitch = lerp(outStart.pitch, INSPECT_INTRO_PITCH, eased)
      yaw = lerp(outStart.yaw, 0, eased)
      dist = lerp(outStart.dist, introDist, eased)
      lookAt.lerpVectors(outStart.lookAt, lookAtGoal.set(0, FOCUS_HEIGHT, 0), eased)
      viewCenter = { x: lerp(rest.x, introPx.x, eased), y: lerp(rest.y, introPx.y, eased) }
      lens = 1 - eased
      applyRise(progress, true)
      if (progress >= 1) {
        const done = onOutDone
        onOutDone = null
        renderer.setAnimationLoop(null)
        done?.()
        return
      }
    } else {
      const damp = isReducedMotion ? 1 : 1 - Math.exp(-8 * delta)
      yaw += (targetYaw - yaw) * damp
      pitch += (targetPitch - pitch) * damp
      dist += (INSPECT_REST_DIST - dist) * damp
      lookAt.lerp(lookAtGoal, damp)
    }

    camera.position.set(
      lookAt.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      lookAt.y + Math.sin(pitch) * dist,
      lookAt.z + Math.cos(yaw) * Math.cos(pitch) * dist
    )
    camera.lookAt(lookAt)
    setViewCenter(viewCenter)

    // Sprites face the camera; while settled they breathe a little (frozen under reduced motion)
    members.forEach((member, idx) => {
      member.sprite.quaternion.copy(camera!.quaternion)
      const bob = phase === 'idle' && !isReducedMotion ? Math.sin(elapsed * 2.6 + idx * 0.9) * 0.05 : 0
      member.sprite.position.y = FOCUS_HEIGHT + bob
    })

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = dist + 5
      scene.fog.far = dist + 38
    }
    if (hd2d) {
      hd2d.setFocus(viewCenter.y / viewH, lens)
      hd2d.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  const focusOn = (id: number) => {
    const member = members.find((m) => m.id === id)
    if (!member) return
    lookAtGoal.copy(member.position)
    if (isReducedMotion) {
      lookAt.copy(lookAtGoal)
      invalidate()
    }
  }

  // ******************************
  // POINTER: drag to orbit, tap a family member to look at it
  // ******************************
  const raycaster = new THREE.Raycaster()

  const pickAt = (clientX: number, clientY: number) => {
    const container = options.containerRef.value
    if (!container || !camera) return
    const box = container.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1
    )
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(
      members.filter((m) => m.sprite.visible).map((m) => m.sprite),
      false
    )[0]
    const id = hit?.object.userData.pokemonId
    if (typeof id === 'number') options.onPick(id)
  }

  const handlePointerDown = (event: PointerEvent) => {
    if (phase === 'out' || pointerId !== null) return
    pointerId = event.pointerId
    pointerStartX = lastX = event.clientX
    pointerStartY = lastY = event.clientY
    hasDragged = false
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId || phase === 'out') return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    lastX = event.clientX
    lastY = event.clientY
    if (Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) > 6) hasDragged = true
    if (!hasDragged) return
    const next = clampOrbit(targetYaw - dx * 0.008, targetPitch + dy * 0.006)
    targetYaw = next.yaw
    targetPitch = next.pitch
    if (isReducedMotion) invalidate()
  }

  const handlePointerUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    pointerId = null
    if (!hasDragged && phase !== 'out') pickAt(event.clientX, event.clientY)
  }

  /** Tilt back up to the tile, sink the scenery, then call `onDone` (at once under reduced motion) */
  const tiltOutAndClose = (onDone: () => void) => {
    if (!renderer || isReducedMotion || !isWebGLSupported.value) {
      onDone()
      return
    }
    if (phase === 'out') return
    outStart = { yaw, pitch, dist, lookAt: lookAt.clone() }
    phase = 'out'
    phaseMs = 0
    onOutDone = onDone
  }

  // ******************************
  // LIFECYCLE
  // ******************************
  const syncLoop = () => {
    if (!renderer) return
    const shouldRun = !isDisposed && !document.hidden
    renderer.setAnimationLoop(shouldRun && !isReducedMotion ? renderFrame : null)
    if (shouldRun && isReducedMotion) invalidate()
  }

  function invalidate() {
    if (!renderer || isDisposed || pendingFrame || !isReducedMotion || document.hidden) return
    pendingFrame = requestAnimationFrame(renderFrame)
  }

  const handleContextLost = (event: Event) => {
    event.preventDefault()
    isWebGLSupported.value = false
  }

  const dispose = () => {
    isDisposed = true
    if (pendingFrame) {
      cancelAnimationFrame(pendingFrame)
      pendingFrame = 0
    }
    document.removeEventListener('visibilitychange', syncLoop)
    resizeObserver?.disconnect()
    resizeObserver = null
    timer?.dispose()
    timer = null
    renderer?.setAnimationLoop(null)

    if (scene) disposeObjectTree(scene)
    hd2d?.dispose()
    hd2d = null
    centerTextures?.dispose()
    floorTexture?.dispose()
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      disposeRenderer(renderer)
    }
    members.length = 0
    risers.length = 0
    renderer = null
    scene = null
    camera = null
  }

  watch(options.focusId, focusOn)
  watch(options.caughtIds, updateCaughtRings)

  onMounted(() => {
    if (!isWebGLSupported.value) return
    buildScene()
    focusOn(options.focusId.value)
    document.addEventListener('visibilitychange', syncLoop)
  })

  onBeforeUnmount(dispose)

  return {
    isWebGLSupported,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    tiltOutAndClose
  }
}
