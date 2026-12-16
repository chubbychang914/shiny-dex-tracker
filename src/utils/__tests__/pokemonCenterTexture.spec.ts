import { describe, it, expect, vi, afterEach } from 'vitest'
import * as THREE from 'three'
import {
  createCenterCanopyFrontCanvas,
  createCenterDomeFrontCanvas,
  createCenterFrontEmissiveCanvas,
  createCenterFrontWallCanvas,
  createCobbleTileCanvas,
  createCobbleTileTexture,
  createGrassTileTexture,
  createLushGrassCanvas,
  createLushGrassTileTexture,
  createPixelGrassCanvas,
  createPixelTreeFoliageCanvas,
  createPokemonCenterTextureSet,
  createToonGradientMap,
  createTreeTextureSet,
  getPokemonCenterPalette
} from '@/utils/pokemonCenterTexture'

const createMock2dContext = () => {
  return {
    fillRect: vi.fn(),
    fillStyle: '',
    imageSmoothingEnabled: true
  } as unknown as CanvasRenderingContext2D
}

describe('pokemonCenterTexture', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns a glowing night palette for dark mode', () => {
    const dark = getPokemonCenterPalette('dark')

    expect(dark.windowGlow).toBe(true)
    expect(dark.emissiveWarm).not.toBe('#000000')
    expect(dark.emissiveBright).not.toBe('#000000')
  })

  it('creates pixel canvases with expected dimensions even when 2D context is null', () => {
    expect(createCenterFrontWallCanvas('dark')).toMatchObject({ width: 64, height: 28 })
    expect(createCenterFrontEmissiveCanvas('dark')).toMatchObject({ width: 64, height: 28 })
    expect(createCenterCanopyFrontCanvas('dark')).toMatchObject({ width: 64, height: 12 })
    expect(createCenterDomeFrontCanvas('dark')).toMatchObject({ width: 64, height: 20 })
    expect(createPixelTreeFoliageCanvas('dark')).toMatchObject({ width: 16, height: 16 })
  })

  it('paints pixel rects via 2D context without smoothing', () => {
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)

    createCenterFrontWallCanvas('dark')
    expect(mockCtx.imageSmoothingEnabled).toBe(false)
    expect((mockCtx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(15)
  })

  it('configures NearestFilter and sRGB colorSpace on texture set and disposes cleanly', () => {
    const textures = createPokemonCenterTextureSet('dark')
    const sample = [textures.frontWall, textures.canopyFront, textures.domeFront, textures.treeFoliage]

    for (const tex of sample) {
      expect(tex.magFilter).toBe(THREE.NearestFilter)
      expect(tex.minFilter).toBe(THREE.NearestFilter)
      expect(tex.generateMipmaps).toBe(false)
      expect(tex.colorSpace).toBe(THREE.SRGBColorSpace)
    }

    const gradientMap = createToonGradientMap()
    expect(gradientMap.magFilter).toBe(THREE.NearestFilter)
    expect(gradientMap.minFilter).toBe(THREE.NearestFilter)
    expect(gradientMap.generateMipmaps).toBe(false)
    expect(gradientMap.colorSpace).toBe(THREE.NoColorSpace)

    expect(() => {
      textures.dispose()
      gradientMap.dispose()
    }).not.toThrow()
  })

  it('builds a lightweight tree-only texture set for dark and light modes and disposes cleanly', () => {
    for (const mode of ['dark', 'light'] as const) {
      const trees = createTreeTextureSet(mode)
      expect(trees.treeFoliage.magFilter).toBe(THREE.NearestFilter)
      expect(trees.treeTrunk.magFilter).toBe(THREE.NearestFilter)
      expect(trees.treeFoliage.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(trees.treeTrunk.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(() => trees.dispose()).not.toThrow()
    }
  })

  it('creates repeating 32×32 pixel grass textures for dark and light modes', () => {
    for (const mode of ['dark', 'light'] as const) {
      expect(createPixelGrassCanvas(mode)).toMatchObject({ width: 32, height: 32 })
      const grass = createGrassTileTexture(mode)
      expect(grass.magFilter).toBe(THREE.NearestFilter)
      expect(grass.minFilter).toBe(THREE.NearestFilter)
      expect(grass.wrapS).toBe(THREE.RepeatWrapping)
      expect(grass.wrapT).toBe(THREE.RepeatWrapping)
      expect(grass.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(() => grass.dispose()).not.toThrow()
    }
  })

  it('creates repeating mipmapped 16×16 cobblestone textures for stone floors', () => {
    const base = new THREE.Color('#7eaca2')
    expect(createCobbleTileCanvas(base)).toMatchObject({ width: 16, height: 16 })

    const cobble = createCobbleTileTexture(base)
    expect(cobble.magFilter).toBe(THREE.NearestFilter)
    expect(cobble.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(cobble.generateMipmaps).toBe(true)
    expect(cobble.anisotropy).toBe(4)
    expect(cobble.wrapS).toBe(THREE.RepeatWrapping)
    expect(cobble.wrapT).toBe(THREE.RepeatWrapping)
    expect(cobble.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(() => cobble.dispose()).not.toThrow()
  })

  it('creates repeating mipmapped 32×32 lush grass textures for dark and light modes', () => {
    for (const mode of ['dark', 'light'] as const) {
      expect(createLushGrassCanvas(mode)).toMatchObject({ width: 32, height: 32 })

      const tex = createLushGrassTileTexture(mode)
      expect(tex.magFilter).toBe(THREE.NearestFilter)
      expect(tex.minFilter).toBe(THREE.LinearMipmapLinearFilter)
      expect(tex.generateMipmaps).toBe(true)
      expect(tex.anisotropy).toBe(4)
      expect(tex.wrapS).toBe(THREE.RepeatWrapping)
      expect(tex.wrapT).toBe(THREE.RepeatWrapping)
      expect(tex.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(() => tex.dispose()).not.toThrow()
    }
  })
})
