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

export type SwitchCaseItem = {
  game: GameGroupMeta
  visual: GameCaseVisualMeta
  progress: CaseProgressSnapshot
}

type UseSwitchCaseCarouselOptions = {
  containerRef: Readonly<Ref<HTMLElement | null>>
  items: Readonly<Ref<readonly SwitchCaseItem[]>>
  activeIndex: Readonly<Ref<number>>
  isSpinInspect: Readonly<Ref<boolean>>
  onSelectIndex: (index: number) => void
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
  isComplete: boolean
}

const CASE_WIDTH = 1.05
const CASE_HEIGHT = 1.7
const CASE_DEPTH = 0.12
const SPARKLE_COUNT = 36
const INSPECT_ROT_Y = -0.45
const INSPECT_ROT_X = 0.06
const SWIPE_THRESHOLD_PX = 38
const TAP_THRESHOLD_PX = 8

/** Resting pose of a case relative to the active slot (shared by initial snap and the damped animation) */
const getCasePose = (diff: number) => {
  const absDiff = Math.abs(diff)
  return {
    x: diff * 1.38,
    z: diff === 0 ? 0.56 : -0.68 - (absDiff - 1) * 0.72,
    scale: diff === 0 ? 1.04 : absDiff === 1 ? 0.78 : 0.6,
    rotY: diff === 0 ? -0.18 : diff > 0 ? -0.58 : 0.58,
    tint: diff === 0 ? 1 : absDiff === 1 ? 0.72 : 0.45
  }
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

export const useSwitchCaseCarousel = (options: UseSwitchCaseCarouselOptions) => {
  const isWebGLSupported = ref(true)

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let rimLight: THREE.PointLight | null = null
  let caseGeometry: THREE.BoxGeometry | null = null
  let sharedEdgeMaterial: THREE.MeshPhysicalMaterial | null = null
  let shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  let sparklePoints: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | null = null
  let resizeObserver: ResizeObserver | null = null
  let motionMediaQuery: MediaQueryList | null = null

  let caseEntries: CaseMeshEntry[] = []
  let isDisposed = false
  let isReducedMotion = false
  let lastFrameTime = 0
  let animElapsed = 0

  // Interactive gesture state
  let isDragging = false
  let activePointerId: number | null = null
  let pointerStartX = 0
  let pointerStartY = 0
  let pointerLastX = 0
  let pointerLastY = 0
  let swipeOffsetWorld = 0
  let inspectRotY = INSPECT_ROT_Y
  let inspectRotX = INSPECT_ROT_X
  const targetRimColor = new THREE.Color('#34d399')
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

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

      const spineCanvas = createSpineCanvas(item.visual)
      const spineTexture = new THREE.CanvasTexture(spineCanvas)
      spineTexture.colorSpace = THREE.SRGBColorSpace
      spineTexture.anisotropy = maxAnisotropy

      const backCanvas = createBackCoverCanvas(item.game, item.visual, item.progress)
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
      const pose = getCasePose(getWrappedDiff(index, options.activeIndex.value, list.length))
      mesh.position.set(pose.x, 0, pose.z)
      mesh.rotation.y = pose.rotY
      mesh.scale.setScalar(pose.scale)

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
        spineMaterial,
        isComplete
      })
    })
  }

  const refreshCaseTexturesProgress = () => {
    const list = options.items.value
    list.forEach((item, index) => {
      const entry = caseEntries[index]
      if (!entry || entry.groupKey !== item.game.group) return

      const isComplete = item.progress.percent >= 100
      entry.isComplete = isComplete
      entry.frontMaterial.iridescence = isComplete ? 0.85 : 0
      entry.backMaterial.iridescence = isComplete ? 0.75 : 0

      drawBackCoverProgress(entry.backCanvas, item.game, item.visual, item.progress)
      entry.backTexture.needsUpdate = true

      redrawFrontCoverProgress(entry.frontCanvas, item.game, item.visual, item.progress, () => {
        if (!isDisposed) {
          entry.frontTexture.needsUpdate = true
        }
      })
    })
  }

  const updateCameraAspect = (width: number, height: number) => {
    if (!camera || !renderer || width <= 0 || height <= 0) return
    const aspect = width / height
    camera.aspect = aspect
    camera.position.z = aspect < 1.18 ? 5.25 : 4.75
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
  }

  const updateActiveColors = () => {
    const activeItem = options.items.value[options.activeIndex.value]
    if (!activeItem) return
    const isComplete = activeItem.progress.percent >= 100
    targetRimColor.set(isComplete ? '#f5c451' : activeItem.visual.accentColor)
    if (sparklePoints) {
      sparklePoints.material.color.set(isComplete ? '#f5c451' : activeItem.visual.accentColor)
    }
  }

  const animate = (now: number) => {
    if (isDisposed || !renderer || !scene || !camera) return

    const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016
    lastFrameTime = now
    if (!isReducedMotion) {
      animElapsed += dt
    }

    const count = caseEntries.length
    const activeIdx = options.activeIndex.value
    const damp = 1 - Math.exp(-10 * dt)

    if (rimLight) {
      rimLight.color.lerp(targetRimColor, damp)
    }

    if (sparklePoints && !isReducedMotion) {
      sparklePoints.rotation.y = animElapsed * 0.08
      sparklePoints.position.y = Math.sin(animElapsed * 0.9) * 0.08
    }

    for (let i = 0; i < count; i++) {
      const entry = caseEntries[i]!
      const diff = getWrappedDiff(i, activeIdx, count)
      const isVisible = Math.abs(diff) <= 2
      entry.mesh.visible = isVisible
      if (!isVisible) continue

      const pose = getCasePose(diff)
      const targetX = pose.x + (isDragging && !options.isSpinInspect.value ? swipeOffsetWorld : 0)
      const targetZ = pose.z
      const targetScale = pose.scale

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
          targetY = isReducedMotion ? 0 : Math.sin(animElapsed * 1.8) * 0.025
        } else if (isReducedMotion) {
          targetRotY = -0.14
          targetRotX = 0
          targetY = 0
        } else {
          targetY = Math.sin(animElapsed * 1.9) * 0.042
          targetRotY = -0.2 + Math.sin(animElapsed * 1.25) * 0.14
          targetRotX = Math.cos(animElapsed * 1.05) * 0.04
        }
      }

      entry.frontMaterial.color.setScalar(pose.tint)
      entry.spineMaterial.color.setScalar(pose.tint)
      entry.backMaterial.color.setScalar(pose.tint)

      entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, targetX, damp)
      entry.mesh.position.y = THREE.MathUtils.lerp(entry.mesh.position.y, targetY, damp)
      entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, targetZ, damp)

      const scaleVal = THREE.MathUtils.lerp(entry.mesh.scale.x, targetScale, damp)
      entry.mesh.scale.setScalar(scaleVal)

      if (diff === 0 && options.isSpinInspect.value && isDragging) {
        entry.mesh.rotation.y = targetRotY
        entry.mesh.rotation.x = targetRotX
      } else {
        entry.mesh.rotation.y = THREE.MathUtils.lerp(entry.mesh.rotation.y, targetRotY, damp)
        entry.mesh.rotation.x = THREE.MathUtils.lerp(entry.mesh.rotation.x, targetRotX, damp)
      }
    }

    renderer.render(scene, camera)
  }

  const startLoop = () => {
    if (!renderer || isDisposed || document.hidden) return
    lastFrameTime = performance.now()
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

    if (travel < TAP_THRESHOLD_PX && camera && container) {
      const rect = container.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointerNdc, camera)
        const hits = raycaster.intersectObjects(
          caseEntries.map((e) => e.mesh),
          false
        )
        const hit = hits[0]
        if (hit && typeof hit.object.userData.caseIndex === 'number') {
          const hitIndex = hit.object.userData.caseIndex as number
          if (hitIndex !== options.activeIndex.value) {
            options.onSelectIndex(hitIndex)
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
    camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50)
    camera.position.set(0, 0.06, width / height < 1.18 ? 5.25 : 4.75)
    camera.lookAt(0, -0.02, 0)
    updateCameraAspect(width, height)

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

    // Soft elliptical floor contact shadow beneath active case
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

    // Lightweight shiny sparkle particles
    const sparklePositions = new Float32Array(SPARKLE_COUNT * 3)
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      sparklePositions[i * 3] = (Math.random() - 0.5) * 4.4
      sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 2.4
      sparklePositions[i * 3 + 2] = -0.8 - Math.random() * 1.8
    }
    const sparkleGeo = new THREE.BufferGeometry()
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3))
    const sparkleMat = new THREE.PointsMaterial({
      color: '#f5c451',
      size: 0.045,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    })
    sparklePoints = new THREE.Points(sparkleGeo, sparkleMat)
    scene.add(sparklePoints)

    buildCaseMeshes()
    updateActiveColors()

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
    startLoop()
  }

  onMounted(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      isReducedMotion = motionMediaQuery.matches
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

  onBeforeUnmount(() => {
    isDisposed = true
    stopLoop()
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

    if (sparklePoints) {
      sparklePoints.geometry.dispose()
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
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel
  }
}
