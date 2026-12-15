import { describe, it, expect, vi, afterEach } from 'vitest'
import { GAME_CASE_VISUALS, GAME_GROUP_LIST, SWITCH_LOGO, SWITCH_LOGO_MARK } from '@/constants/referenceData'
import type { DexGroup } from '@/types'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import {
  COVER_CANVAS_HEIGHT,
  COVER_CANVAS_WIDTH,
  SPINE_CANVAS_HEIGHT,
  SPINE_CANVAS_WIDTH,
  createBackCoverCanvas,
  createFrontCoverCanvas,
  createSpineCanvas,
  type CaseCoverItem,
  type CaseDexProgress,
  type CaseProgressSnapshot
} from '@/utils/switchCaseTexture'

const createMock2dContext = () => {
  const gradientStub = { addColorStop: vi.fn() }
  return {
    createLinearGradient: vi.fn(() => gradientStub),
    createRadialGradient: vi.fn(() => gradientStub),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    imageSmoothingEnabled: true,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0
  } as unknown as CanvasRenderingContext2D
}

const makeItem = (
  group: Exclude<DexGroup, 'national'>,
  progress: CaseProgressSnapshot,
  dexes: CaseDexProgress[] = []
): CaseCoverItem => ({
  game: GAME_GROUP_LIST.find((g) => g.group === group)!,
  visual: GAME_CASE_VISUALS[group],
  progress,
  dexes
})

describe('switchCaseTexture', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates front, spine, and back canvases with expected Switch dimensions even when 2D context is null', () => {
    const item = makeItem(GAME_GROUP_LIST[0]!.group, { caught: 12, total: 232, percent: 5, dexCount: 2 })

    const front = createFrontCoverCanvas(item, 'home')
    const spine = createSpineCanvas(item.visual)
    const back = createBackCoverCanvas(item.game, item.visual, item.progress)

    expect(front.width).toBe(COVER_CANVAS_WIDTH)
    expect(front.height).toBe(COVER_CANVAS_HEIGHT)
    expect(spine.width).toBe(SPINE_CANVAS_WIDTH)
    expect(spine.height).toBe(SPINE_CANVAS_HEIGHT)
    expect(back.width).toBe(COVER_CANVAS_WIDTH)
    expect(back.height).toBe(COVER_CANVAS_HEIGHT)
  })

  it('paints the region, spine title, dex chips, completion and back-cover shiny stats', () => {
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)

    const item = makeItem('pla', { caught: 242, total: 242, percent: 100, dexCount: 1 }, [
      { tag: 'Base', name: 'Hisui', percent: 100 }
    ])

    createFrontCoverCanvas(item, 'home')
    createSpineCanvas(item.visual)
    createBackCoverCanvas(item.game, item.visual, item.progress)

    const drawnText = (mockCtx.fillText as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0])

    expect(drawnText).toContain('Hisui')
    expect(drawnText).toContain('Base')
    expect(drawnText).toContain('★ 242 / 242 shiny')
    expect(drawnText).toContain('★ 100%')
    expect(drawnText).toContain(item.visual.spineTitle)
    expect(drawnText).toContain('★ 242 / 242 Shiny')
    expect(drawnText).toContain('★ 100% Complete')
  })
})

/** Image stand-in that "loads" on the next microtask, failing for any src containing `missing` */
class FakeImage {
  naturalWidth = 96
  naturalHeight = 96
  width = 96
  height = 96
  crossOrigin = ''
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  private currentSrc = ''

  get src() {
    return this.currentSrc
  }

  set src(value: string) {
    this.currentSrc = value
    queueMicrotask(() => (value.includes('missing') ? this.onerror?.() : this.onload?.()))
  }
}

/** Three-frame GIF decoder, 100 ms per frame */
class FakeImageDecoder {
  static isTypeSupported = async () => true
  tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: 3 } }
  async decode({ frameIndex }: { frameIndex: number }) {
    return { image: { duration: 100_000, frameIndex, close: () => {} } }
  }
  close() {}
}

