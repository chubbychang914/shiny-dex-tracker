// Pure maths for the Games tab's row of rooms: one open corner-room diorama per game, standing side by side along
// the camera's right axis, so a swipe slides the row sideways on screen. The row loops: past the last game comes
// the first again.
// Room space: origin at the floor's centre, x to the right, z towards the front, y up. The two walls stand on the
// back (z = -ROOM_SIZE / 2) and left (x = -ROOM_SIZE / 2) edges; the camera looks in at the front corner.
// `position` is the row's scroll in room slots, unbounded so the loop never jumps: slot k shows game
// wrapIndex(k, count). It is fractional while dragging.

// ******************************
// ROOM SHAPE (scene units)
// ******************************
/** Width and depth of a room's floor */
export const ROOM_SIZE = 4
export const WALL_HEIGHT = 3.2
export const WALL_THICKNESS = 0.24
/** The floor slab under each room */
export const SLAB_HEIGHT = 0.42
/** Camera azimuth from the room's front (+z) round to its right (+x): 45°, so the front corner points at you */
export const ROOM_YAW = Math.PI / 4
/** Camera tilt down: a three-quarter diorama view */
export const ROOM_PITCH = 0.42
/** Open meadow between neighbouring rooms' footprints along the row */
export const ROOM_GAP = 1.4
/** Fraction of the view height kept open above the rising stats sheet */
export const STATS_HEADER_RATIO = 0.35
/** Camera tilt down when framed in the live stats header */
export const HEADER_PITCH = 0.34
/** Subtle turn toward the painted back wall in the live stats header */
export const HEADER_YAW = ROOM_YAW - 0.06

// ******************************
// ROW MOTION
// ******************************
/** A flick moves at most this many rooms */
export const ROW_MAX_FLICK = 1
/** How far ahead (seconds of the release velocity) a flick projects the row before snapping */
export const ROW_FLICK_SECONDS = 0.22
/** Rooms further than this from the scroll position are off screen and aren't drawn */
export const ROW_VISIBLE_RANGE = 1.6

/** The row's direction in world space: the camera's right axis, flat on the ground */
export const rowAxis = (yaw = ROOM_YAW): { x: number; z: number } => ({ x: Math.cos(yaw), z: -Math.sin(yaw) })

/** A room's footprint measured along the row */
export const roomSpan = (yaw = ROOM_YAW): number => ROOM_SIZE * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw)))

/** Distance between neighbouring rooms' centres */
export const roomSpacing = (yaw = ROOM_YAW): number => roomSpan(yaw) + ROOM_GAP

/** Where slot `slot` stands (any number: slots run on for ever both ways) */
export const roomCentre = (slot: number, yaw = ROOM_YAW): { x: number; z: number } => {
  const axis = rowAxis(yaw)
  const distance = slot * roomSpacing(yaw)
  return { x: axis.x * distance, z: axis.z * distance }
}

export const wrapIndex = (index: number, count: number): number => {
  if (count <= 0) return 0
  return ((index % count) + count) % count
}

/** The slot nearest `from` that shows game `index`: the short way round the loop */
export const nearestSlot = (index: number, from: number, count: number): number => {
  if (count <= 0) return 0
  return index + count * Math.round((from - index) / count)
}

/**
 * Where the row comes to rest after a release: the release velocity (rooms/s) projects it ahead, at most
 * ROW_MAX_FLICK rooms from the slot where the drag started, then it snaps to the nearest slot.
 */
export const snapSlot = (position: number, velocity: number, startSlot: number): number => {
  const projected = position + velocity * ROW_FLICK_SECONDS
  return Math.round(Math.min(startSlot + ROW_MAX_FLICK, Math.max(startSlot - ROW_MAX_FLICK, projected)))
}

export const isRoomVisible = (slot: number, position: number): boolean => Math.abs(slot - position) < ROW_VISIBLE_RANGE

/**
 * NDC target (`centerY`, `maxHalfY`) that frames the active cubicle inside the top `headerRatio` of the view
 * while the rising stats sheet covers the rest.
 */
export const headerBandTarget = (
  viewHeight: number,
  stageHeight: number,
  headerRatio = STATS_HEADER_RATIO
): { centerY: number; maxHalfY: number } => {
  const bandFraction = Math.min(
    0.92,
    Math.max(0.25, (Math.max(1, viewHeight) * headerRatio) / Math.max(1, stageHeight))
  )
  return { centerY: 1 - bandFraction, maxHalfY: bandFraction * 0.88 }
}

/** Spreads neighbouring cubicles outward off-screen as stats open (`openT`: 0 → 1) */
export const neighborRoomSlot = (slot: number, activeSlot: number, position: number, openT: number): number =>
  slot === activeSlot ? slot : position + (slot - position) * (1 + openT * 1.4)

export type SpringState = { value: number; velocity: number }

/** One step of a slightly underdamped spring (a small overshoot, like the app's ease-spring) */
export const springStep = (
  state: SpringState,
  target: number,
  dt: number,
  stiffness = 160,
  damping = 19
): SpringState => {
  let { value, velocity } = state
  // Fixed small substeps keep it stable on a slow frame
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
  const h = dt / steps
  for (let i = 0; i < steps; i += 1) {
    const accel = -stiffness * (value - target) - damping * velocity
    velocity += accel * h
    value += velocity * h
  }
  return { value, velocity }
}

export const isSpringAtRest = (state: SpringState, target: number): boolean =>
  Math.abs(state.value - target) < 1e-4 && Math.abs(state.velocity) < 1e-3

// ******************************
// WALK AREA
// ******************************
export type RoomFloorArea = { minX: number; maxX: number; minZ: number; maxZ: number }

/**
 * Where roamers walk: the front-right part of the floor. Set pieces stand along the two walls and in the back-left
 * corner, all further from the camera than any point of this area (the corner's tree canopy included), so they
 * never hide a roamer.
 */
export const ROOM_WALK: RoomFloorArea = {
  minX: -ROOM_SIZE / 2 + 1.65,
  maxX: ROOM_SIZE / 2 - 0.75,
  minZ: -ROOM_SIZE / 2 + 1.75,
  maxZ: ROOM_SIZE / 2 - 0.65
}

/** A point on the walk area from two numbers in [0, 1) */
export const pickRoomPoint = (u: number, v: number, area: RoomFloorArea = ROOM_WALK): { x: number; z: number } => ({
  x: area.minX + (area.maxX - area.minX) * u,
  z: area.minZ + (area.maxZ - area.minZ) * v
})
