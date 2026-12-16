import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js'
import { readToken } from '@/utils/meadowScene'
import type { ThemeMode } from '@/types'

// HD-2D look for the three.js meadow scenes (README: HD-2D): pixel sprites and toon scenery in a diorama, seen
// through a tilt-shift lens, with bloom on light sources, soft sun shadows, depth haze and a warm grade. Shared by the inspect view and Home's shiny garden; lazy like the rest of three.js.

// ******************************
// CONSTANTS & PURE HELPERS
// ******************************
/** Default tilt-shift blur half a view away from the focus line, in CSS px */
const TILT_BLUR_PX = 3
const SHADOW_MAP_SIZE = 1024

/**
 * The tilt-shift shaders' `h`/`v` uniform for a view `size` px across: the 9-tap blur reaches 4 × h × |focus - y|
 * of the view, so this puts `blurPx` of blur half a view away from the focus line.
 */
export const tiltShiftUniform = (blurPx: number, size: number): number => blurPx / 2 / Math.max(1, size)

/** Focus line in the shaders' UV space (0 = bottom) from a fraction of the view height measured from the top */
export const focusLineFromTop = (fromTop: number): number => 1 - Math.min(1, Math.max(0, fromTop))

/** Fused vertical tilt-shift blur, linear-to-sRGB output conversion, and warm grade + vignette */
const Hd2dVerticalTiltGradeShader = {
  name: 'Hd2dVerticalTiltGradeShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    v: { value: 1.0 / 512.0 },
    r: { value: 0.35 },
    strength: { value: 1 },
    vignette: { value: 0.5 },
    warmth: { value: new THREE.Color(1.04, 1.0, 0.93) }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float v;
    uniform float r;
    uniform float strength;
    uniform float vignette;
    uniform vec3 warmth;
    varying vec2 vUv;
    void main() {
      vec4 sum = vec4(0.0);
      float vv = v * abs(r - vUv.y);
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 4.0 * vv)) * 0.051;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 3.0 * vv)) * 0.0918;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 2.0 * vv)) * 0.12245;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 1.0 * vv)) * 0.1531;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y)) * 0.1633;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 1.0 * vv)) * 0.1531;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 2.0 * vv)) * 0.12245;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 3.0 * vv)) * 0.0918;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 4.0 * vv)) * 0.051;

      gl_FragColor = sum;
      #include <colorspace_fragment>

      vec3 color = gl_FragColor.rgb;
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      vec3 graded = mix(vec3(luma), color, 1.14) * warmth;
      vec2 fromCenter = (vUv - 0.5) * vec2(1.0, 1.2);
      float edge = smoothstep(0.32, 0.86, length(fromCenter));
      graded *= 1.0 - edge * vignette;
      gl_FragColor = vec4(mix(color, graded, strength), gl_FragColor.a);
    }`
}

// ******************************
// POST-PROCESSING PIPELINE
// ******************************
export type Hd2dPipelineOptions = {
  width: number
  height: number
  mode: ThemeMode
  /**
   * Bloom and vignette need an opaque scene: a transparent canvas (the garden floats over the page) keeps only
   * the tilt-shift and grade, which leave alpha alone.
   */
  isOpaque: boolean
  /** Tilt-shift blur half a view from the focus line, in CSS px (small canvases want less) */
  blurPx?: number
  /**
   * MSAA samples for the scene render. The composer renders into its own targets, so the canvas's `antialias`
   * never applies: without this, edges crawl while the scene moves.
   */
  samples?: number
}

export type Hd2dPipeline = {
  render: () => void
  setSize: (width: number, height: number) => void
  /**
   * Where the lens focuses (fraction of the view height from the top) and how much of the HD-2D look shows,
   * 0..1: the inspect view starts at 0 so its first frame matches the flat PC Box tile, then ramps up.
   */
  setFocus: (fromTop: number, strength: number) => void
  dispose: () => void
}

export const createHd2dPipeline = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: Hd2dPipelineOptions
): Hd2dPipeline => {
  const isDark = options.mode === 'dark'
  let width = options.width
  let height = options.height
  let strength = 1
  const blurPx = options.blurPx ?? TILT_BLUR_PX

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: options.samples ?? 0 })
  )
  // RenderPass always draws into renderTarget2 (readBuffer); two swapping passes (tiltH + tiltGrade) mean
  // renderTarget1 only receives 2D fullscreen quads and never needs MSAA or a depth buffer.
  composer.renderTarget1.dispose()
  composer.renderTarget1 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  composer.writeBuffer = composer.renderTarget1
  composer.setSize(width, height)
  composer.addPass(new RenderPass(scene, camera))

  // Bloom only on what is brighter than white (night windows, the glowing shiny gold), so sprites
  // and lit walls never wash out
  const bloom = options.isOpaque
    ? new UnrealBloomPass(new THREE.Vector2(width, height), isDark ? 0.55 : 0.3, 0.45, 1.0)
    : null
  const bloomStrength = bloom?.strength ?? 0
  if (bloom) composer.addPass(bloom)

  const tiltH = new ShaderPass(HorizontalTiltShiftShader)
  composer.addPass(tiltH)

  const tiltGrade = new ShaderPass(Hd2dVerticalTiltGradeShader)
  const vignette = options.isOpaque ? (isDark ? 0.55 : 0.28) : 0
  tiltGrade.uniforms.vignette!.value = vignette
  if (isDark) tiltGrade.uniforms.warmth!.value = new THREE.Color(1.02, 0.99, 0.95)
  composer.addPass(tiltGrade)

  const applyStrength = () => {
    tiltH.uniforms.h!.value = tiltShiftUniform(blurPx * strength, width)
    tiltGrade.uniforms.v!.value = tiltShiftUniform(blurPx * strength, height)
    tiltGrade.uniforms.strength!.value = strength
    if (bloom) bloom.strength = bloomStrength * strength
  }

  const setFocus = (fromTop: number, nextStrength: number) => {
    const line = focusLineFromTop(fromTop)
    tiltH.uniforms.r!.value = line
    tiltGrade.uniforms.r!.value = line
    strength = Math.min(1, Math.max(0, nextStrength))
    applyStrength()
  }
  setFocus(0.5, 1)

  return {
    render: () => composer.render(),
    setSize: (nextWidth, nextHeight) => {
      width = nextWidth
      height = nextHeight
      composer.setSize(width, height)
      applyStrength()
    },
    setFocus,
    dispose: () => {
      bloom?.dispose()
      tiltH.dispose()
      tiltGrade.dispose()
      composer.dispose()
    }
  }
}

// ******************************
// LIGHT, SHADOW & HAZE
// ******************************
/**
 * HD-2D lighting: a soft ambient fill and a low warm (day) or moonlit (night) key light that casts soft shadows
 * over a `halfExtent`-sized square around the origin.
 */
export const addHd2dLights = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  mode: ThemeMode,
  halfExtent: number
): THREE.DirectionalLight => {
  const isDark = mode === 'dark'
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  // Sky fill from above, bounce from the grass below; night stays readable under a cool moon, the grass still green
  scene.add(new THREE.HemisphereLight(isDark ? 0xd4e2ff : 0xfff4dc, isDark ? 0x46705f : 0x9cc191, isDark ? 1.15 : 1.3))
  const sun = new THREE.DirectionalLight(isDark ? 0xc4daff : 0xffe6bd, isDark ? 1.2 : 1.6)
  sun.position.set(6, 11, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  sun.shadow.radius = 4
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  const shadowCamera = sun.shadow.camera
  shadowCamera.left = -halfExtent
  shadowCamera.right = halfExtent
  shadowCamera.top = halfExtent
  shadowCamera.bottom = -halfExtent
  shadowCamera.near = 1
  shadowCamera.far = 40
  shadowCamera.updateProjectionMatrix()
  scene.add(sun, sun.target)
  return sun
}

/** Every mesh under `root` casts and receives shadows */
export const castShadows = (root: THREE.Object3D) => {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
  })
}

/** A floor-sized plane that shows only the shadows falling on it, so an unlit floor keeps its exact colours */
export const createShadowCatcher = (size: number, mode: ThemeMode): THREE.Mesh => {
  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.ShadowMaterial({ opacity: mode === 'dark' ? 0.42 : 0.24, color: readToken('meadow-outline', '#14221d') })
  )
  catcher.rotation.x = -Math.PI / 2
  catcher.position.y = 0.005
  catcher.receiveShadow = true
  return catcher
}
