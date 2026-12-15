// Pure maths for the Games tab's row of rooms: one open corner-room diorama per game, standing side by side along
// the camera's right axis, so a swipe slides the row sideways on screen.
// Room space: origin at the floor's centre, x to the right, z towards the front, y up. The two walls stand on the
// back (z = -ROOM_SIZE / 2) and left (x = -ROOM_SIZE / 2) edges; the camera looks in from the front right.
// `position` is the row's scroll in rooms: 0 puts the first game in front, fractional while dragging.

// ******************************
// ROOM SHAPE (scene units)
// ******************************
/** Width and depth of a room's floor */
export const ROOM_SIZE = 4
export const WALL_HEIGHT = 3.2
export const WALL_THICKNESS = 0.24
/** The floor slab under each room */
export const SLAB_HEIGHT = 0.42
/** Camera azimuth from the room's front (+z) round to its right (+x): under 45°, so the back wall faces it more */
export const ROOM_YAW = 0.62
/** Camera tilt down: a three-quarter diorama view */
export const ROOM_PITCH = 0.42
/** Space between neighbouring rooms' footprints along the row: the next room's corner peeks in at the edge */
export const ROOM_GAP = 0.25

// ******************************
// ROW MOTION
// ******************************
/** A flick moves at most this many rooms */
export const ROW_MAX_FLICK = 1
/** How far ahead (seconds of the release velocity) a flick projects the row before snapping */
export const ROW_FLICK_SECONDS = 0.22
/** How far past the first or last room a drag can stretch, in rooms */
export const ROW_PULL_MAX = 0.18
/** Rooms further than this from the scroll position are off screen and aren't drawn */
export const ROW_VISIBLE_RANGE = 1.6

/** The row's direction in world space: the camera's right axis, flat on the ground */
export const rowAxis = (yaw = ROOM_YAW): { x: number; z: number } => ({ x: Math.cos(yaw), z: -Math.sin(yaw) })

/** A room's footprint measured along the row */
export const roomSpan = (yaw = ROOM_YAW): number => ROOM_SIZE * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw)))

/** Distance between neighbouring rooms' centres */
export const roomSpacing = (yaw = ROOM_YAW): number => roomSpan(yaw) + ROOM_GAP

/** Where room `index` stands */
export const roomCentre = (index: number, yaw = ROOM_YAW): { x: number; z: number } => {
  const axis = rowAxis(yaw)
  const distance = index * roomSpacing(yaw)
  return { x: axis.x * distance, z: axis.z * distance }
}

/** A drag's raw scroll, with rubber-band resistance past either end of the row */
export const pullPosition = (raw: number, count: number): number => {
  const last = Math.max(0, count - 1)
  const past = raw < 0 ? raw : raw > last ? raw - last : 0
  if (past === 0) return raw
  const edge = raw < 0 ? 0 : last
  return edge + Math.sign(past) * ROW_PULL_MAX * (1 - Math.exp(-Math.abs(past) / 0.5))
}

/**
 * Where the row comes to rest after a release: the release velocity (rooms/s) projects it ahead, at most
 * ROW_MAX_FLICK rooms from where the drag started, then it snaps to the nearest room.
 */
export const snapIndex = (position: number, velocity: number, startIndex: number, count: number): number => {
  if (count <= 0) return 0
  const projected = position + velocity * ROW_FLICK_SECONDS
  const clamped = Math.min(startIndex + ROW_MAX_FLICK, Math.max(startIndex - ROW_MAX_FLICK, projected))
  return Math.min(count - 1, Math.max(0, Math.round(clamped)))
}

export const isRoomVisible = (index: number, position: number): boolean =>
  Math.abs(index - position) < ROW_VISIBLE_RANGE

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
