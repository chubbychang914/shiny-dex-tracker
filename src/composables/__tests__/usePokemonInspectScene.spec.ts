import { describe, expect, it } from 'vitest'
import {
  clampOrbit,
  computeFamilyLayout,
  computeMatchDistance,
  easeOutBack,
  INSPECT_REST_DIST
} from '@/composables/usePokemonInspectScene'

describe('usePokemonInspectScene helpers', () => {
  it('puts the inspected Pokémon at the origin and its family on an arc bending away', () => {
    const layout = computeFamilyLayout(3, 1)
    expect(layout[1]).toEqual({ x: 0, z: 0 })
    expect(layout[0]!.x).toBeLessThan(0)
    expect(layout[2]!.x).toBeGreaterThan(0)
    expect(layout[0]!.z).toBeLessThan(0)
    expect(layout[0]!.z).toBeCloseTo(layout[2]!.z)

    const base = computeFamilyLayout(3, 0)
    expect(base[0]).toEqual({ x: 0, z: 0 })
    // The arc is centred on the family, so the middle stage stands nearest the camera
    expect(base[1]!.z).toBeGreaterThan(base[0]!.z)
    expect(base[2]!.z).toBeCloseTo(base[0]!.z)
  })

  it('starts farther away for a smaller tile so the sprite matches its on-screen size', () => {
    const small = computeMatchDistance(844, 60)
    const large = computeMatchDistance(844, 120)
    expect(small).toBeGreaterThan(large)
    expect(small).toBeCloseTo(large * 2, 0)
    expect(computeMatchDistance(844, 2000)).toBeGreaterThan(INSPECT_REST_DIST)
  })

  it('keeps the orbit within limits', () => {
    expect(clampOrbit(5, -1)).toEqual({ yaw: 0.95, pitch: 0.1 })
    expect(clampOrbit(0.2, 0.5)).toEqual({ yaw: 0.2, pitch: 0.5 })
  })

  it('rises with a small overshoot and settles at 1', () => {
    expect(easeOutBack(0)).toBeCloseTo(0)
    expect(Math.max(...[0.6, 0.7, 0.8].map(easeOutBack))).toBeGreaterThan(1)
    expect(easeOutBack(1)).toBe(1)
  })
})