describe('switchCaseTexture legendaries', () => {
  // Fresh module per test so the image and sprite caches start empty
  const loadTextureModule = async () => {
    vi.resetModules()
    return import('@/utils/switchCaseTexture')
  }

  const getFillTexts = (ctx: CanvasRenderingContext2D) =>
    (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0])

  const getDrawnSources = (ctx: CanvasRenderingContext2D) =>
    (ctx.drawImage as ReturnType<typeof vi.fn>).mock.calls.map((call) => (call[0] as FakeImage).src)

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('faces two legendaries off in the user sprite style and switches with it', async () => {
    vi.stubGlobal('Image', FakeImage)
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule()
    const item = makeItem('sv', { caught: 10, total: 700, percent: 1, dexCount: 3 })

    // Record whether smoothing was on for each image drawn
    const smoothingBySrc = new Map<string, boolean>()
    ;(mockCtx.drawImage as ReturnType<typeof vi.fn>).mockImplementation((img: FakeImage) => {
      smoothingBySrc.set(img.src, mockCtx.imageSmoothingEnabled)
    })

    let canvas: HTMLCanvasElement | null = null
    await new Promise<void>((resolve) => {
      canvas = texture.createFrontCoverCanvas(item, 'default', resolve)
      vi.clearAllMocks()
    })

    const drawn = getDrawnSources(mockCtx)
    expect(drawn).toContain(getPokemonSpriteUrl(1007, 'default'))
    expect(drawn).toContain(getPokemonSpriteUrl(1008, 'default'))
    expect(drawn).toContain(SWITCH_LOGO_MARK)
    // The second legendary is mirrored to face the first; pixel sprites draw without smoothing
    expect(mockCtx.scale).toHaveBeenCalledWith(-1, 1)
    expect(smoothingBySrc.get(getPokemonSpriteUrl(1007, 'default'))).toBe(false)

    vi.clearAllMocks()
    await new Promise<void>((resolve) => texture.drawFrontCover(canvas!, item, 'home', resolve))
    expect(getDrawnSources(mockCtx)).toEqual(
      expect.arrayContaining([getPokemonSpriteUrl(1007, 'home'), getPokemonSpriteUrl(1008, 'home')])
    )

    // Cached sprites repaint synchronously, without an async redraw
    vi.clearAllMocks()
    const cachedRedraw = vi.fn()
    texture.drawFrontCover(canvas!, item, 'default', cachedRedraw)
    await Promise.resolve()
    expect(getDrawnSources(mockCtx)).toContain(getPokemonSpriteUrl(1007, 'default'))
    expect(cachedRedraw).not.toHaveBeenCalled()
  })

  it('steps animated sprites frame by frame', async () => {
    vi.stubGlobal('Image', FakeImage)
    vi.stubGlobal('ImageDecoder', FakeImageDecoder)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: new Headers({ 'content-type': 'image/gif' }),
        arrayBuffer: async () => new ArrayBuffer(8)
      }))
    )
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (image: { frameIndex: number }) => ({ width: 80, height: 60, frameIndex: image.frameIndex }))
    )
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule()
    const item = makeItem('pla', { caught: 1, total: 242, percent: 0, dexCount: 1 })

    let canvas: HTMLCanvasElement | null = null
    await new Promise<void>((resolve) => {
      canvas = texture.createFrontCoverCanvas(item, 'showdown', resolve)
    })

    expect(texture.advanceFrontCoverAnimation(canvas!, 50)).toBe(false)
    vi.clearAllMocks()
    expect(texture.advanceFrontCoverAnimation(canvas!, 150)).toBe(true)
    const frame = (mockCtx.drawImage as ReturnType<typeof vi.fn>).mock.calls.find(
      (call) => (call[0] as { frameIndex?: number }).frameIndex !== undefined
    )
    expect((frame?.[0] as { frameIndex: number }).frameIndex).toBe(1)
    expect(texture.advanceFrontCoverAnimation(canvas!, 160)).toBe(false)
    // Loops back to frame one after 300 ms
    expect(texture.advanceFrontCoverAnimation(canvas!, 320)).toBe(true)
  })

  it('repaints the spine and back cover with the Switch logo once it loads', async () => {
    vi.stubGlobal('Image', FakeImage)
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule()

    const item = makeItem('swsh', { caught: 1, total: 400, percent: 0, dexCount: 3 })

    const spineRedraw = vi.fn()
    const backRedraw = vi.fn()
    texture.createSpineCanvas(item.visual, spineRedraw)
    texture.createBackCoverCanvas(item.game, item.visual, item.progress, backRedraw)
    expect(getFillTexts(mockCtx)).toEqual(expect.arrayContaining(['SW', 'NINTENDO SWITCH']))

    await vi.waitFor(() => {
      expect(spineRedraw).toHaveBeenCalledTimes(1)
      expect(backRedraw).toHaveBeenCalledTimes(1)
    })
    const drawn = getDrawnSources(mockCtx)
    expect(drawn).toContain(SWITCH_LOGO_MARK)
    expect(drawn).toContain(SWITCH_LOGO)
  })
})
