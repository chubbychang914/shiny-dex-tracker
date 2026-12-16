// Procedural pixel-art textures for a 3D Pokémon Center meadow (walls, canopy, dome, trees, stones).
// Rendered by the 3D inspect scenery; colours follow the active mode.
// Palettes are keyed by ThemeMode, so a new mode needs one palette entry here.
import * as THREE from 'three'
import type { ThemeMode } from '@/types'

export type PokemonCenterPalette = {
  outline: string
  roofHi: string
  roofDk: string
  canopy: string
  canopyDk: string
  wallHi: string
  wall: string
  wallShade: string
  wallDeep: string
  window: string
  doorHi: string
  crestRed: string
  crestWhite: string
  treeLight: string
  treeMid: string
  treeDark: string
  trunk: string
  trunkDark: string
  stone: string
  stoneEdge: string
  /** 3D grass turf: base, tufts, tuft highlights and two kinds of tiny dots (night dew / day flowers) */
  grass: string
  grassTuft: string
  grassHi: string
  grassDotA: string
  grassDotB: string
  emissiveWarm: string
  emissiveBright: string
  /** Light the door, sign and windows through the emissive masks (night scenes) */
  windowGlow: boolean
}

const DARK_PALETTE: PokemonCenterPalette = {
  outline: '#14221d',
  roofHi: '#c77d5c',
  roofDk: '#a85042',
  canopy: '#9e2b40',
  canopyDk: '#7a1e30',
  wallHi: '#e2ece8',
  wall: '#c8d8d2',
  wallShade: '#8ca49c',
  wallDeep: '#647d75',
  window: '#ffe082',
  doorHi: '#fff2b2',
  crestRed: '#dc1f28',
  crestWhite: '#ececec',
  treeLight: '#4c8c64',
  treeMid: '#306144',
  treeDark: '#1d3d2b',
  trunk: '#573b29',
  trunkDark: '#3b271b',
  stone: '#284239',
  stoneEdge: '#182b25',
  // Night-meadow turf, crisp against the deeper #0d1a16 ground
  grass: '#1d4033',
  grassTuft: '#295742',
  grassHi: '#427c5c',
  grassDotA: '#78a898',
  grassDotB: '#f5c451',
  emissiveWarm: '#ffbe45',
  emissiveBright: '#ffe694',
  windowGlow: true
}

const LIGHT_PALETTE: PokemonCenterPalette = {
  outline: '#2c3b37',
  roofHi: '#eb9c78',
  roofDk: '#b8574a',
  canopy: '#c8384f',
  canopyDk: '#8f2538',
  wallHi: '#ffffff',
  wall: '#e6eeeb',
  wallShade: '#acc2bb',
  wallDeep: '#86a299',
  window: '#bfe6f5',
  doorHi: '#e8f7fd',
  crestRed: '#dc1f28',
  crestWhite: '#ffffff',
  treeLight: '#74b46a',
  treeMid: '#4f9354',
  treeDark: '#336e3d',
  trunk: '#7a5236',
  trunkDark: '#583a25',
  stone: '#b5cbbf',
  stoneEdge: '#8da797',
  // The daytime meadow's own tile colours (surface-0 and its tufts)
  grass: '#e3f2e8',
  grassTuft: '#bfe0ca',
  grassHi: '#a9d4b7',
  grassDotA: '#f2c6d2',
  grassDotB: '#fff1a8',
  emissiveWarm: '#ffbe45',
  emissiveBright: '#ffe694',
  windowGlow: false
}

const POKEMON_CENTER_PALETTES: Record<ThemeMode, PokemonCenterPalette> = {
  dark: DARK_PALETTE,
  light: LIGHT_PALETTE
}

export const getPokemonCenterPalette = (mode: ThemeMode): PokemonCenterPalette => POKEMON_CENTER_PALETTES[mode]

const createPixelCanvas = (
  width: number,
  height: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
  }
  return { canvas, ctx }
}

const fillPixel = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

