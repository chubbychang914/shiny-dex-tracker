import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import type { GameCaseVisualMeta, GameGroupMeta } from '@/types'
import {
  createBackCoverCanvas,
  createFrontCoverCanvas,
  createSpineCanvas,
  drawBackCoverProgress,
  redrawFrontCoverProgress,
  type CaseProgressSnapshot
} from '@/utils/switchCaseTexture'

export type CaseFlipState = 'front' | 'flipping-to-back' | 'back' | 'flipping-to-front'

export type CaseScreenRect = {
  left: number
  top: number
  width: number
  height: number
  stageWidth: number
  stageHeight: number
}

export type MorphFrame = {
  visible: boolean
  top: number
  right: number
  bottom: number
  left: number
  radius: number
  pivotX: number
  pivotY: number
  rotateYDeg: number
  contentOpacity: number
  rimOpacity: number
}

export type SwitchCaseItem = {
  game: GameGroupMeta
  visual: GameCaseVisualMeta
  progress: CaseProgressSnapshot
}

type UseSwitchCaseCarouselOptions = {
  containerRef: Readonly<Ref<HTMLElement | null>>
  stageRef?: Readonly<Ref<HTMLElement | null>>
  items: Readonly<Ref<readonly SwitchCaseItem[]>>
  activeIndex: Readonly<Ref<number>>
  isSpinInspect: Readonly<Ref<boolean>>
  flipState: Readonly<Ref<CaseFlipState>>
  paused?: Readonly<Ref<boolean>>
  onSelectIndex: (index: number) => void
  onOpenActiveCase?: () => void
  onFlipProgress?: (progress: number, rect: CaseScreenRect | null) => void
  onFlipComplete?: (side: 'front' | 'back') => void
}

type CaseMeshEntry = {
  groupKey: string
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshPhysicalMaterial[]>
  frontCanvas: HTMLCanvasElement
  backCanvas: HTMLCanvasElement
  frontTexture: THREE.CanvasTexture
  spineTexture: THREE.CanvasTexture
  backTexture: THREE.CanvasTexture
  frontMaterial: THREE.MeshPhysicalMaterial
  backMaterial: THREE.MeshPhysicalMaterial
  spineMaterial: THREE.MeshPhysicalMaterial
}

const CASE_WIDTH = 1.05
const CASE_HEIGHT = 1.7
const CASE_DEPTH = 0.12
const SPARKLE_COUNT = 24
const CAMERA_FOV = 34
const ACTIVE_CASE_Z = 0.56
const ACTIVE_CASE_SCALE = 1.04
/** Share of the canvas height the active case should fill */
const ACTIVE_CASE_HEIGHT_FILL = 0.84
/** Visible width needed around the active case (in case widths) so neighbours can peek on narrow canvases */
const ACTIVE_CASE_WIDTH_ROOM = 1.38
/** Scale below which a case is treated as hidden (cases two or more slots away shrink to nothing) */
const HIDDEN_SCALE_EPSILON = 0.02
const REST_ROT_Y = -0.18
const INSPECT_ROT_Y = -0.45
const INSPECT_ROT_X = 0.06
const SWIPE_THRESHOLD_PX = 38
const TAP_THRESHOLD_PX = 8
const FLIP_OPEN_DURATION = 0.56
const FLIP_CLOSE_DURATION = 0.48
const HANDOFF_Z = ACTIVE_CASE_Z + 0.24
const HANDOFF_SCALE = ACTIVE_CASE_SCALE * 1.08

/** Cubic ease-in-out curve for smooth 3D case flips */
export const easeInOutCubic = (t: number): number => {
  const clamped = Math.max(0, Math.min(1, t))
  return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 3) / 2
}

