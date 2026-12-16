import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import {
  createPokemonCenterTextureSet,
  createToonGradientMap,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import {
  buildPokemonCenter,
  buildVoxelTree,
  createMeadowTileTexture,
  disposeObjectTree,
  disposeRenderer,
  loadSpriteTexture,
  measureFootGap,
  readToken
} from '@/utils/meadowScene'
import {
  addHd2dLights,
  castShadows,
  createHd2dPipeline,
  createShadowCatcher,
  type Hd2dPipeline
} from '@/utils/hd2dScene'
import type { SpriteType, ThemeMode } from '@/types'

// ******************************
// CONSTANTS & PURE HELPERS
// ******************************
const FOV = 40
const SPRITE_SIZE = 1.7
const PEDESTAL_TOP = 0.22
const SPRITE_LIFT = 0.06
/** Height of a sprite's centre above the meadow: the point the camera looks at */
const FOCUS_HEIGHT = PEDESTAL_TOP + SPRITE_SIZE * 0.46
const FAMILY_SPACING = 2.1
const FLOOR_SIZE = 90
const FLOOR_TILE_WORLD = 1.8

export const INSPECT_REST_PITCH = 0.04
export const INSPECT_REST_DIST = 10
const MIN_YAW = -0.95
const MAX_YAW = 0.95
const MIN_PITCH = 0.02
const MAX_PITCH = 1.1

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

/** Where a sprite's centre sits so its lowest visible pixel rests just above the pedestal */
export const spriteRestY = (footGap: number) => PEDESTAL_TOP + SPRITE_LIFT + SPRITE_SIZE * (0.5 - footGap)

export const clampOrbit = (yaw: number, pitch: number) => ({
  yaw: Math.min(MAX_YAW, Math.max(MIN_YAW, yaw)),
  pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch))
})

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
  baseY: number
}