/** 3-step nearest-neighbor toon ramp for crisp pixel-art cel shading */
export const createToonGradientMap = (): THREE.DataTexture => {
  const steps = new Uint8Array([118, 198, 255])
  const texture = new THREE.DataTexture(steps, 3, 1, THREE.RedFormat)
  texture.minFilter = THREE.NearestFilter
  texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

export const toPixelTexture = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

/**
 * A pixel texture that stays steady when it shrinks or tilts away: still nearest (crisp) up close, but mipmapped
 * and anisotropic from afar, so floor tiles don't sparkle while the camera moves.
 */
export const steadyPixelTexture = <T extends THREE.Texture>(texture: T): T => {
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** Front facade (50×22): eaves shade, sliding glass door and P.C sign */
export const createCenterFrontWallCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(50, 22)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 50, 22, p.wall)
  fillPixel(ctx, 0, 0, 50, 2, p.wallDeep)
  fillPixel(ctx, 0, 2, 50, 2, p.wallShade)
  fillPixel(ctx, 0, 4, 50, 1, p.wallDeep)
  fillPixel(ctx, 0, 0, 1, 22, p.wallShade)
  fillPixel(ctx, 49, 0, 1, 22, p.wallShade)
  fillPixel(ctx, 0, 21, 50, 1, p.wallShade)

  fillPixel(ctx, 9, 4, 16, 17, p.outline)
  fillPixel(ctx, 10, 5, 14, 11, p.window)
  const glint: [number, number][] = [
    [16, 6],
    [15, 7],
    [14, 8],
    [13, 9],
    [12, 10],
    [11, 11]
  ]
  for (const [x, y] of glint) fillPixel(ctx, x, y, 2, 1, p.doorHi)
  fillPixel(ctx, 10, 16, 14, 1, p.doorHi)
  fillPixel(ctx, 10, 17, 14, 3, p.wallHi)
  fillPixel(ctx, 10, 20, 14, 1, p.wallShade)

  fillPixel(ctx, 32, 4, 17, 1, p.outline)
  fillPixel(ctx, 32, 5, 17, 1, p.wallDeep)
  fillPixel(ctx, 32, 6, 17, 1, p.outline)
  fillPixel(ctx, 32, 7, 17, 9, p.wallHi)
  fillPixel(ctx, 32, 7, 1, 1, p.wallShade)
  fillPixel(ctx, 32, 16, 17, 1, p.outline)
  const letters: [number, number, number][] = [
    [34, 8, 4],
    [42, 8, 4],
    [34, 9, 2],
    [37, 9, 1],
    [41, 9, 2],
    [45, 9, 1],
    [34, 10, 4],
    [41, 10, 2],
    [34, 11, 2],
    [41, 11, 2],
    [45, 11, 1],
    [34, 12, 2],
    [39, 12, 1],
    [42, 12, 4]
  ]
  for (const [x, y, w] of letters) fillPixel(ctx, x, y, w, 1, p.canopy)
  const caption: [number, number][] = [
    [35, 2],
    [38, 1],
    [40, 2],
    [43, 1],
    [45, 2]
  ]
  for (const [x, w] of caption) fillPixel(ctx, x, 14, w, 1, p.canopyDk)

  return canvas
}

/** Front emissive mask (50×22): lights up the glass door and P.C sign when the palette glows */
export const createCenterFrontEmissiveCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(50, 22)
  if (!ctx) return canvas
  fillPixel(ctx, 0, 0, 50, 22, '#000000')
  const p = getPokemonCenterPalette(mode)
  if (!p.windowGlow) return canvas

  fillPixel(ctx, 10, 5, 14, 11, p.emissiveWarm)
  fillPixel(ctx, 11, 6, 4, 3, p.emissiveBright)
  fillPixel(ctx, 32, 7, 17, 9, '#4d3a18')
  return canvas
}

/** Side & back walls (32×28): shaded wall + small framed pixel window */
export const createCenterSideWallCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(32, 28)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 32, 28, p.wall)
  fillPixel(ctx, 0, 0, 32, 2, p.wallDeep)
  fillPixel(ctx, 0, 2, 32, 2, p.wallShade)
  fillPixel(ctx, 0, 0, 1, 28, p.outline)
  fillPixel(ctx, 31, 0, 1, 28, p.outline)
  fillPixel(ctx, 0, 27, 32, 1, p.wallShade)

  // Centered side pixel window (x=10..21, y=9..18)
  fillPixel(ctx, 10, 9, 12, 10, p.outline)
  fillPixel(ctx, 11, 10, 10, 8, p.window)
  fillPixel(ctx, 12, 11, 3, 2, p.doorHi)
  fillPixel(ctx, 13, 13, 3, 2, p.doorHi)
  fillPixel(ctx, 11, 17, 10, 1, p.wallShade)

  return canvas
}

/** Side emissive mask (32×28): lights up side window when the palette glows */
export const createCenterSideEmissiveCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(32, 28)
  if (!ctx) return canvas
  fillPixel(ctx, 0, 0, 32, 28, '#000000')
  const p = getPokemonCenterPalette(mode)
  if (!p.windowGlow) return canvas

  fillPixel(ctx, 11, 10, 10, 8, p.emissiveWarm)
  fillPixel(ctx, 12, 11, 4, 3, p.emissiveBright)
  return canvas
}

export const createCenterRoofRibCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(8, 1)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 8, 1, p.roofHi)
  fillPixel(ctx, 2, 0, 1, 1, p.canopy)
  fillPixel(ctx, 3, 0, 3, 1, p.roofDk)
  fillPixel(ctx, 6, 0, 1, 1, p.canopy)
  return canvas
}

