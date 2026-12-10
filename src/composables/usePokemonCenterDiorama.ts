import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import * as THREE from 'three'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { loadImageSafe } from '@/utils/switchCaseTexture'
import type { BallTheme, ResolvedThemeMode, SpriteType } from '@/types'

// ******************************
// CONSTANTS & PURE MATH HELPERS
// ******************************
export const DIORAMA_INTRO_YAW = 0.22
export const DIORAMA_INTRO_PITCH = 1.24
export const DIORAMA_INTRO_DIST = 9.2

export const DIORAMA_REST_YAW = 0.1
export const DIORAMA_REST_PITCH = 0.23
export const DIORAMA_REST_DIST = 7.4

export const DIORAMA_MIN_YAW = -1.05
export const DIORAMA_MAX_YAW = 1.05
export const DIORAMA_MIN_PITCH = 0.08
export const DIORAMA_MAX_PITCH = 1.18

const PAN_IN_MS = 680
const PAN_OUT_MS = 420

const BALL_CREST_HEX: Record<BallTheme, number> = {
  pokeball: 0xdc1f28,
  greatball: 0x1a6fd1,
  masterball: 0x7b2fa0,
  safariball: 0x4c7a2e
}

export const easeOutCubic = (t: number): number => {
  const clamped = Math.max(0, Math.min(1, t))
  return 1 - Math.pow(1 - clamped, 3)
}

export const clampOrbitAngles = (yaw: number, pitch: number): { yaw: number; pitch: number } => {
  return {
    yaw: Math.max(DIORAMA_MIN_YAW, Math.min(DIORAMA_MAX_YAW, yaw)),
    pitch: Math.max(DIORAMA_MIN_PITCH, Math.min(DIORAMA_MAX_PITCH, pitch))
  }
}

export const computeDioramaCameraPose = (
  yaw: number,
  pitch: number,
  distance: number,
  targetY = 0.85,
  targetZ = -0.3
): { x: number; y: number; z: number; targetX: number; targetY: number; targetZ: number } => {
  const cosPitch = Math.cos(pitch)
  const sinPitch = Math.sin(pitch)
  return {
    x: Math.sin(yaw) * cosPitch * distance,
    y: targetY + sinPitch * distance,
    z: targetZ + Math.cos(yaw) * cosPitch * distance,
    targetX: 0,
    targetY,
    targetZ
  }
}

