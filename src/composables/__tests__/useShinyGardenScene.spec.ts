import { describe, expect, it } from 'vitest'
import {
  badgeArc,
  clampGardenDistance,
  ISLAND_RADIUS,
  pickRoamPoint,
  ROAM_MAX_RADIUS,
  ROAM_MIN_RADIUS
} from '@/composables/useShinyGardenScene'

describe('useShinyGardenScene helpers', () => {
  it('keeps roaming points inside the meadow ring, clear of the central courtyard and curb', () => {
    expect(ISLAND_RADIUS).toBe(7.4)
    expect(ROAM_MIN_RADIUS).toBe(2.85)
    expect(ROAM_MAX_RADIUS).toBe(6.65)
    for (const [u, v] of [
      [0, 0],
      [0.25, 0.5],
      [0.5, 0.999],
      [0.9, 0.1]
    ] as const) {
      const { x, z } = pickRoamPoint(u, v)
      const radius = Math.hypot(x, z)
      expect(radius).toBeGreaterThanOrEqual(ROAM_MIN_RADIUS - 1e-9)
      expect(radius).toBeLessThanOrEqual(ROAM_MAX_RADIUS + 1e-9)
    }
  })

  it('fills the courtyard rim with progress, clamped to one full turn', () => {
    expect(badgeArc(0)).toBe(0)
    expect(badgeArc(0.5)).toBeCloseTo(Math.PI)
    expect(badgeArc(3)).toBeCloseTo(Math.PI * 2)
    expect(badgeArc(-1)).toBe(0)
  })

  it('limits pinch zoom', () => {
    expect(clampGardenDistance(5)).toBe(15)
    expect(clampGardenDistance(45)).toBe(30)
    expect(clampGardenDistance(22)).toBe(22)
  })
})