/** Leafy pixel foliage tile (16×16) matching PixelTree.vue clusters */
export const createPixelTreeFoliageCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(16, 16)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 16, 16, p.treeMid)
  // Dark shaded bottom & edge clusters
  fillPixel(ctx, 0, 13, 16, 3, p.treeDark)
  fillPixel(ctx, 1, 10, 3, 3, p.treeDark)
  fillPixel(ctx, 12, 11, 3, 3, p.treeDark)
  fillPixel(ctx, 6, 12, 4, 2, p.treeDark)
  // Sunlit leafy pixel clusters
  fillPixel(ctx, 2, 2, 4, 3, p.treeLight)
  fillPixel(ctx, 9, 1, 5, 3, p.treeLight)
  fillPixel(ctx, 5, 5, 4, 3, p.treeLight)
  fillPixel(ctx, 1, 7, 3, 2, p.treeLight)
  fillPixel(ctx, 11, 6, 4, 3, p.treeLight)
  fillPixel(ctx, 6, 9, 3, 2, p.treeLight)
  return canvas
}

/** Bark pixel trunk tile (8×16) */
export const createPixelTreeTrunkCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(8, 16)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 8, 16, p.trunk)
  fillPixel(ctx, 0, 0, 1, 16, p.trunkDark)
  fillPixel(ctx, 7, 0, 1, 16, p.trunkDark)
  fillPixel(ctx, 2, 3, 1, 5, p.trunkDark)
  fillPixel(ctx, 5, 9, 1, 5, p.trunkDark)
  return canvas
}

/** Meadow stepping stone tile (16×8) */
export const createSteppingStoneCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(16, 8)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 16, 8, p.stoneEdge)
  fillPixel(ctx, 1, 1, 14, 6, p.stone)
  fillPixel(ctx, 2, 2, 4, 2, p.wallHi)
  return canvas
}

/** Grass turf tile (32×32) for 3D grass: the Home garden islands and grassy Games rooms */
export const createPixelGrassCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(32, 32)
  if (!ctx) return canvas
  const p = getPokemonCenterPalette(mode)

  fillPixel(ctx, 0, 0, 32, 32, p.grass)
  // Three-blade tufts, like the 2D meadow tile
  const tufts: [number, number][] = [
    [5, 6],
    [22, 21],
    [14, 13],
    [27, 3]
  ]
  for (const [x, y] of tufts) {
    fillPixel(ctx, x, y + 1, 1, 2, p.grassTuft)
    fillPixel(ctx, x + 2, y, 1, 3, p.grassTuft)
    fillPixel(ctx, x + 4, y + 1, 1, 2, p.grassTuft)
  }
  fillPixel(ctx, 7, 6, 1, 1, p.grassHi)
  fillPixel(ctx, 24, 21, 1, 1, p.grassHi)
  fillPixel(ctx, 9, 25, 2, 1, p.grassHi)
  fillPixel(ctx, 19, 4, 1, 1, p.grassHi)
  // A couple of tiny dots: dew under the moon, flowers by day
  fillPixel(ctx, 15, 3, 1, 1, p.grassDotA)
  fillPixel(ctx, 3, 26, 1, 1, p.grassDotB)
  fillPixel(ctx, 29, 14, 1, 1, p.grassDotA)
  return canvas
}

/** A repeating pixel grass texture (drawn synchronously, so 3D grass never flashes flat) */
export const createGrassTileTexture = (mode: ThemeMode): THREE.CanvasTexture => {
  const texture = toPixelTexture(createPixelGrassCanvas(mode))
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

const LUSH_GRASS_PALETTES: Record<ThemeMode, { base: string; tuft: string; hi: string; dotA: string; dotB: string }> = {
  dark: {
    base: '#3b8740',
    tuft: '#2a632f',
    hi: '#5aa852',
    dotA: '#78a898',
    dotB: '#f5c451'
  },
  light: {
    base: '#5aa84f',
    tuft: '#3e823b',
    hi: '#7ec968',
    dotA: '#f2c6d2',
    dotB: '#fff1a8'
  }
}

/** Vibrant meadow turf tile (32×32) for the Home shiny garden island */
export const createLushGrassCanvas = (mode: ThemeMode): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(32, 32)
  if (!ctx) return canvas
  const g = LUSH_GRASS_PALETTES[mode]

  fillPixel(ctx, 0, 0, 32, 32, g.base)
  // Paint soft dappled highlights cleanly over base
  ctx.globalAlpha = 0.24
  fillPixel(ctx, 2, 2, 10, 8, g.hi)
  fillPixel(ctx, 18, 17, 10, 8, g.hi)
  ctx.globalAlpha = 1

  const tufts: [number, number][] = [
    [5, 6],
    [22, 21],
    [14, 13],
    [27, 3]
  ]
  for (const [x, y] of tufts) {
    fillPixel(ctx, x, y + 1, 1, 2, g.tuft)
    fillPixel(ctx, x + 2, y, 1, 3, g.tuft)
    fillPixel(ctx, x + 4, y + 1, 1, 2, g.tuft)
  }
  fillPixel(ctx, 7, 6, 1, 1, g.hi)
  fillPixel(ctx, 24, 21, 1, 1, g.hi)
  fillPixel(ctx, 9, 25, 2, 1, g.hi)
  fillPixel(ctx, 19, 4, 1, 1, g.hi)
  fillPixel(ctx, 15, 3, 1, 1, g.dotA)
  fillPixel(ctx, 3, 26, 1, 1, g.dotB)
  fillPixel(ctx, 29, 14, 1, 1, g.dotA)
  return canvas
}

