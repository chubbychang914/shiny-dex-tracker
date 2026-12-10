import { describe, it, expect } from 'vitest'
import { getCameraDistance, getCasePose } from '@/composables/useSwitchCaseCarousel'

describe('useSwitchCaseCarousel layout', () => {
  it('keeps the active case and its direct neighbours on stage and shrinks the rest away', () => {
    expect(getCasePose(0).scale).toBeGreaterThan(1)
    expect(getCasePose(1).scale).toBeGreaterThan(0.5)
    expect(getCasePose(-1).x).toBeLessThan(0)
    expect(getCasePose(2).scale).toBe(0)
    expect(getCasePose(-3).scale).toBe(0)
  })

  it('moves the camera back on narrow canvases so the peeking neighbours still fit', () => {
    const square = getCameraDistance(1)
    expect(getCameraDistance(1.8)).toBe(square)
    expect(getCameraDistance(0.5)).toBeGreaterThan(square)
  })
})
