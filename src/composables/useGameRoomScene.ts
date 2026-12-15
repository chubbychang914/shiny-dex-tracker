import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import gsap from 'gsap'
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { BOX_DRAG_START_PX } from '@/utils/boxTransition'
import { isWebGLAvailable, prefersReducedMotion } from '@/utils/helpers'
import {
  createPokemonCenterTextureSet,
  createToonGradientMap,
  type PokemonCenterTextureSet
} from '@/utils/pokemonCenterTexture'
import {
  createRoamer,
  createRoamerShadowParts,
  disposeObjectTree,
  disposeRenderer,
  stepRoamer,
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
  isRoomVisible,
  isSpringAtRest,
  pickRoomPoint,
  pullPosition,
  ROOM_PITCH,
  ROOM_SIZE,
  ROOM_YAW,
  roomCentre,
  SLAB_HEIGHT,
  snapIndex,
  springStep,
  WALL_HEIGHT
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
/** The dive ends this much closer than the resting camera */
const DIVE_DISTANCE = 0.5
const MSAA_SAMPLES = 4
const SHADOW_MAP_WIDTH = 2048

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
  spriteStyle: SpriteType
  mode: ThemeMode
  /** The row committed to a game: on release or an arrow, while it is still sliding there */
  onSelect: (index: number) => void
  /** The front room was tapped */
  onOpen: () => void
  /** WebGL went away: show the 2D deck instead */
  onContextLost: () => void
}