// ******************************
// COMPOSABLE
// ******************************
export const usePokemonInspectScene = (options: InspectSceneOptions) => {
  const isWebGLSupported = ref(isWebGLAvailable())
  const isReady = ref(false)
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

  // Camera state
  let phase: 'hold' | 'idle' = 'hold'
  let yaw = 0
  let pitch = INSPECT_REST_PITCH
  let targetYaw = 0
  let targetPitch = INSPECT_REST_PITCH
  const lookAt = new THREE.Vector3(0, FOCUS_HEIGHT, 0)
  const lookAtGoal = new THREE.Vector3(0, FOCUS_HEIGHT, 0)

  // Pointer
  let pointerId: number | null = null
  let pointerStartX = 0
  let pointerStartY = 0
  let lastX = 0
  let lastY = 0
  let hasDragged = false

  // ******************************
  // BUILDERS
  // ******************************
  const createMeadowFloor = (onReady: () => void) => {
    const texture = createMeadowTileTexture(() => !isDisposed, onReady)
    const repeat = FLOOR_SIZE / FLOOR_TILE_WORLD
    texture.repeat.set(repeat, repeat)
    return texture
  }

  const buildFamily = (gradientMap: THREE.Texture): Promise<void>[] => {
    if (!scene) return []
    const originIndex = Math.max(0, options.familyIds.indexOf(options.originId))
    const layout = computeFamilyLayout(options.familyIds.length, originIndex)
    const pedestalMaterial = new THREE.MeshToonMaterial({ gradientMap, color: readToken('meadow-wall', '#e6eeeb') })
    const pedestalGeometry = new THREE.CylinderGeometry(0.62, 0.7, PEDESTAL_TOP, 20)
    const ringGeometry = new THREE.TorusGeometry(0.64, 0.05, 6, 28)
    const spriteGeometry = new THREE.PlaneGeometry(SPRITE_SIZE, SPRITE_SIZE)

    return options.familyIds.map((id, idx) => {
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
      const member: FamilyMember = {
        id,
        group,
        sprite,
        ringMaterial,
        position: new THREE.Vector3(x, FOCUS_HEIGHT, z),
        baseY: FOCUS_HEIGHT
      }
      members.push(member)

      return loadSpriteTexture(id, options.spriteStyle, options.isShiny ?? true).then((texture) => {
        if (isDisposed || !texture) {
          texture?.dispose()
          return
        }
        spriteMaterial.map = texture
        spriteMaterial.needsUpdate = true
        member.baseY = spriteRestY(measureFootGap(texture.image as CanvasImageSource))
        sprite.position.y = member.baseY
        sprite.visible = true
        invalidate()
      })
    })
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

  const buildScene = async () => {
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

    const isDark = options.mode === 'dark'
    const surface = readToken('surface-0', isDark ? '#0d1a16' : '#e3f2e8')
    scene = new THREE.Scene()
    scene.background = new THREE.Color(surface)
    // Depth haze: things far behind the focus fade into the page colour (distances follow the camera)
    scene.fog = new THREE.Fog(surface, INSPECT_REST_DIST + 5, INSPECT_REST_DIST + 38)
    camera = new THREE.PerspectiveCamera(FOV, viewW / viewH, 0.1, 220)
    hd2d = createHd2dPipeline(renderer, scene, camera, {
      width: viewW,
      height: viewH,
      mode: options.mode,
      isOpaque: true
    })
    hd2d.setFocus(options.restFocusY, 1)
    const sun = addHd2dLights(renderer, scene, options.mode, 13)
    // The background buildings, trees, pedestals, and lights are static; bake the shadow map once after sprites land
    renderer.shadowMap.autoUpdate = false

    const gradientMap = createToonGradientMap()
    centerTextures = createPokemonCenterTextureSet(options.mode)

    const floorReady = new Promise<void>((resolve) => {
      floorTexture = createMeadowFloor(resolve)
    })
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE),
      new THREE.MeshBasicMaterial({ map: floorTexture! })
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor, createShadowCatcher(FLOOR_SIZE, options.mode))

    const spritesReady = buildFamily(gradientMap)
    focusOn(options.focusId.value)
    updateCaughtRings()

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

    const center = buildPokemonCenter(gradientMap, centerTextures, options.mode)
    center.position.set(midX, 0, backZ - 3.6)
    castShadows(center)
    scene.add(center)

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
    const trunkGeos: THREE.BufferGeometry[] = []
    const foliageGeos: THREE.BufferGeometry[] = []
    treeSpots.forEach(([x, z]) => {
      const tree = buildVoxelTree(gradientMap, centerTextures!, treeMaterials)
      tree.position.set(x, 0, z)
      tree.updateMatrixWorld(true)
      tree.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return
        const baked = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        const flat = baked.index ? baked.toNonIndexed() : baked
        if (flat !== baked) baked.dispose()
        flat.clearGroups()
        mesh.geometry.dispose()
        if (mesh.material === treeMaterials.trunk) trunkGeos.push(flat)
        else foliageGeos.push(flat)
      })
    })
    for (const [geos, mat] of [
      [trunkGeos, treeMaterials.trunk],
      [foliageGeos, treeMaterials.foliage]
    ] as const) {
      if (!geos.length) continue
      const merged = geos.length === 1 ? geos[0]! : mergeGeometries(geos)
      if (merged) {
        if (geos.length > 1) geos.forEach((geo) => geo.dispose())
        const mesh = new THREE.Mesh(merged, mat)
        castShadows(mesh)
        scene.add(mesh)
      } else {
        geos.forEach((geo) => {
          const mesh = new THREE.Mesh(geo, mat)
          castShadows(mesh)
          scene!.add(mesh)
        })
      }
    }

    timer = new THREE.Timer()
    timer.connect(document)

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(([entry]) => {
        if (!entry || !renderer || !camera) return
        const { width, height } = entry.contentRect
        if (width <= 0 || height <= 0) return
        viewW = width
        viewH = height
        renderer.setSize(width, height)
        hd2d?.setSize(width, height)
        hd2d?.setFocus(options.restFocusY, 1)
        invalidate()
      })
      resizeObserver.observe(container)
    }

    await Promise.all([floorReady, ...spritesReady])
    if (isDisposed || !renderer || !scene || !camera) return
    lookAt.copy(lookAtGoal)
    placeCamera()
    try {
      await renderer.compileAsync(scene, camera)
    } catch {
      renderer.compile(scene, camera)
    }
    if (isDisposed || !renderer) return
    renderer.shadowMap.needsUpdate = true
    drawFrame()
    isReady.value = true
  }

  // ******************************
  // FRAME
  // ******************************
  const setViewCenter = (cx: number, cy: number) => {
    if (!camera) return
    if (cx === lastViewCenterX && cy === lastViewCenterY && viewW === lastViewW && viewH === lastViewH) {
      return
    }
    lastViewCenterX = cx
    lastViewCenterY = cy
    lastViewW = viewW
    lastViewH = viewH
    camera.setViewOffset(viewW, viewH, viewW / 2 - cx, viewH / 2 - cy, viewW, viewH)
  }

  const placeCamera = () => {
    if (!camera) return
    camera.position.set(
      lookAt.x + Math.sin(yaw) * Math.cos(pitch) * INSPECT_REST_DIST,
      lookAt.y + Math.sin(pitch) * INSPECT_REST_DIST,
      lookAt.z + Math.cos(yaw) * Math.cos(pitch) * INSPECT_REST_DIST
    )
    camera.lookAt(lookAt)
    setViewCenter(viewW / 2, viewH * options.restFocusY)
    members.forEach((member) => member.sprite.quaternion.copy(camera!.quaternion))
  }

  const drawFrame = () => {
    if (!renderer || !scene || !camera) return
    if (hd2d) {
      hd2d.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  const renderFrame = () => {
    pendingFrame = 0
    if (!renderer || !scene || !camera || !timer) return
    timer.update()
    const delta = Math.min(0.05, timer.getDelta())
    const elapsed = timer.getElapsed()
    const damp = isReducedMotion ? 1 : 1 - Math.exp(-8 * delta)

    yaw += (targetYaw - yaw) * damp
    pitch += (targetPitch - pitch) * damp
    lookAt.lerp(lookAtGoal, damp)
    placeCamera()

    // Sprites face the camera; while settled they breathe a little (frozen under reduced motion)
    members.forEach((member, idx) => {
      const bob = phase === 'idle' && !isReducedMotion ? Math.sin(elapsed * 2.6 + idx * 0.9) * 0.05 : 0
      member.sprite.position.y = member.baseY + bob
    })

    drawFrame()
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
    if (phase === 'hold' || pointerId !== null) return
    pointerId = event.pointerId
    pointerStartX = lastX = event.clientX
    pointerStartY = lastY = event.clientY
    hasDragged = false
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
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
    if (!hasDragged) pickAt(event.clientX, event.clientY)
  }

  const reveal = () => {
    if (phase !== 'hold') return
    phase = 'idle'
    syncLoop()
  }

  // ******************************
  // LIFECYCLE
  // ******************************
  const syncLoop = () => {
    if (!renderer) return
    const shouldRun = !isDisposed && !document.hidden && phase !== 'hold'
    renderer.setAnimationLoop(shouldRun && !isReducedMotion ? renderFrame : null)
    if (shouldRun && isReducedMotion) invalidate()
  }

  function invalidate() {
    if (!renderer || isDisposed || pendingFrame || !isReducedMotion || document.hidden || phase === 'hold') return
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
    renderer = null
    scene = null
    camera = null
  }

  watch(options.focusId, focusOn)
  watch(options.caughtIds, updateCaughtRings)

  onMounted(() => {
    if (!isWebGLSupported.value) return
    void buildScene()
    document.addEventListener('visibilitychange', syncLoop)
  })

  onBeforeUnmount(dispose)

  return {
    isWebGLSupported,
    isReady,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    reveal
  }
}
