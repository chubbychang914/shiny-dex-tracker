import { describe, it, expect, vi, afterEach } from 'vitest'
import * as THREE from 'three'
import {
  createCenterCanopyFrontCanvas,
  createCenterDomeFrontCanvas,
  createCenterFrontEmissiveCanvas,
  createCenterFrontWallCanvas,
  createPixelTreeFoliageCanvas,
  createPokemonCenterTextureSet,
  createToonGradientMap,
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

  it('returns distinct light and dark palettes matching meadow tokens', () => {
    const light = getPokemonCenterPalette(false)
    const dark = getPokemonCenterPalette(true)

    expect(light.window).not.toBe(dark.window)
    expect(light.emissiveWarm).toBe('#000000')
    expect(dark.emissiveWarm).not.toBe('#000000')
    expect(light.canopy).not.toBe(dark.canopy)
  })

  it('creates pixel canvases with expected dimensions even when 2D context is null', () => {
    expect(createCenterFrontWallCanvas(false)).toMatchObject({ width: 64, height: 28 })
    expect(createCenterFrontEmissiveCanvas(true)).toMatchObject({ width: 64, height: 28 })
    expect(createCenterCanopyFrontCanvas(false)).toMatchObject({ width: 64, height: 12 })
    expect(createCenterDomeFrontCanvas(false)).toMatchObject({ width: 64, height: 20 })
    expect(createPixelTreeFoliageCanvas(false)).toMatchObject({ width: 16, height: 16 })
  })

  it('paints pixel rects via 2D context without smoothing', () => {
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)

    createCenterFrontWallCanvas(false)
    expect(mockCtx.imageSmoothingEnabled).toBe(false)
    expect((mockCtx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(15)
  })

  it('configures NearestFilter and sRGB colorSpace on texture set and disposes cleanly', () => {
    const textures = createPokemonCenterTextureSet(true)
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
})