/** What GameRooms.vue exposes to the Games view for the stats transition */
export type GameRoomsHandle = {
  /** Push the camera into the front room; resolves with the room's on-screen box */
  dive: () => Promise<DOMRect | null>
  /** Pull the camera back out */
  undive: () => void
  /** The front room's on-screen box right now */
  getOpenRect: () => DOMRect | null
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
  const count = options.faces.value.length

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let timer: THREE.Timer | null = null
  let hd2d: Hd2dPipeline | null = null
  let centerTextures: PokemonCenterTextureSet | null = null
  let outlineMaterial: LineMaterial | null = null
  let lamp: THREE.PointLight | null = null
  let resizeObserver: ResizeObserver | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let isDisposed = false
  let isOnScreen = true
  let isActive = true
  let pendingFrame = 0
  const rooms: Room[] = []

  // Row motion: position is the scroll in rooms; the spring pulls it to `target` once released
  let position = Math.min(Math.max(0, options.initialIndex), Math.max(0, count - 1))
  let velocity = 0
  let target = position
  let selectedIndex = position
  let isSpringing = false

  // Camera: 0 = resting in front of the room, 1 = dived in
  const dive = { t: 0 }
  let diveTween: gsap.core.Tween | null = null
  // Resting and dived camera, relative to the front room's centre (found by fitRest)
  const restOffset = new THREE.Vector3()
  const restLook = new THREE.Vector3()
  const diveOffset = new THREE.Vector3()
  const diveLook = new THREE.Vector3()
  /** Screen px between neighbouring rooms, so a drag moves the row 1:1 with the finger */
  let pxPerRoom = 300

  // Pointer
  let pointerId: number | null = null
  let startX = 0
  let startPosition = 0
  let startIndex = 0
  let lastX = 0
  let lastTime = 0
  let isDragging = false

  // Reused per frame
  const centre = new THREE.Vector3()
  const lookAt = new THREE.Vector3()
  const projected = new THREE.Vector3()
  const viewDir = new THREE.Vector3()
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

  // ******************************
  // BUILD
  // ******************************
  const buildRooms = (gradientMap: THREE.Texture) => {
    if (!scene || !centerTextures || !renderer || !outlineMaterial) return
    const shadowParts = createRoamerShadowParts(ROAMER_SIZE)
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    options.faces.value.forEach((face, i) => {
      const diorama = buildRoomDiorama(
        face.group,
        gradientMap,
        centerTextures!,
        options.mode,
        anisotropy,
        () => !isDisposed
      )
      castShadows(diorama.group)
      const outlines = buildOutlines(diorama.group, outlineMaterial!)
      const root = new THREE.Group()
      const { x, z } = roomCentre(i)
      root.position.set(x, 0, z)
      root.add(diorama.group, outlines)
      scene!.add(root)

      const room: Room = { root, roamers: [], sign: diorama.sign }
      face.mascotIds.forEach((id, idx) => {
        room.roamers.push(
          createRoamer(root, {
            id,
            spriteStyle: options.spriteStyle,
            size: ROAMER_SIZE,
            phase: idx * 1.9 + i,
            pickPoint: () => pickRoomPoint(Math.random(), Math.random()),
            shadowParts,
            isAlive: () => !isDisposed,
            onTextureLoaded: invalidate
          })
        )
      })
      rooms.push(room)
    })
    drawSigns()
  }

  const drawSigns = () => {
    options.faces.value.forEach((face, idx) => rooms[idx]?.sign.draw(idx + 1, face.label))
    invalidate()
  }

  /** The sun lights the row from the camera's side; its shadow box is fitted round the whole row once */
  const placeSun = (sun: THREE.DirectionalLight) => {
    const first = roomCentre(0)
    const last = roomCentre(Math.max(0, count - 1))
    const middle = new THREE.Vector3((first.x + last.x) / 2, 0, (first.z + last.z) / 2)
    const azimuth = ROOM_YAW + 0.55
    const direction = new THREE.Vector3(Math.sin(azimuth), 1.3, Math.cos(azimuth)).normalize()
    sun.position.copy(middle).addScaledVector(direction, 24)
    sun.target.position.copy(middle)
    sun.target.updateMatrixWorld()

    // The light's view of every room's box gives the shadow camera's bounds
    const view = new THREE.Matrix4().lookAt(sun.position, middle, new THREE.Vector3(0, 1, 0))
    view.setPosition(sun.position).invert()
    const box = new THREE.Box3()
    const point = new THREE.Vector3()
    for (let i = 0; i < count; i += 1) {
      const { x, z } = roomCentre(i)
      corners.forEach((corner) => box.expandByPoint(point.set(corner.x + x, corner.y, corner.z + z).applyMatrix4(view)))
    }
    const margin = 1
    const shadowCamera = sun.shadow.camera
    shadowCamera.left = box.min.x - margin
    shadowCamera.right = box.max.x + margin
    shadowCamera.bottom = box.min.y - margin
    shadowCamera.top = box.max.y + margin
    shadowCamera.near = Math.max(0.1, -box.max.z - margin)
    shadowCamera.far = -box.min.z + margin
    shadowCamera.updateProjectionMatrix()
    const aspect = (box.max.y - box.min.y + margin * 2) / (box.max.x - box.min.x + margin * 2)
    sun.shadow.mapSize.set(SHADOW_MAP_WIDTH, THREE.MathUtils.clamp(Math.round(SHADOW_MAP_WIDTH * aspect), 512, 2048))
  }

  const buildScene = () => {
    const container = options.containerRef.value
    if (!container) return
    const width = container.clientWidth || 360
    const height = container.clientHeight || 420

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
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
    placeSun(addHd2dLights(renderer, scene, options.mode, ROOM_SIZE))
    // A warm lamp in the front room's corner: the selected game is the brightest room
    lamp = new THREE.PointLight(
      options.mode === 'dark' ? 0xffd9a0 : 0xfff1d6,
      options.mode === 'dark' ? 8 : 2,
      ROOM_SIZE * 2.2,
      1.4
    )
    scene.add(lamp)

    const gradientMap = createToonGradientMap()
    centerTextures = createPokemonCenterTextureSet(options.mode)
    // Tree foliage and trunks shrink in the distance: keep them from sparkling as the row slides
    steadyPixelTexture(centerTextures.treeFoliage)
    steadyPixelTexture(centerTextures.treeTrunk)
    outlineMaterial = createOutlineMaterial()
    buildRooms(gradientMap)

    // One shadow catcher under the whole row
    const last = roomCentre(Math.max(0, count - 1))
    const catcher = createShadowCatcher(Math.hypot(last.x, last.z) + ROOM_SIZE * 4, options.mode)
    catcher.position.set(last.x / 2, -SLAB_HEIGHT + 0.005, last.z / 2)
    scene.add(catcher)

    resize(width, height)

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
    if (document.fonts?.ready) {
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
    fitRest(width)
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

  /** Finds the resting camera that frames room 0 at FIT_X × FIT_Y of the stage, centred */
  const fitRest = (stageWidth: number) => {
    if (!camera) return
    viewDir.set(
      Math.sin(ROOM_YAW) * Math.cos(ROOM_PITCH),
      Math.sin(ROOM_PITCH),
      Math.cos(ROOM_YAW) * Math.cos(ROOM_PITCH)
    )
    const look = new THREE.Vector3(0, (WALL_HEIGHT - SLAB_HEIGHT) / 2, 0)
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    let distance = 14
    const place = (d: number) => {
      camera!.position.copy(look).addScaledVector(viewDir, d)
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
          (box.maxX - box.minX) / 2 <= FIT_X && (box.maxY - box.minY) / 2 <= FIT_Y && box.minX > -1.5 && box.maxX < 1.5
        if (fits) far = mid
        else near = mid
      }
      distance = far
      place(distance)
      const box = ndcBox(0)
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance
      const halfW = halfH * camera.aspect
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      up.setFromMatrixColumn(camera.matrixWorld, 1)
      look.addScaledVector(right, ((box.minX + box.maxX) / 2) * halfW)
      look.addScaledVector(up, ((box.minY + box.maxY) / 2) * halfH)
    }
    place(distance)
    restLook.copy(look)
    restOffset.copy(viewDir).multiplyScalar(distance).add(look)

    // Dive: closer in, looking at the middle of the back wall
    diveLook.set(-ROOM_SIZE * 0.1, WALL_HEIGHT * 0.5, -ROOM_SIZE * 0.2)
    diveOffset
      .copy(viewDir)
      .multiplyScalar(distance * DIVE_DISTANCE)
      .add(diveLook)

    // How far apart neighbouring rooms are on screen
    projected.set(0, 0, 0).project(camera)
    const x0 = projected.x
    const next = roomCentre(1)
    projected.set(next.x, 0, next.z).project(camera)
    pxPerRoom = Math.max(80, (Math.abs(projected.x - x0) / 2) * stageWidth)
  }

  const placeCamera = () => {
    if (!camera) return
    setCentre(position)
    camera.position.lerpVectors(restOffset, diveOffset, dive.t).add(centre)
    lookAt.lerpVectors(restLook, diveLook, dive.t).add(centre)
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

    if (isSpringing) {
      const next = springStep({ value: position, velocity }, target, delta)
      position = next.value
      velocity = next.velocity
      if (isSpringAtRest(next, target)) settle()
    }
    placeCamera()
    lamp?.position.set(centre.x - ROOM_SIZE * 0.15, WALL_HEIGHT * 0.85, centre.z - ROOM_SIZE * 0.1)

    rooms.forEach((room, idx) => {
      // Rooms off screen aren't drawn
      room.root.visible = isRoomVisible(idx, position)
      if (!room.root.visible) return
      const walks = !isReducedMotion && Math.abs(idx - position) < 1.1
      room.roamers.forEach((roamer) => {
        if (walks) stepRoamer(roamer, delta, elapsed, ROAM_SPEED, () => pickRoomPoint(Math.random(), Math.random()))
        roamer.sprite.quaternion.copy(camera!.quaternion)
      })
    })

    if (hd2d) {
      // The lens focuses on the front room's floor
      projected.copy(centre).project(camera)
      hd2d.setFocus((1 - projected.y) / 2, 1 - dive.t * 0.5)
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
  const springTo = (index: number) => {
    target = index
    commit(index)
    if (isReducedMotion) {
      settle()
      invalidate()
      return
    }
    isSpringing = true
  }

  /** Slide to game `index` */
  const goTo = (index: number) => {
    if (index < 0 || index >= count) return
    if (!isSpringing && index === selectedIndex && Math.abs(position - index) < 1e-6) return
    springTo(index)
  }

  /** One game left (-1) or right (+1); the row doesn't wrap */
  const goBy = (direction: 1 | -1) => goTo(Math.min(count - 1, Math.max(0, target + direction)))

  // ******************************
  // POINTER: drag sideways to slide the row, tap the front room to open it, a neighbour to go to it
  // ******************************
  const handlePointerDown = (event: PointerEvent) => {
    if (pointerId !== null || dive.t > 0 || event.button > 0) return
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
      startIndex = Math.round(target)
      startX = event.clientX
    }
    // Finger left = the next room comes in from the right
    const next = pullPosition(startPosition - (event.clientX - startX) / pxPerRoom, count)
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
      springTo(snapIndex(position, velocity, startIndex, count))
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
  // DIVE (stats transition)
  // ******************************
  const tweenDive = (to: number, duration: number) =>
    new Promise<void>((resolve) => {
      diveTween?.kill()
      if (isReducedMotion || duration === 0) {
        dive.t = to
        invalidate()
        resolve()
        return
      }
      diveTween = gsap.to(dive, {
        t: to,
        duration,
        ease: to > 0 ? 'power2.inOut' : 'back.out(1.4)',
        onUpdate: invalidate,
        onComplete: () => resolve(),
        // A newer dive or undive took over: let whoever waited on this one carry on
        onInterrupt: () => resolve()
      })
    })

  const diveIn = async (): Promise<DOMRect | null> => {
    // Finish any slide so the camera dives into the game that is selected
    if (isSpringing) {
      position = target
      settle()
    }
    pointerId = null
    isDragging = false
    await tweenDive(1, 0.5)
    if (isDisposed) return null
    renderFrame()
    return getOpenRect()
  }

  const undive = () => {
    void tweenDive(0, 0.55)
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
    diveTween?.kill()
    document.removeEventListener('visibilitychange', syncLoop)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    timer?.dispose()
    // Outlines are meshes too (LineSegments2), so this frees them and their shared material
    if (scene) disposeObjectTree(scene)
    hd2d?.dispose()
    centerTextures?.dispose()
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
    dive: diveIn,
    undive,
    getOpenRect
  }
}
