import { describe, it, expect } from 'vitest'
import {
  clampOrbitAngles,
  computeDioramaCameraPose,
  DIORAMA_MAX_PITCH,
  DIORAMA_MAX_YAW,
  DIORAMA_MIN_PITCH,
  DIORAMA_MIN_YAW,
  DIORAMA_REST_DIST,
  DIORAMA_REST_PITCH,
  DIORAMA_REST_YAW,
  easeOutCubic
} from '@/composables/usePokemonCenterDiorama'

describe('usePokemonCenterDiorama math helpers', () => {
  it('computes easeOutCubic smoothly from 0 to 1', () => {
    expect(easeOutCubic(-1)).toBe(0)
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 4)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(2)).toBe(1)
  })

  it('clamps orbit yaw and pitch safely above the meadow floor', () => {
    expect(clampOrbitAngles(5, 5)).toEqual({ yaw: DIORAMA_MAX_YAW, pitch: DIORAMA_MAX_PITCH })
    expect(clampOrbitAngles(-5, -2)).toEqual({ yaw: DIORAMA_MIN_YAW, pitch: DIORAMA_MIN_PITCH })
    expect(clampOrbitAngles(0.2, 0.35)).toEqual({ yaw: 0.2, pitch: 0.35 })
  })

  it('computes 3D camera coordinates looking toward the Pokémon centerpiece', () => {
    const eyePose = computeDioramaCameraPose(DIORAMA_REST_YAW, DIORAMA_REST_PITCH, DIORAMA_REST_DIST)
    expect(eyePose.y).toBeGreaterThan(2)
    expect(eyePose.z).toBeGreaterThan(5)

    const topDownPose = computeDioramaCameraPose(0, 1.24, 9.2)
    expect(topDownPose.y).toBeGreaterThan(eyePose.y)
  })
})
