import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  GAME_CASE_VISUALS,
  GAME_GROUP_LIST,
  SWITCH_LOGO,
  SWITCH_LOGO_MARK,
  getGameCoverUrls
} from '@/constants/referenceData'
import {
  COVER_CANVAS_HEIGHT,
  COVER_CANVAS_WIDTH,
  SPINE_CANVAS_HEIGHT,
  SPINE_CANVAS_WIDTH,
  createBackCoverCanvas,
  createFrontCoverCanvas,
  createSpineCanvas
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

describe('switchCaseTexture', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates front, spine, and back canvases with expected Switch dimensions even when 2D context is null', () => {
    const game = GAME_GROUP_LIST[0]!
    const visual = GAME_CASE_VISUALS[game.group]
    const progress = { caught: 12, total: 232, percent: 5, dexCount: 2 }

    const front = createFrontCoverCanvas(game, visual, progress)
    const spine = createSpineCanvas(visual)
    const back = createBackCoverCanvas(game, visual, progress)

    expect(front.width).toBe(COVER_CANVAS_WIDTH)
    expect(front.height).toBe(COVER_CANVAS_HEIGHT)
    expect(spine.width).toBe(SPINE_CANVAS_WIDTH)
    expect(spine.height).toBe(SPINE_CANVAS_HEIGHT)
    expect(back.width).toBe(COVER_CANVAS_WIDTH)
    expect(back.height).toBe(COVER_CANVAS_HEIGHT)
  })

  it('paints title, spine title, completion badge, and back-cover shiny stats when 2D context is available', () => {
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)

    const game = GAME_GROUP_LIST.find((g) => g.group === 'pla')!
    const visual = GAME_CASE_VISUALS.pla
    const completeProgress = { caught: 242, total: 242, percent: 100, dexCount: 1 }

    createFrontCoverCanvas(game, visual, completeProgress)
    createSpineCanvas(visual)
    createBackCoverCanvas(game, visual, completeProgress)

    const drawnText = (mockCtx.fillText as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0])

    expect(drawnText).toContain('Legends: Arceus')
    expect(drawnText).toContain('★ 100%')
    expect(drawnText).toContain('100%')
    expect(drawnText).toContain(visual.spineTitle)
    expect(drawnText).toContain('★ 242 / 242 Shiny')
    expect(drawnText).toContain('★ 100% Complete')
  })

  it('resolves cover URLs only when every version of a game has a cover', () => {
    const sv = GAME_GROUP_LIST.find((g) => g.group === 'sv')!
    expect(getGameCoverUrls(sv, { scarlet: '/s.jpg', violet: '/v.jpg' })).toEqual(['/s.jpg', '/v.jpg'])
    expect(getGameCoverUrls(sv, { scarlet: '/s.jpg' })).toBeNull()
    expect(getGameCoverUrls(sv, {})).toBeNull()
  })
})

/** Image stand-in that "loads" on the next microtask, failing for any src containing `missing` */
class FakeImage {
  naturalWidth = 400
  naturalHeight = 640
  width = 400
  height = 640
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

describe('switchCaseTexture official art', () => {
  // Fresh module per test so the image caches start empty and cover URLs can be stubbed
  const loadTextureModule = async (coverUrls: string[] | null) => {
    vi.resetModules()
    vi.doMock('@/constants/referenceData', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/constants/referenceData')>()),
      getGameCoverUrls: () => coverUrls
    }))
    return import('@/utils/switchCaseTexture')
  }

  const getFillTexts = (ctx: CanvasRenderingContext2D) =>
    (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0])

  const getDrawnSources = (ctx: CanvasRenderingContext2D) =>
    (ctx.drawImage as ReturnType<typeof vi.fn>).mock.calls.map((call) => (call[0] as FakeImage).src)

  afterEach(() => {
    vi.restoreAllMocks()
    vi.doUnmock('@/constants/referenceData')
    vi.unstubAllGlobals()
  })

  it('paints both covers split diagonally with a progress strip once the art loads', async () => {
    vi.stubGlobal('Image', FakeImage)
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule(['/covers/scarlet.jpg', '/covers/violet.jpg'])

    const game = GAME_GROUP_LIST.find((g) => g.group === 'sv')!
    const progress = { caught: 664, total: 664, percent: 100, dexCount: 3 }

    await new Promise<void>((resolve) => {
      texture.createFrontCoverCanvas(game, GAME_CASE_VISUALS.sv, progress, resolve)
      // Ignore the synchronous drawn-case first paint
      vi.clearAllMocks()
    })

    expect(getDrawnSources(mockCtx)).toEqual(['/covers/scarlet.jpg', '/covers/violet.jpg'])
    expect(mockCtx.clip).toHaveBeenCalledTimes(2)
    expect(getFillTexts(mockCtx)).toEqual(['★ 100%'])
    expect(mockCtx.strokeRect).toHaveBeenCalled()

    // Track bar ends well clear of the right-aligned '★ 100%' label (x = w - 28 = 484)
    const barRightEdges = (mockCtx.quadraticCurveTo as ReturnType<typeof vi.fn>).mock.calls
      .filter((call) => call[1] === texture.COVER_CANVAS_HEIGHT - 54)
      .map((call) => call[0] as number)
    expect(barRightEdges.length).toBeGreaterThan(0)
    expect(Math.max(...barRightEdges)).toBeLessThanOrEqual(380)

    // Subsequent paint with cached official covers draws synchronously without triggering onAsyncRedraw
    vi.clearAllMocks()
    const cachedRedraw = vi.fn()
    texture.createFrontCoverCanvas(game, GAME_CASE_VISUALS.sv, progress, cachedRedraw)
    await Promise.resolve()
    await Promise.resolve()
    expect(getDrawnSources(mockCtx)).toEqual(['/covers/scarlet.jpg', '/covers/violet.jpg'])
    expect(getFillTexts(mockCtx)).toEqual(['★ 100%'])
    expect(cachedRedraw).not.toHaveBeenCalled()
  })

  it('falls back to the drawn case when a cover fails to load', async () => {
    vi.stubGlobal('Image', FakeImage)
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule(['/covers/missing.jpg'])

    const game = GAME_GROUP_LIST.find((g) => g.group === 'pla')!
    const progress = { caught: 10, total: 242, percent: 4, dexCount: 1 }

    await new Promise<void>((resolve) => {
      texture.createFrontCoverCanvas(game, GAME_CASE_VISUALS.pla, progress, resolve)
      vi.clearAllMocks()
    })

    expect(getFillTexts(mockCtx)).toContain('Legends: Arceus')
    expect(getDrawnSources(mockCtx)).toContain(SWITCH_LOGO_MARK)
  })

  it('repaints the spine and back cover with the Switch logo once it loads', async () => {
    vi.stubGlobal('Image', FakeImage)
    const mockCtx = createMock2dContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx)
    const texture = await loadTextureModule(null)

    const game = GAME_GROUP_LIST.find((g) => g.group === 'swsh')!
    const visual = GAME_CASE_VISUALS.swsh
    const progress = { caught: 1, total: 400, percent: 0, dexCount: 3 }

    const spineRedraw = vi.fn()
    const backRedraw = vi.fn()
    texture.createSpineCanvas(visual, spineRedraw)
    texture.createBackCoverCanvas(game, visual, progress, backRedraw)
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
