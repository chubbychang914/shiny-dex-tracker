import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import gsap from 'gsap'
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { BOX_DRAG_START_PX } from '@/utils/boxTransition'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import { createToonGradientMap, createTreeTextureSet, type TreeTextureSet } from '@/utils/pokemonCenterTexture'
import {
  createMeadowTileTexture,
  createRoamer,
  createRoamerShadowParts,
  disposeObjectTree,
  disposeRenderer,
  revealRoamer,
  stepRoamer,
  stepRoamerAppear,
  type Roamer
} from '@/utils/meadowScene'
import {
  addHd2dLights,
  castShadows,
  createHd2dPipeline,
  createShadowCatcher,
  type Hd2dPipeline
} from '@/utils/hd2dScene'
import {
  buildOutlines,
  buildRoomDiorama,
  createOutlineMaterial,
  steadyPixelTexture,
  type RoomGameGroup,
  type WallSign
} from '@/utils/gameRoomDioramas'
import {
  HEADER_PITCH,
  HEADER_YAW,
  headerBandTarget,
  isRoomVisible,
  isSpringAtRest,
  nearestSlot,
  neighborRoomSlot,
  pickRoomPoint,
  ROOM_PITCH,
  ROOM_SIZE,
  ROOM_YAW,
  roomCentre,
  roomSpacing,
  ROW_VISIBLE_RANGE,
  SLAB_HEIGHT,
  snapSlot,
  springStep,
  STATS_HEADER_RATIO,
  WALL_HEIGHT,
  wrapIndex
} from '@/utils/gameRoomRow'
import type { SpriteType, ThemeMode } from '@/types'

// ******************************
// CONSTANTS
// ******************************
const ROAMER_SIZE = 1.6
const ROAM_SPEED = 0.45
const FOV = 30
/** The resting room fills this much of the stage (fraction of each half-axis) */
const FIT_X = 0.88
const FIT_Y = 0.9
const MSAA_SAMPLES = 4
const SHADOW_MAP_WIDTH = 2048
/** How far the sun stands from what it lights */
const SUN_DISTANCE = 24

// ******************************
// TYPES
// ******************************
export type RoomFace = {
  group: RoomGameGroup
  label: string
  mascotIds: readonly number[]
}

export type GameRoomSceneOptions = {
  containerRef: Ref<HTMLElement | null>
  /** The games in row order. Their groups are fixed for the life of the scene; labels may change. */
  faces: Ref<readonly RoomFace[]>
  initialIndex: number
  /** Start framed in the top stats header band (e.g., deep link to ?view=stats) */
  initialOpen?: boolean
  spriteStyle: SpriteType
  isShiny?: boolean
  mode: ThemeMode
  /** The row committed to a game (an index into `faces`): on release or an arrow, while it is still sliding there */
  onSelect: (index: number) => void
  /** The front room was tapped */
  onOpen: () => void
  /** WebGL went away: show the 2D deck instead */
  onContextLost: () => void
}

type Room = {
  root: THREE.Group
  roamers: Roamer[]
  sign: WallSign
}

