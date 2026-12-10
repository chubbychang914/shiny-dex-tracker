import { describe, it, expect, vi, afterEach } from 'vitest'
import { GAME_CASE_VISUALS, GAME_GROUP_LIST } from '@/constants/referenceData'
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
})
