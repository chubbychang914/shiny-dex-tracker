import { describe, expect, it } from 'vitest'
import {
  headerBandTarget,
  isRoomVisible,
  isSpringAtRest,
  nearestSlot,
  neighborRoomSlot,
  pickRoomPoint,
  ROOM_SIZE,
  ROOM_WALK,
  roomCentre,
  roomSpacing,
  roomSpan,
  rowAxis,
  snapSlot,
  springStep,
  STATS_HEADER_RATIO,
  wrapIndex,
  type SpringState
} from '@/utils/gameRoomRow'

describe('gameRoomRow', () => {
  it('stands rooms along the camera right axis without overlapping', () => {
    const axis = rowAxis()
    expect(Math.hypot(axis.x, axis.z)).toBeCloseTo(1)
    expect(roomSpacing()).toBeGreaterThan(roomSpan())
    const second = roomCentre(1)
    expect(Math.hypot(second.x, second.z)).toBeCloseTo(roomSpacing())
    const first = roomCentre(0)
    expect(Math.hypot(first.x, first.z)).toBe(0)
  })

  it('measures a room along the row from both of its sides', () => {
    expect(roomSpan(0)).toBeCloseTo(ROOM_SIZE)
    expect(roomSpan(Math.PI / 4)).toBeCloseTo(ROOM_SIZE * Math.SQRT2)
  })

  it('loops: every slot shows a game, and the nearest slot for a game is the short way round', () => {
    expect(wrapIndex(-1, 6)).toBe(5)
    expect(wrapIndex(7, 6)).toBe(1)
    expect(wrapIndex(0, 0)).toBe(0)
    // From the last game, the first is one step on, not five back
    expect(nearestSlot(0, 5, 6)).toBe(6)
    expect(nearestSlot(5, 0, 6)).toBe(-1)
    expect(nearestSlot(2, 0, 6)).toBe(2)
    expect(nearestSlot(3, 13, 6)).toBe(15)
    expect(wrapIndex(nearestSlot(4, -20, 6), 6)).toBe(4)
  })

  it('snaps to the nearest slot and a flick moves one room, either way round the loop', () => {
    expect(snapSlot(2.3, 0, 2)).toBe(2)
    expect(snapSlot(2.6, 0, 2)).toBe(3)
    // A quick flick from barely moved still reaches the next room, but not two
    expect(snapSlot(2.15, 6, 2)).toBe(3)
    expect(snapSlot(2.15, 40, 2)).toBe(3)
    expect(snapSlot(1.85, -6, 2)).toBe(1)
    // Past the ends: no wall, the loop carries on
    expect(snapSlot(-0.2, -6, 0)).toBe(-1)
    expect(snapSlot(5.2, 6, 5)).toBe(6)
  })

  it('draws only the rooms near the scroll position', () => {
    expect(isRoomVisible(2, 2)).toBe(true)
    expect(isRoomVisible(3, 2)).toBe(true)
    expect(isRoomVisible(3, 2.5)).toBe(true)
    expect(isRoomVisible(4, 2)).toBe(false)
  })

  it('settles the spring on its target', () => {
    let state: SpringState = { value: 0, velocity: 0 }
    for (let i = 0; i < 240; i += 1) state = springStep(state, 3, 1 / 60)
    expect(isSpringAtRest(state, 3)).toBe(true)
    expect(state.value).toBeCloseTo(3)
  })

  it('keeps roamers in the open front of the room, clear of the walls', () => {
    const half = ROOM_SIZE / 2
    for (const [u, v] of [
      [0, 0],
      [1, 1],
      [0, 1],
      [1, 0]
    ] as const) {
      const { x, z } = pickRoomPoint(u, v)
      expect(x).toBeGreaterThan(-half + 1)
      expect(x).toBeLessThan(half)
      expect(z).toBeGreaterThan(-half + 1)
      expect(z).toBeLessThan(half)
    }
    expect(ROOM_WALK.maxX).toBeGreaterThan(ROOM_WALK.minX)
    expect(ROOM_WALK.maxZ).toBeGreaterThan(ROOM_WALK.minZ)
  })

  it('frames the active room cleanly in the top header band above the sheet', () => {
    // Mobile: stage height is smaller than full view height because room-info + jump-pills sit below
    const mobile = headerBandTarget(720, 480, STATS_HEADER_RATIO)
    const mobileBottomNdc = 1 - (2 * 720 * STATS_HEADER_RATIO) / 480
    expect(mobile.centerY - mobile.maxHalfY).toBeGreaterThan(mobileBottomNdc)
    expect(mobile.centerY + mobile.maxHalfY).toBeLessThan(1)

    // Desktop: taller view, room-info + jump-pills take smaller share
    const desktop = headerBandTarget(720, 560, STATS_HEADER_RATIO)
    const desktopBottomNdc = 1 - (2 * 720 * STATS_HEADER_RATIO) / 560
    expect(desktop.centerY - desktop.maxHalfY).toBeGreaterThan(desktopBottomNdc)
    expect(desktop.centerY + desktop.maxHalfY).toBeLessThan(1)
  })

  it('keeps the active room anchored while spreading neighbours outward as stats open', () => {
    expect(neighborRoomSlot(2, 2, 2, 0)).toBe(2)
    expect(neighborRoomSlot(2, 2, 2, 1)).toBe(2)
    expect(neighborRoomSlot(1, 2, 2, 0)).toBe(1)
    expect(neighborRoomSlot(3, 2, 2, 0)).toBe(3)
    expect(neighborRoomSlot(1, 2, 2, 1)).toBeLessThan(1)
    expect(neighborRoomSlot(3, 2, 2, 1)).toBeGreaterThan(3)
  })
})
