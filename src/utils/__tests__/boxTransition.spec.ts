import { describe, it, expect } from 'vitest'
import {
  BOX_PULL_BOUNDARY_MAX_PX,
  BOX_PULL_MAX_PX,
  computeRubberBandOffset,
  getBoxGridShape
} from '@/utils/boxTransition'

describe('boxTransition utilities', () => {
  it('computes damped rubber-band offset clamped below target/boundary caps', () => {
    expect(computeRubberBandOffset(0, true)).toBe(0)
    expect(computeRubberBandOffset(0, false)).toBe(0)

    const smallTarget = computeRubberBandOffset(30, true)
    const largeTarget = computeRubberBandOffset(400, true)
    expect(smallTarget).toBeGreaterThan(0)
    expect(smallTarget).toBeLessThan(largeTarget)
    expect(largeTarget).toBeLessThanOrEqual(BOX_PULL_MAX_PX)

    const largeBoundary = computeRubberBandOffset(400, false)
    expect(largeBoundary).toBeGreaterThan(0)
    expect(largeBoundary).toBeLessThanOrEqual(BOX_PULL_BOUNDARY_MAX_PX)

    expect(computeRubberBandOffset(-45, true)).toBeCloseTo(-computeRubberBandOffset(45, true), 6)
  })

  it('computes [rows, cols] grid dimensions for default 4x4 and mini 6x5 layouts', () => {
    expect(getBoxGridShape(16, 'default')).toEqual([4, 4])
    expect(getBoxGridShape(5, 'default')).toEqual([2, 4])
    expect(getBoxGridShape(30, 'mini')).toEqual([5, 6])
    expect(getBoxGridShape(7, 'mini')).toEqual([2, 6])
    expect(getBoxGridShape(0, 'mini')).toEqual([1, 6])
  })
})
