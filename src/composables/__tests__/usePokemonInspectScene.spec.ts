import { describe, expect, it } from 'vitest'
import { clampOrbit, computeFamilyLayout, spriteRestY } from '@/composables/usePokemonInspectScene'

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

  it('keeps the orbit within limits', () => {
    expect(clampOrbit(5, -1)).toEqual({ yaw: 0.95, pitch: 0.02 })
    expect(clampOrbit(0.2, 0.5)).toEqual({ yaw: 0.2, pitch: 0.5 })
  })

  it('lowers sprites with empty space under their feet so every style stands on the pedestal', () => {
    const flush = spriteRestY(0)
    const padded = spriteRestY(0.2)
    expect(padded).toBeLessThan(flush)
    expect(flush - padded).toBeCloseTo(0.2 * 1.7)
  })
})
