import { describe, expect, it } from 'vitest'
import {
  clampGardenDistance,
  clampToRoamRing,
  CURB_OUTER_RADIUS,
  FENCE_POST_COUNT,
  FENCE_RADIUS,
  fitGardenDistance,
  GATE_ANGLE,
  getFenceLayout,
  ISLAND_RADIUS,
  pickRoamPoint,
  ROAM_MAX_RADIUS,
  ROAM_MIN_RADIUS,
  ROAMER_MIN_SPACING,
  separateRoamers
} from '@/composables/useShinyGardenScene'

describe('useShinyGardenScene helpers', () => {
  it('keeps roaming points inside the walkable ring, clear of the central mini-circle and outer fence', () => {
    expect(ISLAND_RADIUS).toBe(8)
    expect(CURB_OUTER_RADIUS).toBeCloseTo(8.38)
    expect(ROAM_MIN_RADIUS).toBe(3.5)
    expect(ROAM_MAX_RADIUS).toBeCloseTo(6.45)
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

  it('lays out a circular perimeter fence with symmetric front gate pillars and aligned bays', () => {
    expect(FENCE_RADIUS).toBeGreaterThan(ROAM_MAX_RADIUS)
    expect(FENCE_RADIUS).toBeLessThan(ISLAND_RADIUS)
    expect(GATE_ANGLE).toBeCloseTo(Math.PI / 2)

    const layout = getFenceLayout()
    expect(layout.posts).toHaveLength(FENCE_POST_COUNT)
    expect(layout.segments).toHaveLength(FENCE_POST_COUNT - 1)

    for (const post of layout.posts) {
      expect(Math.hypot(post.x, post.z)).toBeCloseTo(FENCE_RADIUS)
    }

    const pillars = layout.posts.filter((p) => p.isGatePillar)
    expect(pillars).toHaveLength(2)
    expect(layout.gate.leftPillar.x).toBeLessThan(0)
    expect(layout.gate.rightPillar.x).toBeGreaterThan(0)
    expect(layout.gate.leftPillar.x).toBeCloseTo(-layout.gate.rightPillar.x)
    expect(layout.gate.leftPillar.z).toBeCloseTo(layout.gate.rightPillar.z)
    expect(layout.gate.leftPillar.z).toBeGreaterThan(0)

    for (const seg of layout.segments) {
      // No bay should span across x = 0 in front (z > 0) where the gate opens
      const crossesFrontGate = seg.start.z > 0 && seg.end.z > 0 && seg.start.x * seg.end.x < 0
      expect(crossesFrontGate).toBe(false)

      const dx = seg.end.x - seg.start.x
      const dz = seg.end.z - seg.start.z
      expect(Math.cos(seg.rotationY)).toBeCloseTo(dx / seg.length)
      expect(-Math.sin(seg.rotationY)).toBeCloseTo(dz / seg.length)
    }
  })

  it('limits pinch zoom and fits narrow viewports without horizontal clipping', () => {
    expect(clampGardenDistance(5)).toBe(15)
    expect(clampGardenDistance(45)).toBe(32)
    expect(clampGardenDistance(22)).toBe(22)

    const wide = fitGardenDistance(1.366)
    const mobile = fitGardenDistance(1.005)
    const narrow = fitGardenDistance(0.87)
    expect(wide).toBeCloseTo(23.8)
    expect(mobile).toBeGreaterThan(wide)
    expect(narrow).toBeGreaterThan(mobile)
    expect(narrow).toBeLessThanOrEqual(32)
  })

  it('clamps positions to the walkable ring and separates overlapping roamers without clipping', () => {
    const insideCenter = { x: 0, z: 0 }
    clampToRoamRing(insideCenter)
    expect(Math.hypot(insideCenter.x, insideCenter.z)).toBeCloseTo(ROAM_MIN_RADIUS)

    const insideCourtyard = { x: 1.2, z: 1.6 }
    clampToRoamRing(insideCourtyard)
    expect(Math.hypot(insideCourtyard.x, insideCourtyard.z)).toBeCloseTo(ROAM_MIN_RADIUS)

    const outsideFence = { x: 6, z: 6 }
    clampToRoamRing(outsideFence)
    expect(Math.hypot(outsideFence.x, outsideFence.z)).toBeCloseTo(ROAM_MAX_RADIUS)

    const cluster = Array.from({ length: 6 }, () => ({ x: 4.5, z: 0 }))
    separateRoamers(cluster, ROAMER_MIN_SPACING, 16)

    for (let i = 0; i < cluster.length; i++) {
      const a = cluster[i]!
      const r = Math.hypot(a.x, a.z)
      expect(r).toBeGreaterThanOrEqual(ROAM_MIN_RADIUS - 1e-6)
      expect(r).toBeLessThanOrEqual(ROAM_MAX_RADIUS + 1e-6)
      for (let j = i + 1; j < cluster.length; j++) {
        const b = cluster[j]!
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThanOrEqual(ROAMER_MIN_SPACING - 1e-3)
      }
    }
  })
})