/** Wrap an angle in radians into (-Math.PI, Math.PI] so spin transitions take the shortest forward sweep */
export const normalizeAngleToPi = (angle: number): number => {
  let wrapped = ((((angle + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
  if (wrapped <= -Math.PI) wrapped += Math.PI * 2
  return wrapped
}

/** Compute the DOM clip-path, 3D turn, pivot, and reveal opacities for a given morph progress [0..1] */
export const computeMorphFrame = (progress: number, rect: CaseScreenRect): MorphFrame => {
  const p = Math.max(0, Math.min(1, progress))
  const baseRight = Math.max(0, rect.stageWidth - (rect.left + rect.width))
  const baseBottom = Math.max(0, rect.stageHeight - (rect.top + rect.height))

  if (p < 0.5) {
    return {
      visible: false,
      top: rect.top,
      right: baseRight,
      bottom: baseBottom,
      left: rect.left,
      radius: 16,
      pivotX: rect.left + rect.width / 2,
      pivotY: rect.top + rect.height / 2,
      rotateYDeg: -90,
      contentOpacity: 0,
      rimOpacity: 0
    }
  }

  const u = (p - 0.5) * 2
  const top = rect.top * (1 - u)
  const left = rect.left * (1 - u)
  const right = baseRight * (1 - u)
  const bottom = baseBottom * (1 - u)
  const radius = 16 * (1 - u)
  const pivotX = left + Math.max(0, rect.stageWidth - left - right) / 2
  const pivotY = top + Math.max(0, rect.stageHeight - top - bottom) / 2
  const rotateYDeg = -90 * (1 - u)
  const contentOpacity = Math.max(0, Math.min(1, (u - 0.15) / 0.6))
  const rimOpacity = Math.max(0, Math.min(1, 1 - Math.pow(u, 1.5)))

  return {
    visible: true,
    top,
    right,
    bottom,
    left,
    radius,
    pivotX,
    pivotY,
    rotateYDeg,
    contentOpacity,
    rimOpacity
  }
}

/**
 * Resting pose of a case relative to the active slot (shared by initial snap and the damped animation).
 * Only the direct neighbours stay on stage, peeking in from the edges; cases further away shrink to zero.
 */
export const getCasePose = (diff: number) => {
  const absDiff = Math.abs(diff)
  const side = Math.sign(diff)
  if (diff === 0) {
    return { x: 0, z: ACTIVE_CASE_Z, scale: ACTIVE_CASE_SCALE, rotY: REST_ROT_Y, tint: 1 }
  }
  if (absDiff === 1) {
    return { x: side * 1.48, z: -0.68, scale: 0.78, rotY: -side * 0.58, tint: 0.55 }
  }
  return { x: side * 2.3, z: -1.4, scale: 0, rotY: -side * 0.58, tint: 0.4 }
}

/** Camera distance that makes the active case fill most of the canvas height without clipping narrow widths */
export const getCameraDistance = (aspect: number): number => {
  const halfFovTan = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))
  const neededHeight = (CASE_HEIGHT * ACTIVE_CASE_SCALE) / ACTIVE_CASE_HEIGHT_FILL
  const neededWidth = CASE_WIDTH * ACTIVE_CASE_SCALE * ACTIVE_CASE_WIDTH_ROOM
  const visibleHeight = Math.max(neededHeight, neededWidth / Math.max(aspect, 0.1))
  return visibleHeight / (2 * halfFovTan) + ACTIVE_CASE_Z
}

const createSoftShadowTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 64, 12, 128, 64, 120)
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)')
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Crisp 4-point Shiny Pokémon star sprite texture for additive particle points */
const createSparkleStarTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const cx = 32
    const cy = 32
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 28)
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
    glow.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)')
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 64, 64)

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(cx, 4)
    ctx.quadraticCurveTo(cx, cy, 60, cy)
    ctx.quadraticCurveTo(cx, cy, cx, 60)
    ctx.quadraticCurveTo(cx, cy, 4, cy)
    ctx.quadraticCurveTo(cx, cy, cx, 4)
    ctx.closePath()
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Subtle glowing elliptical pedestal ring under the active case */
const createPedestalRingTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.save()
    ctx.translate(128, 64)
    ctx.scale(1, 0.5)
    const ringGrad = ctx.createRadialGradient(0, 0, 74, 0, 0, 114)
    ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
    ringGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)')
    ringGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.85)')
    ringGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.25)')
    ringGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = ringGrad
    ctx.beginPath()
    ctx.arc(0, 0, 116, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export const useSwitchCaseCarousel = (options: UseSwitchCaseCarouselOptions) => {
  const isWebGLSupported = ref(true)

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let rimLight: THREE.PointLight | null = null
  let caseGeometry: THREE.BoxGeometry | null = null
  let sharedEdgeMaterial: THREE.MeshPhysicalMaterial | null = null
  let shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  let pedestalRingMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  let sparklePoints: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | null = null
  let resizeObserver: ResizeObserver | null = null
  let timer: THREE.Timer | null = null

  let caseEntries: CaseMeshEntry[] = []
  let isDisposed = false
  let isReducedMotion = false

  // Interactive gesture & flip state
  let isDragging = false
  let activePointerId: number | null = null
  let pointerStartX = 0
  let pointerStartY = 0
  let pointerLastX = 0
  let pointerLastY = 0
  let swipeOffsetWorld = 0
  let inspectRotY = INSPECT_ROT_Y
  let inspectRotX = INSPECT_ROT_X

  let flipElapsed = 0
  let flipCompletionEmitted = false
  let flipStartRotY = REST_ROT_Y
  let flipStartRotX = 0
  let flipStartY = 0
  let flipStartZ = ACTIVE_CASE_Z
  let flipStartScale = ACTIVE_CASE_SCALE
  let cachedHandoffRect: CaseScreenRect | null = null

  const targetRimColor = new THREE.Color('#34d399')
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  const cornerTopLeft = new THREE.Vector3()
  const cornerBottomRight = new THREE.Vector3()

  const getWrappedDiff = (index: number, active: number, count: number): number => {
    let diff = index - active
    if (count >= 3) {
      if (diff > count / 2) diff -= count
      if (diff < -count / 2) diff += count
    }
    return diff
  }

  const disposeCaseEntries = () => {
    for (const entry of caseEntries) {
      scene?.remove(entry.mesh)
      entry.frontTexture.dispose()
      entry.spineTexture.dispose()
      entry.backTexture.dispose()
      entry.frontMaterial.dispose()
      entry.spineMaterial.dispose()
      entry.backMaterial.dispose()
    }
    caseEntries = []
  }

  const buildCaseMeshes = () => {
    const activeScene = scene
    const activeRenderer = renderer
    const boxGeometry = caseGeometry
    const edgeMaterial = sharedEdgeMaterial
    if (!activeScene || !activeRenderer || !boxGeometry || !edgeMaterial) return
    disposeCaseEntries()

    const maxAnisotropy = Math.min(4, activeRenderer.capabilities.getMaxAnisotropy())
    const list = options.items.value
    const startOnBack = options.flipState.value === 'back'

    list.forEach((item, index) => {
      const isComplete = item.progress.percent >= 100

      const frontCanvas = createFrontCoverCanvas(item.game, item.visual, item.progress, () => {
        if (!isDisposed) {
          frontTexture.needsUpdate = true
        }
      })
      const frontTexture = new THREE.CanvasTexture(frontCanvas)
      frontTexture.colorSpace = THREE.SRGBColorSpace
      frontTexture.anisotropy = maxAnisotropy

      const spineCanvas = createSpineCanvas(item.visual, () => {
        if (!isDisposed) {
          spineTexture.needsUpdate = true
        }
      })
      const spineTexture = new THREE.CanvasTexture(spineCanvas)
      spineTexture.colorSpace = THREE.SRGBColorSpace
      spineTexture.anisotropy = maxAnisotropy

      const backCanvas = createBackCoverCanvas(item.game, item.visual, item.progress, () => {
        if (!isDisposed) {
          backTexture.needsUpdate = true
        }
      })
      const backTexture = new THREE.CanvasTexture(backCanvas)
      backTexture.colorSpace = THREE.SRGBColorSpace
      backTexture.anisotropy = maxAnisotropy

      const frontMaterial = new THREE.MeshPhysicalMaterial({
        map: frontTexture,
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        iridescence: isComplete ? 0.85 : 0,
        iridescenceIOR: 1.4
      })

      const spineMaterial = new THREE.MeshPhysicalMaterial({
        map: spineTexture,
        roughness: 0.3,
        metalness: 0.05,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14
      })

      const backMaterial = new THREE.MeshPhysicalMaterial({
        map: backTexture,
        roughness: 0.26,
        metalness: 0.06,
        clearcoat: 0.88,
        clearcoatRoughness: 0.14,
        iridescence: isComplete ? 0.75 : 0,
        iridescenceIOR: 1.4
      })

      // BoxGeometry material order: +x (right), -x (left spine), +y (top), -y (bottom), +z (front), -z (back)
      const materials: THREE.MeshPhysicalMaterial[] = [
        edgeMaterial,
        spineMaterial,
        edgeMaterial,
        edgeMaterial,
        frontMaterial,
        backMaterial
      ]

      const mesh = new THREE.Mesh<THREE.BoxGeometry, THREE.MeshPhysicalMaterial[]>(boxGeometry, materials)
      mesh.userData.caseIndex = index

      // Snap initial placement so there is no pop-in from origin
      const diff = getWrappedDiff(index, options.activeIndex.value, list.length)
      const pose = getCasePose(diff)
      if (startOnBack && diff === 0) {
        mesh.position.set(0, 0, HANDOFF_Z)
        mesh.rotation.set(0, Math.PI / 2, 0)
        mesh.scale.setScalar(HANDOFF_SCALE)
        mesh.visible = false
      } else if (startOnBack && Math.abs(diff) === 1) {
        mesh.position.set(pose.x * 1.45, 0, pose.z - 0.8)
        mesh.rotation.set(0, pose.rotY, 0)
        mesh.scale.setScalar(pose.scale)
        mesh.visible = true
        frontMaterial.color.setScalar(0.15)
        spineMaterial.color.setScalar(0.15)
        backMaterial.color.setScalar(0.15)
      } else {
        mesh.position.set(pose.x, 0, pose.z)
        mesh.rotation.y = pose.rotY
        mesh.scale.setScalar(Math.max(pose.scale, 0.0001))
        mesh.visible = pose.scale > HIDDEN_SCALE_EPSILON
      }

      activeScene.add(mesh)
      caseEntries.push({
        groupKey: item.game.group,
        mesh,
        frontCanvas,
        backCanvas,
        frontTexture,
        spineTexture,
        backTexture,
        frontMaterial,
        backMaterial,
        spineMaterial
      })
    })
  }

  const refreshCaseTexturesProgress = () => {
    const list = options.items.value
    list.forEach((item, index) => {
      const entry = caseEntries[index]
      if (!entry || entry.groupKey !== item.game.group) return

      const isComplete = item.progress.percent >= 100
      entry.frontMaterial.iridescence = isComplete ? 0.85 : 0
      entry.backMaterial.iridescence = isComplete ? 0.75 : 0

      drawBackCoverProgress(entry.backCanvas, item.game, item.visual, item.progress, () => {
        if (!isDisposed) {
          entry.backTexture.needsUpdate = true
        }
      })
      entry.backTexture.needsUpdate = true

      redrawFrontCoverProgress(entry.frontCanvas, item.game, item.visual, item.progress, () => {
        if (!isDisposed) {
          entry.frontTexture.needsUpdate = true
        }
      })
    })
  }

  const projectActiveCaseRect = (z = HANDOFF_Z, scale = HANDOFF_SCALE): CaseScreenRect | null => {
    const container = options.containerRef.value
    if (!camera || !container) return null
    const containerRect = container.getBoundingClientRect()
    const canvasWidth = containerRect.width || container.clientWidth
    const canvasHeight = containerRect.height || container.clientHeight
    if (canvasWidth <= 0 || canvasHeight <= 0) return null

    camera.updateMatrixWorld()
    const halfW = (CASE_WIDTH * scale) / 2
    const halfH = (CASE_HEIGHT * scale) / 2
    cornerTopLeft.set(-halfW, halfH, z).project(camera)
    cornerBottomRight.set(halfW, -halfH, z).project(camera)

    const canvasLeft = ((cornerTopLeft.x + 1) / 2) * canvasWidth
    const canvasRight = ((cornerBottomRight.x + 1) / 2) * canvasWidth
    const canvasTop = ((1 - cornerTopLeft.y) / 2) * canvasHeight
    const canvasBottom = ((1 - cornerBottomRight.y) / 2) * canvasHeight

    const stageEl = options.stageRef?.value
    const stageRect = stageEl?.getBoundingClientRect()
    const offsetX = stageRect ? containerRect.left - stageRect.left : 0
    const offsetY = stageRect ? containerRect.top - stageRect.top : 0
    const stageWidth = stageRect?.width || canvasWidth
    const stageHeight = stageRect?.height || canvasHeight

    const left = Math.max(0, offsetX + canvasLeft)
    const top = Math.max(0, offsetY + canvasTop)
    const right = Math.min(stageWidth, offsetX + canvasRight)
    const bottom = Math.min(stageHeight, offsetY + canvasBottom)

    return {
      left,
      top,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
      stageWidth,
      stageHeight
    }
  }

  const updateCameraAspect = (width: number, height: number) => {
    if (!camera || !renderer || width <= 0 || height <= 0) return
    const aspect = width / height
    camera.aspect = aspect
    camera.position.z = getCameraDistance(aspect)
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    if (cachedHandoffRect) {
      cachedHandoffRect = projectActiveCaseRect(HANDOFF_Z, HANDOFF_SCALE)
    }
  }

  const updateActiveColors = () => {
    const activeItem = options.items.value[options.activeIndex.value]
    if (!activeItem) return
    const isComplete = activeItem.progress.percent >= 100
    targetRimColor.set(isComplete ? '#f5c451' : activeItem.visual.accentColor)
    if (sparklePoints) {
      sparklePoints.material.color.set(isComplete ? '#f5c451' : activeItem.visual.accentColor)
      sparklePoints.material.opacity = isComplete ? 0.95 : 0.82
    }
  }

  const animate = (now: number) => {
    if (isDisposed || !renderer || !scene || !camera || !timer) return

    timer.update(now)
    const dt = Math.min(0.05, timer.getDelta())
    const elapsed = isReducedMotion ? 0 : timer.getElapsed()

    const count = caseEntries.length
    const activeIdx = options.activeIndex.value
    const flipState = options.flipState.value
    const isFlippingOrBack = flipState !== 'front'

    if (rimLight) {
      rimLight.color.r = THREE.MathUtils.damp(rimLight.color.r, targetRimColor.r, 10, dt)
      rimLight.color.g = THREE.MathUtils.damp(rimLight.color.g, targetRimColor.g, 10, dt)
      rimLight.color.b = THREE.MathUtils.damp(rimLight.color.b, targetRimColor.b, 10, dt)
    }

    if (pedestalRingMesh) {
      pedestalRingMesh.material.color.r = THREE.MathUtils.damp(
        pedestalRingMesh.material.color.r,
        targetRimColor.r,
        10,
        dt
      )
      pedestalRingMesh.material.color.g = THREE.MathUtils.damp(
        pedestalRingMesh.material.color.g,
        targetRimColor.g,
        10,
        dt
      )
      pedestalRingMesh.material.color.b = THREE.MathUtils.damp(
        pedestalRingMesh.material.color.b,
        targetRimColor.b,
        10,
        dt
      )
      const targetRingOpacity = flipState === 'front' ? 0.58 : 0.1
      pedestalRingMesh.material.opacity = THREE.MathUtils.damp(
        pedestalRingMesh.material.opacity,
        targetRingOpacity,
        10,
        dt
      )
    }

    if (sparklePoints && !isReducedMotion) {
      sparklePoints.rotation.y = elapsed * 0.07
      sparklePoints.position.y = Math.sin(elapsed * 0.85) * 0.08
    }

    // Advance continuous morph timeline (0 -> 1 on open, 1 -> 0 on close)
    let morphProgress = flipState === 'back' ? 1 : 0
    let pendingFlipSide: 'front' | 'back' | null = null

    if (flipState === 'flipping-to-back') {
      flipElapsed += dt
      const rawT = Math.min(1, flipElapsed / FLIP_OPEN_DURATION)
      morphProgress = easeInOutCubic(rawT)
      if (rawT >= 1 && !flipCompletionEmitted) {
        flipCompletionEmitted = true
        pendingFlipSide = 'back'
      }
    } else if (flipState === 'flipping-to-front') {
      flipElapsed += dt
      const rawT = Math.min(1, flipElapsed / FLIP_CLOSE_DURATION)
      morphProgress = 1 - easeInOutCubic(rawT)
      if (rawT >= 1 && !flipCompletionEmitted) {
        flipCompletionEmitted = true
        pendingFlipSide = 'front'
      }
    }

    const recedeT = Math.min(1, morphProgress * 2)

    for (let i = 0; i < count; i++) {
      const entry = caseEntries[i]!
      const diff = getWrappedDiff(i, activeIdx, count)

      // Far cases stay parked off-stage so they never intercept taps or pop in over the active slot
      if (Math.abs(diff) > 2) {
        const hiddenPose = getCasePose(diff)
        entry.mesh.position.set(hiddenPose.x, 0, hiddenPose.z)
        entry.mesh.rotation.set(0, hiddenPose.rotY, 0)
        entry.mesh.scale.setScalar(0.0001)
        entry.mesh.visible = false
        continue
      }

      const pose = getCasePose(diff)

      // Active case during flip / back states hands off at 90deg (morphProgress === 0.5)
      if (diff === 0 && isFlippingOrBack) {
        entry.frontMaterial.color.setScalar(1)
        entry.spineMaterial.color.setScalar(1)
        entry.backMaterial.color.setScalar(1)

        if (flipState === 'back' || morphProgress >= 0.5) {
          entry.mesh.position.set(0, 0, HANDOFF_Z)
          entry.mesh.scale.setScalar(HANDOFF_SCALE)
          entry.mesh.rotation.set(0, Math.PI / 2, 0)
          entry.mesh.visible = false
        } else {
          const firstHalf = morphProgress * 2
          entry.mesh.visible = true
          if (flipState === 'flipping-to-back') {
            entry.mesh.position.x = 0
            entry.mesh.position.y = THREE.MathUtils.lerp(flipStartY, 0, firstHalf)
            entry.mesh.position.z = THREE.MathUtils.lerp(flipStartZ, HANDOFF_Z, firstHalf)
            entry.mesh.scale.setScalar(THREE.MathUtils.lerp(flipStartScale, HANDOFF_SCALE, firstHalf))
            entry.mesh.rotation.y = THREE.MathUtils.lerp(flipStartRotY, Math.PI / 2, firstHalf)
            entry.mesh.rotation.x = THREE.MathUtils.lerp(flipStartRotX, 0, firstHalf)
          } else {
            // flipping-to-front (firstHalf runs 1 -> 0)
            entry.mesh.position.x = 0
            entry.mesh.position.y = 0
            entry.mesh.position.z = THREE.MathUtils.lerp(ACTIVE_CASE_Z, HANDOFF_Z, firstHalf)
            entry.mesh.scale.setScalar(THREE.MathUtils.lerp(ACTIVE_CASE_SCALE, HANDOFF_SCALE, firstHalf))
            entry.mesh.rotation.y = THREE.MathUtils.lerp(REST_ROT_Y, Math.PI / 2, firstHalf)
            entry.mesh.rotation.x = 0
          }
        }
        continue
      }

      const targetX =
        isFlippingOrBack && diff !== 0
          ? THREE.MathUtils.lerp(pose.x, pose.x * 1.45, recedeT)
          : pose.x + (isDragging && !options.isSpinInspect.value && flipState === 'front' ? swipeOffsetWorld : 0)
      const targetZ = isFlippingOrBack && diff !== 0 ? THREE.MathUtils.lerp(pose.z, pose.z - 0.8, recedeT) : pose.z
      const targetScale = pose.scale
      const targetTint = isFlippingOrBack && diff !== 0 ? THREE.MathUtils.lerp(pose.tint, 0.15, recedeT) : pose.tint

      let targetY = 0
      let targetRotY = pose.rotY
      let targetRotX = 0

      if (diff === 0) {
        if (options.isSpinInspect.value) {
          if (!isDragging && !isReducedMotion) {
            inspectRotY += dt * 0.55
          }
          targetRotY = inspectRotY
          targetRotX = inspectRotX
          targetY = isReducedMotion ? 0 : Math.sin(elapsed * 1.8) * 0.025
        } else if (isReducedMotion) {
          targetRotY = -0.14
          targetRotX = 0
          targetY = 0
        } else {
          targetY = Math.sin(elapsed * 1.9) * 0.042
          targetRotY = -0.2 + Math.sin(elapsed * 1.25) * 0.14
          targetRotX = Math.cos(elapsed * 1.05) * 0.04
        }
      }

      const nextTint = THREE.MathUtils.damp(entry.frontMaterial.color.r, targetTint, 10, dt)
      entry.frontMaterial.color.setScalar(nextTint)
      entry.spineMaterial.color.setScalar(nextTint)
      entry.backMaterial.color.setScalar(nextTint)

      entry.mesh.position.x = THREE.MathUtils.damp(entry.mesh.position.x, targetX, 10, dt)
      entry.mesh.position.y = THREE.MathUtils.damp(entry.mesh.position.y, targetY, 10, dt)
      entry.mesh.position.z = THREE.MathUtils.damp(entry.mesh.position.z, targetZ, 10, dt)

      const scaleVal = THREE.MathUtils.damp(entry.mesh.scale.x, targetScale, 10, dt)
      entry.mesh.scale.setScalar(Math.max(scaleVal, 0.0001))
      entry.mesh.visible = scaleVal > HIDDEN_SCALE_EPSILON

      if (diff === 0 && options.isSpinInspect.value && isDragging) {
        entry.mesh.rotation.y = targetRotY
        entry.mesh.rotation.x = targetRotX
      } else {
        entry.mesh.rotation.y = THREE.MathUtils.damp(entry.mesh.rotation.y, targetRotY, 10, dt)
        entry.mesh.rotation.x = THREE.MathUtils.damp(entry.mesh.rotation.x, targetRotX, 10, dt)
      }
    }

    renderer.render(scene, camera)

    if (flipState === 'flipping-to-back' || flipState === 'flipping-to-front') {
      options.onFlipProgress?.(morphProgress, cachedHandoffRect)
    }

    if (pendingFlipSide) {
      options.onFlipComplete?.(pendingFlipSide)
    }
  }

  const startLoop = () => {
    if (!renderer || isDisposed || document.hidden || options.paused?.value) return
    timer?.reset()
    renderer.setAnimationLoop(animate)
  }

  const stopLoop = () => {
    renderer?.setAnimationLoop(null)
  }

  const handleVisibilityChange = () => {
    if (document.hidden) {
      stopLoop()
    } else {
      startLoop()
    }
  }

  const handleContextLost = (event: Event) => {
    event.preventDefault()
    stopLoop()
  }

  const handleContextRestored = () => {
    buildCaseMeshes()
    startLoop()
  }

  const resetInspectRotation = () => {
    inspectRotY = INSPECT_ROT_Y
    inspectRotX = INSPECT_ROT_X
  }

  const handlePointerDown = (event: PointerEvent) => {
    if (options.flipState.value !== 'front') return
    const container = options.containerRef.value
    if (!container) return
    isDragging = true
    activePointerId = event.pointerId
    pointerStartX = event.clientX
    pointerStartY = event.clientY
    pointerLastX = event.clientX
    pointerLastY = event.clientY
    swipeOffsetWorld = 0
    container.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (options.flipState.value !== 'front') return
    if (!isDragging || activePointerId !== event.pointerId) return
    const stepX = event.clientX - pointerLastX
    const stepY = event.clientY - pointerLastY
    pointerLastX = event.clientX
    pointerLastY = event.clientY

    if (options.isSpinInspect.value) {
      inspectRotY += stepX * 0.015
      inspectRotX = THREE.MathUtils.clamp(inspectRotX + stepY * 0.009, -0.5, 0.5)
    } else {
      const totalDx = event.clientX - pointerStartX
      swipeOffsetWorld = THREE.MathUtils.clamp(totalDx * 0.004, -0.75, 0.75)
    }
  }

  const handlePointerUp = (event: PointerEvent) => {
    if (!isDragging || activePointerId !== event.pointerId) return
    const container = options.containerRef.value
    const totalDx = event.clientX - pointerStartX
    const totalDy = event.clientY - pointerStartY
    const travel = Math.hypot(totalDx, totalDy)

    if (container && container.hasPointerCapture?.(event.pointerId)) {
      container.releasePointerCapture(event.pointerId)
    }

    isDragging = false
    activePointerId = null

    if (options.flipState.value !== 'front') {
      swipeOffsetWorld = 0
      return
    }

    if (travel < TAP_THRESHOLD_PX && camera && container) {
      const rect = container.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointerNdc, camera)
        const hits = raycaster.intersectObjects(
          caseEntries.filter((e) => e.mesh.visible).map((e) => e.mesh),
          false
        )
        const hit = hits[0]
        if (hit && typeof hit.object.userData.caseIndex === 'number') {
          const hitIndex = hit.object.userData.caseIndex as number
          if (hitIndex !== options.activeIndex.value) {
            options.onSelectIndex(hitIndex)
          } else if (!options.isSpinInspect.value) {
            options.onOpenActiveCase?.()
          }
        }
      }
    } else if (!options.isSpinInspect.value && options.items.value.length > 1) {
      const count = options.items.value.length
      if (totalDx < -SWIPE_THRESHOLD_PX) {
        options.onSelectIndex((options.activeIndex.value + 1) % count)
      } else if (totalDx > SWIPE_THRESHOLD_PX) {
        options.onSelectIndex((options.activeIndex.value - 1 + count) % count)
      }
    }

    swipeOffsetWorld = 0
  }

  /** Browser took over the gesture (e.g. vertical page scroll): abort without tapping or swiping */
  const handlePointerCancel = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return
    const container = options.containerRef.value
    if (container?.hasPointerCapture?.(event.pointerId)) {
      container.releasePointerCapture(event.pointerId)
    }
    isDragging = false
    activePointerId = null
    swipeOffsetWorld = 0
  }

  const initThreeScene = () => {
    const container = options.containerRef.value
    if (!container) return

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      })
    } catch {
      isWebGLSupported.value = false
      return
    }

    isWebGLSupported.value = true
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.setClearColor(0x000000, 0)

    const canvas = renderer.domElement
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    canvas.addEventListener('webglcontextlost', handleContextLost)
    canvas.addEventListener('webglcontextrestored', handleContextRestored)
    container.appendChild(canvas)

    scene = new THREE.Scene()
    const width = container.clientWidth || 360
    const height = container.clientHeight || 260
    camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 50)
    camera.position.set(0, 0.06, 5)
    camera.lookAt(0, -0.02, 0)
    updateCameraAspect(width, height)

    timer = new THREE.Timer()
    timer.connect(document)

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.05))
    scene.add(new THREE.HemisphereLight(0xffffff, 0x161822, 0.85))

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0)
    keyLight.position.set(2.4, 3.8, 4.5)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.7)
    fillLight.position.set(-3.2, 1.2, 3.0)
    scene.add(fillLight)

    rimLight = new THREE.PointLight('#34d399', 8, 12, 2)
    rimLight.position.set(-1.9, 0.7, 2.3)
    scene.add(rimLight)

    // Shared Case Geometry & Edge Material
    caseGeometry = new THREE.BoxGeometry(CASE_WIDTH, CASE_HEIGHT, CASE_DEPTH)
    sharedEdgeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x20232c,
      roughness: 0.28,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12
    })

    // Soft elliptical floor contact shadow + glowing studio pedestal ring beneath active case
    const shadowGeo = new THREE.PlaneGeometry(1.75, 0.85)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createSoftShadowTexture(),
      transparent: true,
      depthWrite: false
    })
    shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
    shadowMesh.rotation.x = -Math.PI / 2
    shadowMesh.position.set(0, -1.03, 0.55)
    scene.add(shadowMesh)

    const pedestalGeo = new THREE.PlaneGeometry(1.9, 0.95)
    const pedestalMat = new THREE.MeshBasicMaterial({
      map: createPedestalRingTexture(),
      color: targetRimColor.clone(),
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    pedestalRingMesh = new THREE.Mesh(pedestalGeo, pedestalMat)
    pedestalRingMesh.rotation.x = -Math.PI / 2
    pedestalRingMesh.position.set(0, -1.02, ACTIVE_CASE_Z)
    scene.add(pedestalRingMesh)

    // 4-point Shiny star sparkle particles
    const sparklePositions = new Float32Array(SPARKLE_COUNT * 3)
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      sparklePositions[i * 3] = (Math.random() - 0.5) * 4.4
      sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 2.7
      sparklePositions[i * 3 + 2] = -0.8 - Math.random() * 1.8
    }
    const sparkleGeo = new THREE.BufferGeometry()
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3))
    const sparkleMat = new THREE.PointsMaterial({
      map: createSparkleStarTexture(),
      color: '#f5c451',
      size: 0.16,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    sparklePoints = new THREE.Points(sparkleGeo, sparkleMat)
    scene.add(sparklePoints)

    buildCaseMeshes()
    updateActiveColors()
    if (pedestalRingMesh) {
      pedestalRingMesh.material.color.copy(targetRimColor)
    }

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (entry) {
          updateCameraAspect(entry.contentRect.width, entry.contentRect.height)
        }
      })
      resizeObserver.observe(container)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    if (options.paused?.value) {
      renderer.render(scene, camera)
    } else {
      startLoop()
    }
  }

  onMounted(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    initThreeScene()
  })

  watch(
    () => options.items.value.map((item) => item.game.group).join(','),
    () => {
      buildCaseMeshes()
      updateActiveColors()
    }
  )

  watch(
    () => options.items.value.map((item) => `${item.progress.caught}/${item.progress.total}`).join('|'),
    () => {
      refreshCaseTexturesProgress()
      updateActiveColors()
    }
  )

  watch(
    () => options.activeIndex.value,
    () => {
      updateActiveColors()
    }
  )

  watch(
    () => options.isSpinInspect.value,
    (spinning) => {
      if (spinning) {
        resetInspectRotation()
      }
    }
  )

  watch(
    () => options.flipState.value,
    (nextState) => {
      if (nextState !== 'flipping-to-back' && nextState !== 'flipping-to-front') {
        if (nextState === 'front') {
          cachedHandoffRect = null
        }
        return
      }

      cachedHandoffRect = projectActiveCaseRect(HANDOFF_Z, HANDOFF_SCALE)
      const activeEntry = caseEntries[options.activeIndex.value]
      flipElapsed = 0
      flipCompletionEmitted = false

      if (activeEntry) {
        flipStartRotY = nextState === 'flipping-to-back' ? normalizeAngleToPi(activeEntry.mesh.rotation.y) : Math.PI / 2
        flipStartRotX = activeEntry.mesh.rotation.x
        flipStartY = activeEntry.mesh.position.y
        flipStartZ = activeEntry.mesh.position.z
        flipStartScale = activeEntry.mesh.scale.x
      } else {
        flipStartRotY = nextState === 'flipping-to-back' ? REST_ROT_Y : Math.PI / 2
        flipStartRotX = 0
        flipStartY = 0
        flipStartZ = nextState === 'flipping-to-back' ? ACTIVE_CASE_Z : HANDOFF_Z
        flipStartScale = nextState === 'flipping-to-back' ? ACTIVE_CASE_SCALE : HANDOFF_SCALE
      }

      isDragging = false
      activePointerId = null
      swipeOffsetWorld = 0
      options.onFlipProgress?.(nextState === 'flipping-to-back' ? 0 : 1, cachedHandoffRect)
      startLoop()
    }
  )

  watch(
    () => options.paused?.value,
    (isPaused) => {
      if (isPaused) {
        if (renderer && scene && camera && !isDisposed) {
          renderer.render(scene, camera)
        }
        stopLoop()
      } else {
        startLoop()
      }
    }
  )

  onBeforeUnmount(() => {
    isDisposed = true
    stopLoop()
    timer?.dispose()
    resizeObserver?.disconnect()
    document.removeEventListener('visibilitychange', handleVisibilityChange)

    disposeCaseEntries()
    caseGeometry?.dispose()
    sharedEdgeMaterial?.dispose()

    if (shadowMesh) {
      shadowMesh.geometry.dispose()
      shadowMesh.material.map?.dispose()
      shadowMesh.material.dispose()
    }

    if (pedestalRingMesh) {
      pedestalRingMesh.geometry.dispose()
      pedestalRingMesh.material.map?.dispose()
      pedestalRingMesh.material.dispose()
    }

    if (sparklePoints) {
      sparklePoints.geometry.dispose()
      sparklePoints.material.map?.dispose()
      sparklePoints.material.dispose()
    }

    if (renderer) {
      const canvas = renderer.domElement
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored)
      canvas.remove()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer = null
    }

    scene = null
    camera = null
  })

  return {
    isWebGLSupported,
    getActiveCaseRect: () => projectActiveCaseRect(HANDOFF_Z, HANDOFF_SCALE),
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel
  }
}