const prefersReducedMotion = (): boolean => {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const createMeadowFloorTexture = (isDark: boolean): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = isDark ? '#172036' : '#a0bff2'
  ctx.fillRect(0, 0, 128, 128)

  ctx.fillStyle = isDark ? '#2a3b61' : '#7c9dd9'
  const tufts: readonly [number, number][] = [
    [16, 22],
    [76, 36],
    [42, 84],
    [104, 102]
  ]
  for (const [x, y] of tufts) {
    ctx.fillRect(x, y + 2, 3, 6)
    ctx.fillRect(x + 5, y, 3, 8)
    ctx.fillRect(x + 10, y + 2, 3, 6)
  }

  if (isDark) {
    ctx.fillStyle = '#3d5485'
    ctx.fillRect(58, 14, 3, 3)
    ctx.fillRect(14, 108, 3, 3)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(9, 9)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  return tex
}

export type ProjectedSpriteOverlay = {
  visible: boolean
  x: number
  y: number
  size: number
}

export type UsePokemonCenterDioramaOptions = {
  containerRef: Ref<HTMLElement | null>
  pokemonId: Ref<number>
  spriteStyle: Ref<SpriteType>
  isCaught: Ref<boolean>
  isDimmedUncaught: Ref<boolean>
  mode: Ref<ResolvedThemeMode>
  ball: Ref<BallTheme>
}

export const usePokemonCenterDiorama = (options: UsePokemonCenterDioramaOptions) => {
  const isWebGLSupported = ref(true)
  const isPanningOut = ref(false)
  const projectedOverlay = ref<ProjectedSpriteOverlay>({ visible: false, x: 0, y: 0, size: 120 })

  let renderer: THREE.WebGLRenderer | null = null
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let timer: THREE.Timer | null = null
  let resizeObserver: ResizeObserver | null = null

  let currentYaw = DIORAMA_INTRO_YAW
  let currentPitch = DIORAMA_INTRO_PITCH
  let currentDist = DIORAMA_INTRO_DIST
  let targetYaw = DIORAMA_REST_YAW
  let targetPitch = DIORAMA_REST_PITCH
  let targetDist = DIORAMA_REST_DIST

  let panState: 'in' | 'idle' | 'out' = 'in'
  let panElapsedMs = 0
  let panStartYaw = DIORAMA_INTRO_YAW
  let panStartPitch = DIORAMA_INTRO_PITCH
  let panStartDist = DIORAMA_INTRO_DIST
  let onPanOutComplete: (() => void) | null = null

  let isDragging = false
  let lastPointerX = 0
  let lastPointerY = 0
  let sparkleBurst = 0

  // Dynamic scene nodes
  let spritePlane: THREE.Mesh | null = null
  let spriteMaterial: THREE.MeshBasicMaterial | null = null
  let spriteTexture: THREE.Texture | null = null
  let shadowRingMat: THREE.MeshBasicMaterial | null = null
  let sparkleMeshes: THREE.Mesh[] = []
  let cloudMeshes: THREE.Mesh[] = []
  let floorMesh: THREE.Mesh | null = null
  let floorTexture: THREE.CanvasTexture | null = null
  let crestTopMat: THREE.MeshLambertMaterial | null = null
  let roofMainMat: THREE.MeshLambertMaterial | null = null
  let roofDarkMat: THREE.MeshLambertMaterial | null = null
  let wallMat: THREE.MeshLambertMaterial | null = null
  let windowMat: THREE.MeshStandardMaterial | null = null
  let treeLightMat: THREE.MeshLambertMaterial | null = null
  let treeDarkMat: THREE.MeshLambertMaterial | null = null
  let fenceMat: THREE.MeshLambertMaterial | null = null
  let stoneMat: THREE.MeshLambertMaterial | null = null
  let nightStarsGroup: THREE.Group | null = null
  let centerGlowLight: THREE.PointLight | null = null
  let ambientLight: THREE.AmbientLight | null = null
  let dirLight: THREE.DirectionalLight | null = null
  let loadRequestToken = 0

  const addVoxelBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    castShadow = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  const applyThemeColors = () => {
    if (!scene) return
    const isDark = options.mode.value === 'dark'
    const skyColor = isDark ? 0x0f172b : 0x99c4f7
    scene.background = new THREE.Color(skyColor)
    scene.fog = new THREE.Fog(skyColor, 14, 30)

    if (floorMesh) {
      floorTexture?.dispose()
      floorTexture = createMeadowFloorTexture(isDark)
      const mat = floorMesh.material as THREE.MeshLambertMaterial
      mat.map = floorTexture
      mat.needsUpdate = true
    }

    if (crestTopMat) crestTopMat.color.setHex(BALL_CREST_HEX[options.ball.value] ?? 0xdc1f28)
    if (wallMat) wallMat.color.setHex(isDark ? 0xcad4eb : 0xf7f9ff)
    if (roofMainMat) roofMainMat.color.setHex(0xe04f47)
    if (roofDarkMat) roofDarkMat.color.setHex(0xb3362f)
    if (windowMat) {
      windowMat.color.setHex(isDark ? 0xffe082 : 0x94d5ff)
      windowMat.emissive.setHex(isDark ? 0xffc145 : 0x3b78b8)
      windowMat.emissiveIntensity = isDark ? 0.9 : 0.15
    }
    if (treeLightMat) treeLightMat.color.setHex(isDark ? 0x386347 : 0x6cb339)
    if (treeDarkMat) treeDarkMat.color.setHex(isDark ? 0x254531 : 0x4a8522)
    if (fenceMat) fenceMat.color.setHex(isDark ? 0xcad6f0 : 0xffffff)
    if (stoneMat) stoneMat.color.setHex(isDark ? 0x546487 : 0xdce4f5)
    if (nightStarsGroup) nightStarsGroup.visible = isDark
    cloudMeshes.forEach((m) => {
      m.visible = !isDark
    })
    if (centerGlowLight) centerGlowLight.intensity = isDark ? 2.4 : 0.4
    if (ambientLight) ambientLight.intensity = isDark ? 0.85 : 1.15
    if (dirLight) {
      dirLight.intensity = isDark ? 0.95 : 1.35
      dirLight.color.setHex(isDark ? 0xb4cbff : 0xfff8eb)
    }
  }

  const updateSpriteVisualState = () => {
    if (shadowRingMat) {
      shadowRingMat.color.setHex(options.isCaught.value ? 0xf5c451 : 0x162038)
      shadowRingMat.opacity = options.isCaught.value ? 0.55 : 0.28
    }

    if (spriteMaterial) {
      const dim = !options.isCaught.value && options.isDimmedUncaught.value
      spriteMaterial.color.setHex(dim ? 0x959cb0 : 0xffffff)
      spriteMaterial.opacity = dim ? 0.62 : 1
    }

    sparkleMeshes.forEach((mesh) => {
      mesh.visible = options.isCaught.value
    })
  }

  const loadPokemonTexture = async () => {
    const token = ++loadRequestToken
    const style = options.spriteStyle.value
    if (style === 'showdown') {
      if (spritePlane) spritePlane.visible = false
      return
    }

    if (spritePlane) spritePlane.visible = true
    const primaryUrl = getPokemonSpriteUrl(options.pokemonId.value, style)
    let img = await loadImageSafe(primaryUrl, true)
    if (!img && style !== 'artwork') {
      img = await loadImageSafe(getPokemonSpriteUrl(options.pokemonId.value, 'artwork'), true)
    }
    if (token !== loadRequestToken || !img || !spriteMaterial) return

    const canvas = document.createElement('canvas')
    const w = img.naturalWidth || 96
    const h = img.naturalHeight || 96
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, w, h)

    spriteTexture?.dispose()
    spriteTexture = new THREE.CanvasTexture(canvas)
    spriteTexture.colorSpace = THREE.SRGBColorSpace
    const filter = style === 'default' ? THREE.NearestFilter : THREE.LinearFilter
    spriteTexture.magFilter = filter
    spriteTexture.minFilter = filter
    spriteTexture.needsUpdate = true

    spriteMaterial.map = spriteTexture
    spriteMaterial.needsUpdate = true
  }

  const buildScene = () => {
    const container = options.containerRef.value
    if (!container) return

    const width = container.clientWidth || 390
    const height = container.clientHeight || 720

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      isWebGLSupported.value = false
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(renderer.domElement)

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 60)

    ambientLight = new THREE.AmbientLight(0xffffff, 1.1)
    scene.add(ambientLight)

    dirLight = new THREE.DirectionalLight(0xfff8eb, 1.3)
    dirLight.position.set(6, 11, 7)
    dirLight.castShadow = true
    dirLight.shadow.mapSize.set(512, 512)
    scene.add(dirLight)

    // Ground plane
    floorTexture = createMeadowFloorTexture(options.mode.value === 'dark')
    floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshLambertMaterial({ map: floorTexture }))
    floorMesh.rotation.x = -Math.PI / 2
    floorMesh.receiveShadow = true
    scene.add(floorMesh)

    // Stepping stone walkway
    stoneMat = new THREE.MeshLambertMaterial({ color: 0xdce4f5 })
    for (let z = -1.2; z >= -3.8; z -= 0.85) {
      addVoxelBox(scene, 1.45, 0.06, 0.55, 0, 0.03, z, stoneMat)
    }

    // Pokémon Center building (z = -5.4)
    const centerGroup = new THREE.Group()
    centerGroup.position.set(0, 0, -5.4)
    scene.add(centerGroup)

    const trimMat = new THREE.MeshLambertMaterial({ color: 0xb7c6e6 })
    wallMat = new THREE.MeshLambertMaterial({ color: 0xf7f9ff })
    roofMainMat = new THREE.MeshLambertMaterial({ color: 0xe04f47 })
    roofDarkMat = new THREE.MeshLambertMaterial({ color: 0xb3362f })
    crestTopMat = new THREE.MeshLambertMaterial({ color: BALL_CREST_HEX[options.ball.value] ?? 0xdc1f28 })
    const crestBandMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
    const seamMat = new THREE.MeshLambertMaterial({ color: 0x1a2030 })
    windowMat = new THREE.MeshStandardMaterial({ color: 0x94d5ff, roughness: 0.25, metalness: 0.1 })

    addVoxelBox(centerGroup, 5.4, 0.44, 3.2, 0, 0.22, 0, trimMat, true)
    addVoxelBox(centerGroup, 5.0, 2.0, 2.8, 0, 1.44, 0, wallMat, true)
    addVoxelBox(centerGroup, 5.5, 0.42, 3.3, 0, 2.65, 0, roofDarkMat, true)
    addVoxelBox(centerGroup, 4.7, 0.44, 2.7, 0, 3.06, 0, roofMainMat, true)
    addVoxelBox(centerGroup, 3.3, 0.36, 1.9, 0, 3.45, 0, roofMainMat, true)

    // Poké Ball crest on roof front
    addVoxelBox(centerGroup, 1.05, 0.44, 0.2, 0, 3.05, 1.45, crestTopMat)
    addVoxelBox(centerGroup, 1.05, 0.28, 0.2, 0, 2.68, 1.45, crestBandMat)
    addVoxelBox(centerGroup, 1.08, 0.12, 0.22, 0, 2.84, 1.48, seamMat)

    // Entrance doors & windows
    addVoxelBox(centerGroup, 1.2, 1.5, 0.12, 0, 0.95, 1.42, windowMat)
    addVoxelBox(centerGroup, 0.95, 0.78, 0.12, -1.65, 1.3, 1.42, windowMat)
    addVoxelBox(centerGroup, 0.95, 0.78, 0.12, 1.65, 1.3, 1.42, windowMat)

    centerGlowLight = new THREE.PointLight(0xffd269, 1.2, 8)
    centerGlowLight.position.set(0, 1.4, -3.5)
    scene.add(centerGlowLight)

    // 4 Tiered Pixel Trees
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x785032 })
    treeLightMat = new THREE.MeshLambertMaterial({ color: 0x6cb339 })
    treeDarkMat = new THREE.MeshLambertMaterial({ color: 0x4a8522 })
    const treeCoords: [number, number][] = [
      [-4.2, -4.5],
      [4.2, -4.5],
      [-4.7, -1.4],
      [4.7, -1.4]
    ]
    for (const [tx, tz] of treeCoords) {
      const tree = new THREE.Group()
      tree.position.set(tx, 0, tz)
      addVoxelBox(tree, 0.5, 1.1, 0.5, 0, 0.55, 0, trunkMat, true)
      addVoxelBox(tree, 1.75, 0.78, 1.75, 0, 1.45, 0, treeDarkMat, true)
      addVoxelBox(tree, 1.35, 0.68, 1.35, 0, 2.15, 0, treeLightMat, true)
      addVoxelBox(tree, 0.85, 0.52, 0.85, 0, 2.7, 0, treeLightMat, true)
      scene.add(tree)
    }

    // Left & right white picket fences
    fenceMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
    for (const side of [-1, 1]) {
      addVoxelBox(scene, 2.4, 0.12, 0.12, side * 3.1, 0.55, -1.1, fenceMat)
      addVoxelBox(scene, 2.4, 0.12, 0.12, side * 3.1, 0.28, -1.1, fenceMat)
      for (let i = 0; i < 4; i++) {
        addVoxelBox(scene, 0.22, 0.84, 0.16, side * (2.15 + i * 0.62), 0.42, -1.1, fenceMat, true)
      }
    }

    // Day clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
    cloudMeshes = [
      addVoxelBox(scene, 2.8, 0.55, 1.0, -4.5, 5.8, -11, cloudMat),
      addVoxelBox(scene, 3.4, 0.6, 1.1, 3.8, 6.4, -12, cloudMat)
    ]

    // Night stars
    nightStarsGroup = new THREE.Group()
    const starMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    const starCoords: [number, number, number][] = [
      [-5.5, 5.2, -11],
      [-2.0, 6.5, -12],
      [1.8, 5.6, -11.5],
      [5.2, 6.2, -11],
      [3.5, 4.8, -10.5]
    ]
    for (const [sx, sy, sz] of starCoords) {
      addVoxelBox(nightStarsGroup, 0.14, 0.14, 0.14, sx, sy, sz, starMat)
    }
    scene.add(nightStarsGroup)

    // Ground shadow / caught golden halo beneath centerpiece Pokémon
    shadowRingMat = new THREE.MeshBasicMaterial({
      color: 0x162038,
      transparent: true,
      opacity: 0.3
    })
    const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.76, 24), shadowRingMat)
    shadowDisc.rotation.x = -Math.PI / 2
    shadowDisc.position.set(0, 0.02, 0.2)
    scene.add(shadowDisc)

    // Centerpiece Pokémon billboard
    spriteMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide
    })
    spritePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), spriteMaterial)
    spritePlane.position.set(0, 0.95, 0.2)
    scene.add(spritePlane)

    // Orbiting 3D Golden Shiny Sparkle Crystals
    const sparkleGeo = new THREE.OctahedronGeometry(0.11, 0)
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xf5c451 })
    sparkleMeshes = Array.from({ length: 6 }, () => {
      const m = new THREE.Mesh(sparkleGeo, sparkleMat)
      scene!.add(m)
      return m
    })

    applyThemeColors()
    updateSpriteVisualState()
    void loadPokemonTexture()

    // Start pan-in animation (or snap immediately if reduced motion)
    if (prefersReducedMotion()) {
      panState = 'idle'
      currentYaw = DIORAMA_REST_YAW
      currentPitch = DIORAMA_REST_PITCH
      currentDist = DIORAMA_REST_DIST
    } else {
      panState = 'in'
      panElapsedMs = 0
      currentYaw = DIORAMA_INTRO_YAW
      currentPitch = DIORAMA_INTRO_PITCH
      currentDist = DIORAMA_INTRO_DIST
      panStartYaw = DIORAMA_INTRO_YAW
      panStartPitch = DIORAMA_INTRO_PITCH
      panStartDist = DIORAMA_INTRO_DIST
      targetYaw = DIORAMA_REST_YAW
      targetPitch = DIORAMA_REST_PITCH
      targetDist = DIORAMA_REST_DIST
    }

    timer = new THREE.Timer()
    timer.connect(document)

    renderer.setAnimationLoop(() => {
      if (!renderer || !scene || !camera || !timer) return
      timer.update()
      const delta = Math.min(0.05, timer.getDelta())
      const elapsed = timer.getElapsed()

      if (panState === 'in') {
        panElapsedMs += delta * 1000
        const t = easeOutCubic(panElapsedMs / PAN_IN_MS)
        currentYaw = THREE.MathUtils.lerp(panStartYaw, targetYaw, t)
        currentPitch = THREE.MathUtils.lerp(panStartPitch, targetPitch, t)
        currentDist = THREE.MathUtils.lerp(panStartDist, targetDist, t)
        if (panElapsedMs >= PAN_IN_MS) {
          panState = 'idle'
        }
      } else if (panState === 'out') {
        panElapsedMs += delta * 1000
        const t = easeOutCubic(panElapsedMs / PAN_OUT_MS)
        currentYaw = THREE.MathUtils.lerp(panStartYaw, DIORAMA_INTRO_YAW, t)
        currentPitch = THREE.MathUtils.lerp(panStartPitch, DIORAMA_INTRO_PITCH, t)
        currentDist = THREE.MathUtils.lerp(panStartDist, DIORAMA_INTRO_DIST, t)
        if (panElapsedMs >= PAN_OUT_MS) {
          panState = 'idle'
          isPanningOut.value = false
          const cb = onPanOutComplete
          onPanOutComplete = null
          cb?.()
          return
        }
      } else {
        const damp = 1 - Math.exp(-9 * delta)
        currentYaw += (targetYaw - currentYaw) * damp
        currentPitch += (targetPitch - currentPitch) * damp
        currentDist += (targetDist - currentDist) * damp
      }

      const pose = computeDioramaCameraPose(currentYaw, currentPitch, currentDist)
      camera.position.set(pose.x, pose.y, pose.z)
      camera.lookAt(pose.targetX, pose.targetY, pose.targetZ)

      // Gentle idle bob & billboard Y facing camera
      const bob = prefersReducedMotion() ? 0 : Math.sin(elapsed * 3.1) * 0.05
      if (spritePlane) {
        spritePlane.position.y = 0.92 + bob
        spritePlane.rotation.y = Math.atan2(camera.position.x, camera.position.z - 0.2)
      }

      // Animate Showdown GIF overlay projection when spriteStyle === 'showdown'
      if (options.spriteStyle.value === 'showdown' && renderer.domElement) {
        const vec = new THREE.Vector3(0, 0.92 + bob, 0.2).project(camera)
        const cw = renderer.domElement.clientWidth
        const ch = renderer.domElement.clientHeight
        projectedOverlay.value = {
          visible: vec.z < 1,
          x: (vec.x * 0.5 + 0.5) * cw,
          y: (-vec.y * 0.5 + 0.5) * ch,
          size: Math.max(88, Math.min(180, (1.75 / currentDist) * ch * 0.88))
        }
      } else if (projectedOverlay.value.visible) {
        projectedOverlay.value = { visible: false, x: 0, y: 0, size: 120 }
      }

      // Drift clouds slowly
      cloudMeshes.forEach((m, idx) => {
        m.position.x += delta * (idx === 0 ? 0.18 : 0.12)
        if (m.position.x > 7.5) m.position.x = -7.5
      })

      // Orbiting 3D shiny sparkles
      if (options.isCaught.value) {
        sparkleBurst = Math.max(0, sparkleBurst - delta * 1.4)
        const radius = 0.92 + sparkleBurst * 0.7
        sparkleMeshes.forEach((mesh, idx) => {
          const angle = elapsed * 1.8 + (idx * Math.PI * 2) / sparkleMeshes.length
          mesh.position.set(
            Math.cos(angle) * radius,
            0.85 + Math.sin(elapsed * 2.8 + idx) * 0.28 + sparkleBurst * 0.35,
            0.2 + Math.sin(angle) * radius
          )
          mesh.rotation.y = elapsed * 2.5
        })
      }

      renderer.render(scene, camera)
    })

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (!entry || !renderer || !camera) return
        const nextW = entry.contentRect.width
        const nextH = entry.contentRect.height
        if (nextW > 0 && nextH > 0) {
          camera.aspect = nextW / nextH
          camera.updateProjectionMatrix()
          renderer.setSize(nextW, nextH)
        }
      })
      resizeObserver.observe(container)
    }
  }

  // ******************************
  // POINTER ORBIT CONTROLS
  // ******************************
  const handlePointerDown = (event: PointerEvent) => {
    if (panState === 'out') return
    isDragging = true
    lastPointerX = event.clientX
    lastPointerY = event.clientY
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (!isDragging || panState === 'out') return
    const dx = event.clientX - lastPointerX
    const dy = event.clientY - lastPointerY
    lastPointerX = event.clientX
    lastPointerY = event.clientY

    if (panState === 'in') {
      panState = 'idle'
    }
    const clamped = clampOrbitAngles(targetYaw - dx * 0.008, targetPitch + dy * 0.007)
    targetYaw = clamped.yaw
    targetPitch = clamped.pitch
  }

  const handlePointerUp = () => {
    isDragging = false
  }

  const panOutAndClose = (onDone: () => void) => {
    if (!isWebGLSupported.value || prefersReducedMotion() || !renderer) {
      onDone()
      return
    }
    if (panState === 'out') return
    isPanningOut.value = true
    panState = 'out'
    panElapsedMs = 0
    panStartYaw = currentYaw
    panStartPitch = currentPitch
    panStartDist = currentDist
    onPanOutComplete = onDone
  }

  // ******************************
  // WATCHERS & CLEANUP
  // ******************************
  watch([options.mode, options.ball], () => {
    applyThemeColors()
  })

  watch([options.pokemonId, options.spriteStyle], () => {
    void loadPokemonTexture()
  })

  watch(
    () => options.isCaught.value,
    (caught, prevCaught) => {
      if (caught && !prevCaught) {
        sparkleBurst = 1
      }
      updateSpriteVisualState()
    }
  )

  watch(() => options.isDimmedUncaught.value, updateSpriteVisualState)

  onMounted(() => {
    buildScene()
  })

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    resizeObserver = null
    timer?.dispose()
    timer = null

    if (renderer) {
      renderer.setAnimationLoop(null)
    }

    if (scene) {
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          mesh.geometry.dispose()
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of mats) {
            for (const value of Object.values(mat)) {
              if ((value as THREE.Texture | null)?.isTexture) {
                ;(value as THREE.Texture).dispose()
              }
            }
            mat.dispose()
          }
        }
      })
    }

    spriteTexture?.dispose()
    floorTexture?.dispose()
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer = null
    scene = null
    camera = null
  })

  return {
    isWebGLSupported,
    isPanningOut,
    projectedOverlay,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    panOutAndClose
  }
}