// ******************************
// COMPOSABLE
// ******************************
export const useGameRoomScene = (options: GameRoomSceneOptions) => {
  const isWebGLSupported = ref(isWebGLAvailable())
  const isReducedMotion = prefersReducedMotion()
  const maxUploadsPerFrame = options.spriteStyle === 'home' || options.spriteStyle === 'artwork' ? 1 : 2
  const count = options.faces.value.length

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let timer: THREE.Timer | null = null
  let hd2d: Hd2dPipeline | null = null
  let treeTextures: TreeTextureSet | null = null
  let grassTexture: THREE.CanvasTexture | null = null
  let roamerParts: ReturnType<typeof createRoamerShadowParts> | null = null
  let outlineMaterial: LineMaterial | null = null
  let lamp: THREE.PointLight | null = null
  let sun: THREE.DirectionalLight | null = null
  let catcher: THREE.Mesh | null = null
  let resizeObserver: ResizeObserver | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let isDisposed = false
  let isOnScreen = true
  let isActive = true
  let pendingFrame = 0
  const rooms: Room[] = []
  const pendingReveals: { roamer: Roamer; texture: THREE.Texture }[] = []

  // Row motion: position is the scroll in slots (unbounded: the row loops); the spring pulls it to the `target` slot
  let position = Math.min(Math.max(0, options.initialIndex), Math.max(0, count - 1))
  let velocity = 0
  let target = position
  let selectedIndex = position
  let isSpringing = false

  // Camera: 0 = resting in front of the room, 1 = framed in the live stats header
  let isStatsOpen = Boolean(options.initialOpen)
  const dive = { t: isStatsOpen ? 1 : 0 }
  let diveTween: gsap.core.Tween | null = null
  // Resting and header camera, relative to the front room's centre (found by fitRest)
  const restOffset = new THREE.Vector3()
  const restLook = new THREE.Vector3()
  const headerOffset = new THREE.Vector3()
  const headerLook = new THREE.Vector3()
  /** Screen px between neighbouring rooms, so a drag moves the row 1:1 with the finger */
  let pxPerRoom = 300

  // Pointer
  let pointerId: number | null = null
  let startX = 0
  let startPosition = 0
  let startSlot = 0
  let lastX = 0
  let lastTime = 0
  let isDragging = false

  // Reused per frame
  const centre = new THREE.Vector3()
  const lookAt = new THREE.Vector3()
  const projected = new THREE.Vector3()
  const viewDir = new THREE.Vector3()
  const headerDir = new THREE.Vector3()
  // The sun keeps one direction and follows the front room; its shadow box moves in whole shadow-map texels, so
  // shadows hold still while the row slides
  const sunDirection = new THREE.Vector3()
  const sunRight = new THREE.Vector3()
  const sunUp = new THREE.Vector3()
  const sunTexel = { x: 0.02, y: 0.02 }
  const sunCentre = new THREE.Vector3()
  /**
   * A room's silhouette points (room space): the slab's eight corners and the tops of the two walls. The empty
   * front-right air above the floor isn't part of it, so the framing and the tap box hug what is drawn.
   */
  const half = ROOM_SIZE / 2
  const corners = [
    ...[-SLAB_HEIGHT, 0].flatMap((y) =>
      [-half, half].flatMap((x) => [-half, half].map((z) => new THREE.Vector3(x, y, z)))
    ),
    new THREE.Vector3(-half, WALL_HEIGHT, -half),
    new THREE.Vector3(half, WALL_HEIGHT, -half),
    new THREE.Vector3(-half, WALL_HEIGHT, half)
  ]

  const setCentre = (at: number) => {
    const { x, z } = roomCentre(at)
    centre.set(x, 0, z)
  }

  const pickRoomRoamPoint = () => pickRoomPoint(Math.random(), Math.random())

  const flushPendingReveals = (limit: number) => {
    let uploaded = 0
    while (uploaded < limit && pendingReveals.length > 0) {
      const next = pendingReveals.shift()!
      renderer?.initTexture(next.texture)
      revealRoamer(next.roamer, next.texture, isReducedMotion)
      uploaded += 1
    }
  }

  // ******************************
  // BUILD
  // ******************************
  const buildRooms = (gradientMap: THREE.Texture) => {
    if (!scene || !treeTextures || !renderer || !outlineMaterial) return
    roamerParts = createRoamerShadowParts(ROAMER_SIZE)
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    grassTexture = steadyPixelTexture(createMeadowTileTexture(() => !isDisposed, invalidate))
    grassTexture.repeat.set(0.5, 0.5)
    options.faces.value.forEach((face, i) => {
      const diorama = buildRoomDiorama(
        face.group,
        gradientMap,
        treeTextures!,
        options.mode,
        anisotropy,
        () => !isDisposed,
        grassTexture!
      )
      castShadows(diorama.group)
      const outlines = buildOutlines(diorama.group, outlineMaterial!)
      // Placed each frame in the slot nearest the scroll position (the row loops)
      const root = new THREE.Group()
      root.add(diorama.group, outlines)
      scene!.add(root)

      const room: Room = { root, roamers: [], sign: diorama.sign }
      face.mascotIds.forEach((id, idx) => {
        room.roamers.push(
          createRoamer(root, {
            id,
            spriteStyle: options.spriteStyle,
            isShiny: options.isShiny,
            size: ROAMER_SIZE,
            phase: idx * 1.9 + i,
            pickPoint: pickRoomRoamPoint,
            shadowParts: roamerParts!,
            isAlive: () => !isDisposed,
            onTextureReady: (roamer, texture) => {
              pendingReveals.push({ roamer, texture })
              if (isReducedMotion) {
                flushPendingReveals(Infinity)
                invalidate()
              }
            }
          })
        )
      })
      rooms.push(room)
    })
    drawSigns()
  }

  const drawSigns = () => {
    options.faces.value.forEach((face, idx) => rooms[idx]?.sign.draw(face.label))
    invalidate()
  }

  /**
   * The sun lights the rooms from the camera's side. Its shadow box covers every room that can be on screen around
   * the front one (ROW_VISIBLE_RANGE each way) and moves with it (followSun).
   */
  const setUpSun = (light: THREE.DirectionalLight) => {
    sun = light
    const azimuth = ROOM_YAW + 0.55
    sunDirection.set(Math.sin(azimuth), 1.3, Math.cos(azimuth)).normalize()

    // The light's view, standing SUN_DISTANCE out from the origin: its axes snap the box, its bounds size it
    const origin = new THREE.Vector3()
    const eye = sunDirection.clone().multiplyScalar(SUN_DISTANCE)
    const orientation = new THREE.Matrix4().lookAt(eye, origin, new THREE.Vector3(0, 1, 0))
    sunRight.setFromMatrixColumn(orientation, 0)
    sunUp.setFromMatrixColumn(orientation, 1)
    const view = orientation.clone().setPosition(eye).invert()
    const box = new THREE.Box3()
    const point = new THREE.Vector3()
    for (const slot of [-ROW_VISIBLE_RANGE, 0, ROW_VISIBLE_RANGE]) {
      const { x, z } = roomCentre(slot)
      corners.forEach((corner) => box.expandByPoint(point.set(corner.x + x, corner.y, corner.z + z).applyMatrix4(view)))
    }
    // The tallest set pieces rise above the walls
    const margin = 1.2
    const shadowCamera = light.shadow.camera
    shadowCamera.left = box.min.x - margin
    shadowCamera.right = box.max.x + margin
    shadowCamera.bottom = box.min.y - margin
    shadowCamera.top = box.max.y + margin
    shadowCamera.near = Math.max(0.1, -box.max.z - margin)
    shadowCamera.far = -box.min.z + margin
    shadowCamera.updateProjectionMatrix()
    const width = shadowCamera.right - shadowCamera.left
    const height = shadowCamera.top - shadowCamera.bottom
    const mapHeight = THREE.MathUtils.clamp(Math.round((SHADOW_MAP_WIDTH * height) / width), 512, 2048)
    light.shadow.mapSize.set(SHADOW_MAP_WIDTH, mapHeight)
    sunTexel.x = width / SHADOW_MAP_WIDTH
    sunTexel.y = height / mapHeight
  }

  /** Moves the sun (and the shadow catcher) with the front room, in whole shadow-map texels */
  const followSun = () => {
    if (!sun) return
    const across = centre.dot(sunRight)
    const up = centre.dot(sunUp)
    sunCentre
      .copy(centre)
      .addScaledVector(sunRight, Math.round(across / sunTexel.x) * sunTexel.x - across)
      .addScaledVector(sunUp, Math.round(up / sunTexel.y) * sunTexel.y - up)
    sun.target.position.copy(sunCentre)
    sun.target.updateMatrixWorld()
    sun.position.copy(sunCentre).addScaledVector(sunDirection, SUN_DISTANCE)
    catcher?.position.set(sunCentre.x, -SLAB_HEIGHT + 0.005, sunCentre.z)
  }

  const buildScene = () => {
    const container = options.containerRef.value
    if (!container) return
    const width = container.clientWidth || 360
    const height = container.clientHeight || 420

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' })
    } catch {
      isWebGLSupported.value = false
      options.onContextLost()
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    // Transparent: the rooms stand on the page's own meadow
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    container.appendChild(renderer.domElement)

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 120)
    hd2d = createHd2dPipeline(renderer, scene, camera, {
      width,
      height,
      mode: options.mode,
      isOpaque: false,
      // Just a breath of tilt-shift: the room itself stays sharp
      blurPx: 1,
      samples: MSAA_SAMPLES
    })
    setUpSun(addHd2dLights(renderer, scene, options.mode, ROOM_SIZE))
    // A warm lamp in the front room's corner: the selected game is the brightest room
    lamp = new THREE.PointLight(
      options.mode === 'dark' ? 0xffd9a0 : 0xfff1d6,
      options.mode === 'dark' ? 8 : 2,
      ROOM_SIZE * 2.2,
      1.4
    )
    scene.add(lamp)

    const gradientMap = createToonGradientMap()
    treeTextures = createTreeTextureSet(options.mode)
    // Tree foliage and trunks shrink in the distance: keep them from sparkling as the row slides
    steadyPixelTexture(treeTextures.treeFoliage)
    steadyPixelTexture(treeTextures.treeTrunk)
    outlineMaterial = createOutlineMaterial()
    const fontsAlreadyLoaded = document.fonts?.status === 'loaded'
    buildRooms(gradientMap)

    // A shadow catcher under the rooms on screen; it travels with the sun
    catcher = createShadowCatcher(roomSpacing() * (ROW_VISIBLE_RANGE * 2 + 1), options.mode)
    scene.add(catcher)

    resize(width, height)

    // Pre-compile scene & alpha-tested sprite shadow shaders before mascot textures arrive
    const probeRoamer = rooms[0]?.roamers[0]
    const hideProbeAfterWarmup = Boolean(probeRoamer && probeRoamer.appearProgress < 0)
    if (hideProbeAfterWarmup) probeRoamer!.sprite.visible = true
    renderer.compile(scene, camera)
    if (hideProbeAfterWarmup && probeRoamer!.appearProgress < 0) probeRoamer!.sprite.visible = false

    timer = new THREE.Timer()
    timer.connect(document)
    syncLoop()

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(([entry]) => {
        if (!entry) return
        const { width: w, height: h } = entry.contentRect
        if (w <= 0 || h <= 0) return
        resize(w, h)
        invalidate()
      })
      resizeObserver.observe(container)
    }
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(([entry]) => {
        isOnScreen = entry?.isIntersecting ?? true
        syncLoop()
      })
      intersectionObserver.observe(container)
    }
    if (!fontsAlreadyLoaded && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!isDisposed) drawSigns()
      })
    }
  }

  const resize = (width: number, height: number) => {
    if (!renderer || !camera) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height)
    hd2d?.setSize(width, height)
    const ratio = renderer.getPixelRatio()
    outlineMaterial?.resolution.set(width * ratio, height * ratio)
    fitRest(width, height)
  }

  // ******************************
  // CAMERA
  // ******************************
  /** The room's box on screen, in NDC, with the camera where it is now */
  const ndcBox = (roomIndex: number) => {
    const { x, z } = roomCentre(roomIndex)
    const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
    corners.forEach((corner) => {
      projected.set(corner.x + x, corner.y, corner.z + z).project(camera!)
      box.minX = Math.min(box.minX, projected.x)
      box.maxX = Math.max(box.maxX, projected.x)
      box.minY = Math.min(box.minY, projected.y)
      box.maxY = Math.max(box.maxY, projected.y)
    })
    return box
  }

  const solveCamera = (dir: THREE.Vector3, maxHalfX: number, maxHalfY: number, targetCenterY: number) => {
    const look = new THREE.Vector3(0, (WALL_HEIGHT - SLAB_HEIGHT) / 2, 0)
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    let distance = 14
    const place = (d: number) => {
      camera!.position.copy(look).addScaledVector(dir, d)
      camera!.lookAt(look)
      camera!.updateMatrixWorld()
    }
    // Centre, then fit the distance; a couple of rounds settle both
    for (let round = 0; round < 3; round += 1) {
      let near = 2
      let far = 80
      for (let i = 0; i < 28; i += 1) {
        const mid = (near + far) / 2
        place(mid)
        const box = ndcBox(0)
        const fits =
          (box.maxX - box.minX) / 2 <= maxHalfX &&
          (box.maxY - box.minY) / 2 <= maxHalfY &&
          box.minX > -1.5 &&
          box.maxX < 1.5
        if (fits) far = mid
        else near = mid
      }
      distance = far
      place(distance)
      const box = ndcBox(0)
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2)) * distance
      const halfW = halfH * camera!.aspect
      right.setFromMatrixColumn(camera!.matrixWorld, 0)
      up.setFromMatrixColumn(camera!.matrixWorld, 1)
      look.addScaledVector(right, ((box.minX + box.maxX) / 2) * halfW)
      look.addScaledVector(up, ((box.minY + box.maxY) / 2 - targetCenterY) * halfH)
    }
    place(distance)
    return { look, offset: dir.clone().multiplyScalar(distance).add(look) }
  }

  /** Finds both the resting camera and the live stats header camera */
  const fitRest = (stageWidth: number, stageHeight: number) => {
    if (!camera) return
    viewDir.set(
      Math.sin(ROOM_YAW) * Math.cos(ROOM_PITCH),
      Math.sin(ROOM_PITCH),
      Math.cos(ROOM_YAW) * Math.cos(ROOM_PITCH)
    )
    const rest = solveCamera(viewDir, FIT_X, FIT_Y, 0)
    restLook.copy(rest.look)
    restOffset.copy(rest.offset)

    // How far apart neighbouring rooms are on screen (measured in the resting pose)
    projected.set(0, 0, 0).project(camera)
    const x0 = projected.x
    const next = roomCentre(1)
    projected.set(next.x, 0, next.z).project(camera)
    pxPerRoom = Math.max(80, (Math.abs(projected.x - x0) / 2) * stageWidth)

    headerDir.set(
      Math.sin(HEADER_YAW) * Math.cos(HEADER_PITCH),
      Math.sin(HEADER_PITCH),
      Math.cos(HEADER_YAW) * Math.cos(HEADER_PITCH)
    )
    const viewHeight = options.containerRef.value?.closest('.game-rooms')?.clientHeight || stageHeight
    const { centerY, maxHalfY } = headerBandTarget(viewHeight, stageHeight, STATS_HEADER_RATIO)
    const header = solveCamera(headerDir, FIT_X, maxHalfY, centerY)
    headerLook.copy(header.look)
    headerOffset.copy(header.offset)
    placeCamera()
  }

  const placeCamera = () => {
    if (!camera) return
    setCentre(position)
    camera.position.lerpVectors(restOffset, headerOffset, dive.t).add(centre)
    lookAt.lerpVectors(restLook, headerLook, dive.t).add(centre)
    camera.lookAt(lookAt)
    camera.updateMatrixWorld()
  }

  /** The front room's box on screen, clamped to the stage */
  const getOpenRect = (): DOMRect | null => {
    const container = options.containerRef.value
    if (!camera || !container) return null
    placeCamera()
    const box = ndcBox(Math.round(position))
    const rect = container.getBoundingClientRect()
    const minX = Math.max(0, ((box.minX + 1) / 2) * rect.width)
    const maxX = Math.min(rect.width, ((box.maxX + 1) / 2) * rect.width)
    const minY = Math.max(0, ((1 - box.maxY) / 2) * rect.height)
    const maxY = Math.min(rect.height, ((1 - box.minY) / 2) * rect.height)
    return new DOMRect(rect.left + minX, rect.top + minY, Math.max(0, maxX - minX), Math.max(0, maxY - minY))
  }

  // ******************************
  // FRAME
  // ******************************
  const renderFrame = () => {
    pendingFrame = 0
    if (!renderer || !scene || !camera || !timer) return
    timer.update()
    const delta = Math.min(0.05, timer.getDelta())
    const elapsed = timer.getElapsed()

    flushPendingReveals(isReducedMotion ? Infinity : maxUploadsPerFrame)

    if (isSpringing) {
      const next = springStep({ value: position, velocity }, target, delta)
      position = next.value
      velocity = next.velocity
      if (isSpringAtRest(next, target)) settle()
    }
    placeCamera()
    followSun()
    lamp?.position.set(centre.x - ROOM_SIZE * 0.15, WALL_HEIGHT * 0.85, centre.z - ROOM_SIZE * 0.1)

    const activeSlot = Math.round(position)
    rooms.forEach((room, idx) => {
      // Each game stands in its slot nearest the scroll position, so the row loops; rooms off screen aren't drawn
      const slot = nearestSlot(idx, position, count)
      const spreadSlot = neighborRoomSlot(slot, activeSlot, position, dive.t)
      const { x, z } = roomCentre(spreadSlot)
      room.root.position.set(x, 0, z)
      room.root.visible = (dive.t < 0.98 || slot === activeSlot) && isRoomVisible(slot, position)
      if (!room.root.visible) return
      const walks = !isReducedMotion && Math.abs(slot - position) < 1.1
      room.roamers.forEach((roamer) => {
        if (walks) stepRoamer(roamer, delta, elapsed, ROAM_SPEED, pickRoomRoamPoint)
        else if (!isReducedMotion) stepRoamerAppear(roamer, delta)
        roamer.sprite.quaternion.copy(camera!.quaternion)
      })
    })

    if (hd2d) {
      // The lens focuses on the front room's floor
      projected.copy(centre).project(camera)
      hd2d.setFocus((1 - projected.y) / 2, 1)
      hd2d.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  const settle = () => {
    position = target
    velocity = 0
    isSpringing = false
  }

  /** The card, pills and accent follow the game the row is heading to, not the end of the spring's tail */
  const commit = (index: number) => {
    if (index === selectedIndex) return
    selectedIndex = index
    options.onSelect(index)
  }

  const isLooping = () => !isDisposed && isOnScreen && isActive && !document.hidden && !!renderer

  /** Render continuously while on screen and active; with reduced motion, only when something changes */
  const syncLoop = () => {
    if (!renderer) return
    const shouldRun = isLooping()
    renderer.setAnimationLoop(shouldRun && !isReducedMotion ? renderFrame : null)
    if (shouldRun && isReducedMotion) invalidate()
  }

  /** Draw one frame soon, when the loop isn't already running */
  function invalidate() {
    if (!renderer || isDisposed || pendingFrame) return
    if (isLooping() && !isReducedMotion) return
    pendingFrame = requestAnimationFrame(renderFrame)
  }

  // ******************************
  // SLIDE
  // ******************************
  /** Spring the row to `slot`; the game it shows is selected straight away */
  const springTo = (slot: number) => {
    target = slot
    commit(wrapIndex(slot, count))
    if (isReducedMotion) {
      settle()
      invalidate()
      return
    }
    isSpringing = true
  }

  /** Slide to game `index`, the short way round the loop */
  const goTo = (index: number) => {
    if (index < 0 || index >= count) return
    const slot = nearestSlot(index, target, count)
    if (!isSpringing && slot === target && Math.abs(position - slot) < 1e-6) return
    springTo(slot)
  }

  /** One game left (-1) or right (+1); past the last game comes the first */
  const goBy = (direction: 1 | -1) => {
    if (count < 2) return
    springTo(Math.round(target) + direction)
  }

  // ******************************
  // POINTER: drag sideways to slide the row, tap the front room to open it, a neighbour to go to it
  // ******************************
  const handlePointerDown = (event: PointerEvent) => {
    if (pointerId !== null || isStatsOpen || dive.t > 0.05 || event.button > 0) return
    pointerId = event.pointerId
    startX = event.clientX
    lastX = event.clientX
    lastTime = event.timeStamp
    startPosition = position
    isDragging = false
    try {
      // Keep the drag when the finger leaves the stage
      ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
    } catch {
      // The pointer already went away: the drag still works while it stays over the stage
    }
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    const dx = event.clientX - startX
    if (!isDragging && Math.abs(dx) < BOX_DRAG_START_PX) return
    if (!isDragging) {
      isDragging = true
      isSpringing = false
      startPosition = position
      startSlot = Math.round(target)
      startX = event.clientX
    }
    // Finger left = the next room comes in from the right
    // A single game has nowhere to slide to
    const next = count < 2 ? startPosition : startPosition - (event.clientX - startX) / pxPerRoom
    const dt = Math.max(1, event.timeStamp - lastTime) / 1000
    // Smoothed release velocity (rooms/s)
    velocity = velocity * 0.4 + ((-(event.clientX - lastX) / pxPerRoom) * 0.6) / dt
    lastX = event.clientX
    lastTime = event.timeStamp
    position = next
    invalidate()
  }

  const handlePointerUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    pointerId = null
    if (isDragging) {
      isDragging = false
      // A finger that stopped before lifting doesn't flick
      if (event.timeStamp - lastTime > 90) velocity = 0
      springTo(count < 2 ? startSlot : snapSlot(position, velocity, startSlot))
      return
    }
    velocity = 0
    if (event.type === 'pointercancel') return
    const rect = getOpenRect()
    if (!rect) return
    if (event.clientX < rect.left) goBy(-1)
    else if (event.clientX > rect.right) goBy(1)
    else if (!isSpringing && event.clientY >= rect.top && event.clientY <= rect.bottom) options.onOpen()
  }

  // ******************************
  // STATS HEADER (live diorama framing)
  // ******************************
  const setStatsOpen = (open: boolean, instant = false) => {
    isStatsOpen = open
    if (open) {
      if (isSpringing) {
        position = target
        settle()
      }
      pointerId = null
      isDragging = false
    }
    const to = open ? 1 : 0
    diveTween?.kill()
    if (instant || isReducedMotion) {
      dive.t = to
      invalidate()
      return
    }
    diveTween = gsap.to(dive, {
      t: to,
      duration: open ? 0.44 : 0.42,
      ease: open ? 'power3.out' : 'back.out(1.15)',
      onUpdate: invalidate
    })
  }

  // ******************************
  // LIFECYCLE
  // ******************************
  const setActive = (active: boolean) => {
    isActive = active
    syncLoop()
  }

  function handleContextLost(event: Event) {
    event.preventDefault()
    isWebGLSupported.value = false
    options.onContextLost()
  }

  const dispose = () => {
    isDisposed = true
    if (pendingFrame) cancelAnimationFrame(pendingFrame)
    while (pendingReveals.length > 0) {
      pendingReveals.pop()!.texture.dispose()
    }
    diveTween?.kill()
    document.removeEventListener('visibilitychange', syncLoop)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    timer?.dispose()
    // Outlines are meshes too (LineSegments2), so this frees them and their shared material
    if (scene) disposeObjectTree(scene)
    hd2d?.dispose()
    roamerParts?.placeholderTexture.dispose()
    roamerParts = null
    grassTexture?.dispose()
    grassTexture = null
    treeTextures?.dispose()
    treeTextures = null
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      disposeRenderer(renderer)
    }
    rooms.length = 0
    hd2d = null
    renderer = null
    scene = null
    camera = null
  }

  watch(
    () => options.faces.value.map((face) => face.label).join('|'),
    () => drawSigns()
  )

  onMounted(() => {
    if (!isWebGLSupported.value) {
      options.onContextLost()
      return
    }
    buildScene()
    document.addEventListener('visibilitychange', syncLoop)
  })

  onBeforeUnmount(dispose)

  return {
    isWebGLSupported,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    goTo,
    goBy,
    setActive,
    setStatsOpen
  }
}
