import { describe, it, expect } from 'vitest'
import {
  computeMorphFrame,
  easeInOutCubic,
  getCameraDistance,
  getCasePose,
  normalizeAngleToPi,
  type CaseScreenRect
} from '@/composables/useSwitchCaseCarousel'

describe('useSwitchCaseCarousel layout', () => {
  it('keeps the active case and its direct neighbours on stage and shrinks the rest away', () => {
    expect(getCasePose(0).scale).toBeGreaterThan(1)
    expect(getCasePose(1).scale).toBeGreaterThan(0.5)
    expect(getCasePose(-1).x).toBeLessThan(0)
    expect(getCasePose(2).scale).toBe(0)
    expect(getCasePose(-3).scale).toBe(0)
  })

  it('turns every visible case so its spine (the -x face) faces the camera', () => {
    for (const diff of [-1, 0, 1]) {
      expect(getCasePose(diff).rotY).toBeGreaterThan(0)
    }
  })

  it('moves the camera back on narrow canvases so the peeking neighbours still fit', () => {
    const square = getCameraDistance(1)
    expect(getCameraDistance(1.8)).toBe(square)
    expect(getCameraDistance(0.5)).toBeGreaterThan(square)
  })

  it('clamps and eases flip progress symmetrically with easeInOutCubic', () => {
    expect(easeInOutCubic(-0.5)).toBe(0)
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(1.5)).toBe(1)
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25)
    expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75)
  })

  it('wraps arbitrary angles into (-PI, PI] via normalizeAngleToPi', () => {
    expect(normalizeAngleToPi(0)).toBe(0)
    expect(normalizeAngleToPi(Math.PI)).toBeCloseTo(Math.PI)
    expect(normalizeAngleToPi(-Math.PI)).toBeCloseTo(Math.PI)
    expect(normalizeAngleToPi(Math.PI * 2 - 0.2)).toBeCloseTo(-0.2)
    expect(normalizeAngleToPi(-Math.PI * 2 + 0.35)).toBeCloseTo(0.35)
  })

  it('computes continuous 90-degree handoff and expansion frames with computeMorphFrame', () => {
    const rect: CaseScreenRect = {
      left: 90,
      top: 192,
      width: 210,
      height: 340,
      stageWidth: 390,
      stageHeight: 724
    }

    const beforeMid = computeMorphFrame(0.3, rect)
    expect(beforeMid.visible).toBe(false)
    expect(beforeMid.rotateYDeg).toBe(-90)
    expect(beforeMid.contentOpacity).toBe(0)
    expect(beforeMid.rimOpacity).toBe(0)

    const atHandoff = computeMorphFrame(0.5, rect)
    expect(atHandoff.visible).toBe(true)
    expect(atHandoff.left).toBe(90)
    expect(atHandoff.top).toBe(192)
    expect(atHandoff.right).toBe(90)
    expect(atHandoff.bottom).toBe(192)
    expect(atHandoff.radius).toBe(16)
    expect(atHandoff.rotateYDeg).toBe(-90)
    expect(atHandoff.rimOpacity).toBe(1)
    expect(atHandoff.contentOpacity).toBe(0)

    const midExpand = computeMorphFrame(0.75, rect)
    expect(midExpand.visible).toBe(true)
    expect(midExpand.left).toBe(45)
    expect(midExpand.top).toBe(96)
    expect(midExpand.radius).toBe(8)
    expect(midExpand.rotateYDeg).toBe(-45)
    expect(midExpand.contentOpacity).toBeGreaterThan(0)
    expect(midExpand.contentOpacity).toBeLessThan(1)
    expect(midExpand.rimOpacity).toBeGreaterThan(0)
    expect(midExpand.rimOpacity).toBeLessThan(1)

    const settled = computeMorphFrame(1, rect)
    expect(settled.visible).toBe(true)
    expect(settled.top).toBe(0)
    expect(settled.right).toBe(0)
    expect(settled.bottom).toBe(0)
    expect(settled.left).toBe(0)
    expect(settled.radius).toBe(0)
    expect(settled.rotateYDeg).toBeCloseTo(0)
    expect(settled.contentOpacity).toBe(1)
    expect(settled.rimOpacity).toBe(0)
  })
})
