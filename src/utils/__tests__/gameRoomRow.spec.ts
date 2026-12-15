import { describe, expect, it } from 'vitest'
import {
  isRoomVisible,
  isSpringAtRest,
  pickRoomPoint,
  pullPosition,
  ROOM_SIZE,
  ROOM_WALK,
  roomCentre,
  roomSpacing,
  roomSpan,
  ROW_PULL_MAX,
  rowAxis,
  snapIndex,
  springStep,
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

  it('drags freely inside the row and resists past either end', () => {
    expect(pullPosition(1.4, 6)).toBe(1.4)
    const before = pullPosition(-2, 6)
    expect(before).toBeLessThan(0)
    expect(before).toBeGreaterThan(-ROW_PULL_MAX)
    const after = pullPosition(9, 6)
    expect(after).toBeGreaterThan(5)
    expect(after).toBeLessThan(5 + ROW_PULL_MAX)
    // More pull, more stretch, never past the cap
    expect(pullPosition(-0.5, 6)).toBeGreaterThan(pullPosition(-1, 6))
  })

  it('snaps to the nearest room, a flick moves one room and never past the ends', () => {
    expect(snapIndex(2.3, 0, 2, 6)).toBe(2)
    expect(snapIndex(2.6, 0, 2, 6)).toBe(3)
    // A quick flick from barely moved still reaches the next room, but not two
    expect(snapIndex(2.15, 6, 2, 6)).toBe(3)
    expect(snapIndex(2.15, 40, 2, 6)).toBe(3)
    expect(snapIndex(1.85, -6, 2, 6)).toBe(1)
    expect(snapIndex(-0.1, -6, 0, 6)).toBe(0)
    expect(snapIndex(5.1, 6, 5, 6)).toBe(5)
    expect(snapIndex(0, 0, 0, 0)).toBe(0)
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
})