/** Repeating mipmapped lush grass texture for the Home shiny garden */
export const createLushGrassTileTexture = (mode: ThemeMode): THREE.CanvasTexture => {
  const texture = steadyPixelTexture(toPixelTexture(createLushGrassCanvas(mode)))
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** A small pixel cobble tile (16×16) shared by stone rooms and the Home showcase */
export const createCobbleTileCanvas = (base: THREE.Color): HTMLCanvasElement => {
  const { canvas, ctx } = createPixelCanvas(16, 16)
  if (!ctx) return canvas
  ctx.fillStyle = `#${base.clone().multiplyScalar(0.78).getHexString()}`
  ctx.fillRect(0, 0, 16, 16)
  ctx.fillStyle = `#${base.getHexString()}`
  const stones: [number, number, number, number][] = [
    [1, 1, 6, 5],
    [9, 1, 6, 4],
    [1, 8, 4, 7],
    [7, 7, 8, 4],
    [7, 12, 8, 3]
  ]
  stones.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h))
  return canvas
}

/** A repeating mipmapped cobblestone texture for 3D stone floors */
export const createCobbleTileTexture = (base: THREE.Color): THREE.CanvasTexture => {
  const texture = steadyPixelTexture(toPixelTexture(createCobbleTileCanvas(base)))
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

export const CENTER_RIB_WIDTH = 0.7

export type PokemonCenterTextureSet = {
  frontWall: THREE.CanvasTexture
  frontEmissive: THREE.CanvasTexture
  sideWall: THREE.CanvasTexture
  sideEmissive: THREE.CanvasTexture
  roofRibs: THREE.CanvasTexture
  treeFoliage: THREE.CanvasTexture
  treeTrunk: THREE.CanvasTexture
  steppingStone: THREE.CanvasTexture
  dispose: () => void
}

export type TreeTextureSet = Pick<PokemonCenterTextureSet, 'treeFoliage' | 'treeTrunk' | 'dispose'>

/** Tree-only textures for scenes without a Pokémon Center building (Home shiny garden) */
export const createTreeTextureSet = (mode: ThemeMode): TreeTextureSet => {
  const treeFoliage = toPixelTexture(createPixelTreeFoliageCanvas(mode))
  const treeTrunk = toPixelTexture(createPixelTreeTrunkCanvas(mode))
  return {
    treeFoliage,
    treeTrunk,
    dispose: () => {
      treeFoliage.dispose()
      treeTrunk.dispose()
    }
  }
}

export const createPokemonCenterTextureSet = (mode: ThemeMode): PokemonCenterTextureSet => {
  const frontWall = toPixelTexture(createCenterFrontWallCanvas(mode))
  const frontEmissive = toPixelTexture(createCenterFrontEmissiveCanvas(mode))
  const sideWall = toPixelTexture(createCenterSideWallCanvas(mode))
  const sideEmissive = toPixelTexture(createCenterSideEmissiveCanvas(mode))
  const roofRibs = toPixelTexture(createCenterRoofRibCanvas(mode))
  roofRibs.wrapS = THREE.RepeatWrapping
  roofRibs.repeat.set(1 / CENTER_RIB_WIDTH, 1)
  const treeFoliage = toPixelTexture(createPixelTreeFoliageCanvas(mode))
  const treeTrunk = toPixelTexture(createPixelTreeTrunkCanvas(mode))
  const steppingStone = toPixelTexture(createSteppingStoneCanvas(mode))

  const all = [frontWall, frontEmissive, sideWall, sideEmissive, roofRibs, treeFoliage, treeTrunk, steppingStone]

  return {
    frontWall,
    frontEmissive,
    sideWall,
    sideEmissive,
    roofRibs,
    treeFoliage,
    treeTrunk,
    steppingStone,
    dispose: () => {
      for (const tex of all) {
        tex.dispose()
      }
    }
  }
}
