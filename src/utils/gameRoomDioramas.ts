import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { addBox, buildVoxelTree, createMeadowTileTexture, readToken } from '@/utils/meadowScene'
import { toPixelTexture, type TreeTextureSet } from '@/utils/pokemonCenterTexture'
import { ROOM_SIZE, SLAB_HEIGHT, WALL_HEIGHT, WALL_THICKNESS } from '@/utils/gameRoomRow'
import type { DexGroup, ThemeMode } from '@/types'

// The Games tab's rooms: one open corner-room diorama per game (README: HD-2D). A floor slab, a back wall in the
// game's colour with its name painted on, a left wall with a window onto the game's world, set pieces
// along the walls and ink outlines on every edge. Room space as in gameRoomRow.ts. Colours come from live tokens
// (game-<group> for each set), so Dark/Light apply.

export type RoomGameGroup = Exclude<DexGroup, 'national'>

type FloorKind = 'grass' | 'stone'

type DioramaContext = {
  group: THREE.Group
  gradientMap: THREE.Texture
  textures: Pick<TreeTextureSet, 'treeFoliage' | 'treeTrunk'>
  groupName: RoomGameGroup
  gameColor: THREE.Color
  mode: ThemeMode
  readToken: (name: string, fallback: string) => string
}

const HALF = ROOM_SIZE / 2
/** Inner faces of the two walls */
const BACK = -HALF + WALL_THICKNESS
const LEFT = -HALF + WALL_THICKNESS
/** The floor surface's lift above the slab: under the roamers' blob shadows (0.01) */
const FLOOR_LIFT = 0.006
/** Painted surfaces sit this far in front of their wall, clear of z-fighting */
const PAINT_LIFT = 0.012
/** The window in the left wall, in room space: clear of the back-left corner pieces and front-left lamp */
const WINDOW = { zMin: -0.26, zMax: 1.48, yMin: 1.05, yMax: WALL_HEIGHT - 0.45 }
const LEDGE_HEIGHT = 0.08
const LEDGE_DEPTH = 0.36
const LEDGE_OVERHANG = 0.08
const LEDGE_X = LEFT

/** Bounding box of the left wall's window ledge in room space */
export const WINDOW_LEDGE_BOX = {
  minX: LEDGE_X - LEDGE_DEPTH / 2,
  maxX: LEDGE_X + LEDGE_DEPTH / 2,
  minY: WINDOW.yMin,
  maxY: WINDOW.yMin + LEDGE_HEIGHT,
  minZ: WINDOW.zMin - LEDGE_OVERHANG,
  maxZ: WINDOW.zMax + LEDGE_OVERHANG
} as const
/** Meshes flagged with this in userData get no ink outline (painted planes, see-through glow) */
const NO_OUTLINE = 'noOutline'

// ******************************
// MATERIAL HELPERS
// ******************************
const createTokenReader = () => {
  const styles = getComputedStyle(document.documentElement)
  return (name: string, fallback: string): string => styles.getPropertyValue(`--${name}`).trim() || fallback
}

const toon = (gradientMap: THREE.Texture, params: THREE.MeshToonMaterialParameters) =>
  new THREE.MeshToonMaterial({ gradientMap, ...params })

const tokenColor = (
  name: string,
  fallback: string,
  tokenReader: (name: string, fallback: string) => string = readToken
) => new THREE.Color(tokenReader(name, fallback))

const glow = (gradientMap: THREE.Texture, color: THREE.Color, intensity = 0.7) =>
  toon(gradientMap, { color, emissive: color, emissiveIntensity: intensity })

const woodColor = (tokenReader: (name: string, fallback: string) => string) =>
  tokenColor('meadow-trunk', '#6b4a32', tokenReader)

/**
 * A pixel texture that stays steady when it shrinks or tilts away: still nearest (crisp) up close, but mipmapped
 * and anisotropic from afar, so floor tiles don't sparkle while the drum turns.
 */
export const steadyPixelTexture = <T extends THREE.Texture>(texture: T): T => {
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** A small pixel cobble tile for stone floors */
const createCobbleTexture = (base: THREE.Color): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const c = canvas.getContext('2d')
  if (c) {
    c.imageSmoothingEnabled = false
    c.fillStyle = `#${base.clone().multiplyScalar(0.78).getHexString()}`
    c.fillRect(0, 0, 16, 16)
    c.fillStyle = `#${base.getHexString()}`
    const stones: [number, number, number, number][] = [
      [1, 1, 6, 5],
      [9, 1, 6, 4],
      [1, 8, 4, 7],
      [7, 7, 8, 4],
      [7, 12, 8, 3]
    ]
    stones.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h))
  }
  const texture = steadyPixelTexture(toPixelTexture(canvas))
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

// ******************************
// BACKDROPS: a low-res painted flat per game, seen through the window (sky above, the game's skyline below)
// ******************************
const BACKDROP_PX_W = 40
/** The skyline's base, as a fraction of the flat's height from the top */
const HORIZON = 0.7

type BackdropPalette = {
  far: string
  near: string
  /** Darkest: cave rock */
  deep: string
  accent: string
  pale: string
  glow: string
}

type Painter = {
  c: CanvasRenderingContext2D
  w: number
  h: number
  horizon: number
  palette: BackdropPalette
  random: () => number
}

const hex = (color: THREE.Color) => `#${color.getHexString()}`

/** A small seeded generator, so a game's backdrop is the same every visit */
const seededRandom = (seed: number) => {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const fill = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
}

/** A stepped pixel triangle from its peak down to `baseY` */
const peak = (p: Painter, color: string, cx: number, top: number, halfBase: number, baseY: number) => {
  for (let y = Math.round(top); y < baseY; y += 1) {
    const half = ((y - top) / Math.max(1, baseY - top)) * halfBase
    fill(p.c, color, cx - half, y, half * 2 + 1, 1)
  }
}

/** Rolling ground: a sine ridge filled down to the bottom */
const hills = (p: Painter, color: string, base: number, amp: number, freq: number, phase: number) => {
  for (let x = 0; x < p.w; x += 1) {
    const top = base - Math.abs(Math.sin(x * freq + phase)) * amp
    fill(p.c, color, x, top, 1, p.h - top)
  }
}

const SKYLINES: Record<RoomGameGroup, (p: Painter) => void> = {
  // Lumiose: rooftops with lit windows
  plza: (p) => {
    for (let x = -2; x < p.w; ) {
      const width = 4 + Math.floor(p.random() * 4)
      const top = p.horizon - 8 - Math.floor(p.random() * 14)
      fill(p.c, p.palette.far, x, top, width, p.h - top)
      for (let wy = top + 2; wy < p.horizon; wy += 3) {
        for (let wx = x + 1; wx < x + width - 1; wx += 2) {
          if (p.random() < 0.35) fill(p.c, p.palette.glow, wx, wy, 1, 1)
        }
      }
      x += width + 1
    }
    fill(p.c, p.palette.near, 0, p.horizon, p.w, p.h - p.horizon)
  },
  // Area Zero: the crater rim and terastal spikes
  sv: (p) => {
    hills(p, p.palette.far, p.horizon - 4, 6, 0.18, 0.4)
    for (let i = 0; i < 5; i += 1) {
      const cx = 3 + i * 8.5 + p.random() * 3
      peak(p, i % 2 ? p.palette.accent : p.palette.pale, cx, p.horizon - 10 - p.random() * 14, 2.2, p.horizon + 2)
    }
    fill(p.c, p.palette.near, 0, p.horizon + 2, p.w, p.h)
  },
  // Hisui: Mt. Coronet with snow, a pine line in front
  pla: (p) => {
    peak(p, p.palette.far, p.w * 0.55, p.horizon - 30, 20, p.horizon + 1)
    peak(p, p.palette.pale, p.w * 0.55, p.horizon - 30, 4, p.horizon - 24)
    peak(p, p.palette.far, p.w * 0.12, p.horizon - 18, 12, p.horizon + 1)
    for (let x = 0; x < p.w; x += 4) peak(p, p.palette.near, x + 2, p.horizon - 5 - p.random() * 4, 2.5, p.horizon + 1)
    fill(p.c, p.palette.near, 0, p.horizon, p.w, p.h)
  },
  // Galar: rolling fields and a far castle tower
  swsh: (p) => {
    hills(p, p.palette.far, p.horizon - 3, 7, 0.12, 1.2)
    const tx = p.w * 0.68
    fill(p.c, p.palette.far, tx, p.horizon - 22, 5, 22)
    peak(p, p.palette.accent, tx + 2, p.horizon - 27, 3, p.horizon - 21)
    fill(p.c, p.palette.glow, tx + 2, p.horizon - 17, 1, 2)
    hills(p, p.palette.near, p.horizon + 3, 3, 0.2, 0)
  },
  // The Underground: no sky, layered rock with stalactites and glinting gems
  bdsp: (p) => {
    fill(p.c, p.palette.deep, 0, 0, p.w, p.h)
    for (let y = 6; y < p.h; y += 9) fill(p.c, p.palette.near, 0, y, p.w, 3)
    for (let x = 1; x < p.w; x += 5) {
      const length = 4 + p.random() * 9
      for (let y = 0; y < length; y += 1) fill(p.c, p.palette.near, x + y / 4, y, Math.max(1, 3 - y / 3), 1)
    }
    for (let i = 0; i < 9; i += 1)
      fill(p.c, i % 3 ? p.palette.accent : p.palette.glow, p.random() * p.w, 10 + p.random() * (p.h - 14), 1, 1)
  },
  // Kanto: two lines of hills and round trees
  lgpe: (p) => {
    hills(p, p.palette.far, p.horizon - 6, 6, 0.09, 0.7)
    for (let x = 2; x < p.w; x += 7 + Math.floor(p.random() * 4)) {
      const top = p.horizon - 9 - p.random() * 3
      fill(p.c, p.palette.near, x, top + 1, 5, 4)
      fill(p.c, p.palette.near, x + 1, top, 3, 1)
      fill(p.c, p.palette.far, x + 2, top + 5, 1, 3)
    }
    hills(p, p.palette.near, p.horizon + 2, 3, 0.16, 2)
  }
}

/** A banded sky (stars at night, clouds by day) with the game's skyline, all from live tokens */
const paintBackdrop = (ctx: DioramaContext, aspect: number): THREE.CanvasTexture => {
  const isDark = ctx.mode === 'dark'
  const w = BACKDROP_PX_W
  const h = Math.max(8, Math.round(w / aspect))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  if (c) {
    c.imageSmoothingEnabled = false
    const wall = tokenColor('meadow-wall', '#e6eeeb', ctx.readToken)
    const outline = tokenColor('meadow-outline', '#1e2b28', ctx.readToken)
    const horizonSky = ctx.gameColor.clone().lerp(wall, isDark ? 0.35 : 0.6)
    const topSky = isDark
      ? ctx.gameColor.clone().lerp(tokenColor('surface-0', '#122922', ctx.readToken), 0.75)
      : horizonSky.clone().lerp(tokenColor('meadow-wall-hi', '#ffffff', ctx.readToken), 0.7)
    const horizon = Math.round(h * HORIZON)

    // Five flat bands, HD-2D's painted-sky look
    const bands = 5
    for (let i = 0; i < bands; i += 1) {
      const y0 = Math.round((horizon * i) / bands)
      const y1 = Math.round((horizon * (i + 1)) / bands)
      fill(c, hex(topSky.clone().lerp(horizonSky, i / (bands - 1))), 0, y0, w, y1 - y0)
    }

    const random = seededRandom(ctx.gameColor.getHex())
    const pale = hex(wall.clone().lerp(ctx.gameColor, 0.15))
    if (isDark) {
      for (let i = 0; i < 14; i += 1) fill(c, pale, random() * w, random() * horizon * 0.75, 1, 1)
    } else {
      for (let i = 0; i < 2; i += 1) {
        const cx = random() * (w - 10)
        const cy = 4 + random() * horizon * 0.4
        fill(c, pale, cx, cy, 9, 2)
        fill(c, pale, cx + 2, cy - 1, 4, 1)
      }
    }

    SKYLINES[ctx.groupName]({
      c,
      w,
      h,
      horizon,
      random,
      palette: {
        far: hex(ctx.gameColor.clone().lerp(outline, isDark ? 0.45 : 0.25)),
        near: hex(ctx.gameColor.clone().lerp(outline, isDark ? 0.65 : 0.45)),
        deep: hex(ctx.gameColor.clone().lerp(outline, isDark ? 0.82 : 0.62)),
        accent: hex(ctx.gameColor),
        pale,
        glow: hex(tokenColor('meadow-window', '#ffe082', ctx.readToken))
      }
    })
  }
  return toPixelTexture(canvas)
}

// ******************************
// SET PIECES
// ******************************
const crystal = (ctx: DioramaContext, color: THREE.Color, x: number, z: number, height: number, tilt = 0) => {
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow(ctx.gradientMap, color, 0.85))
  mesh.scale.set(0.7, height, 0.7)
  mesh.position.set(x, height * 0.24, z)
  mesh.rotation.z = tilt
  ctx.group.add(mesh)
}

const rock = (ctx: DioramaContext, x: number, z: number, size: number) => {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(size, 0),
    toon(ctx.gradientMap, { color: tokenColor('meadow-wall-deep', '#86a299', ctx.readToken) })
  )
  mesh.position.set(x, size * 0.55, z)
  mesh.rotation.set(0.4, x * 3, 0.2)
  ctx.group.add(mesh)
}

const lamp = (ctx: DioramaContext, x: number, z: number, height: number) => {
  const post = toon(ctx.gradientMap, { color: tokenColor('meadow-outline', '#1e2b28', ctx.readToken) })
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, height, 6), post)
  mesh.position.set(x, height / 2, z)
  ctx.group.add(mesh)
  addBox(
    ctx.group,
    [0.24, 0.26, 0.24],
    [x, height + 0.1, z],
    glow(ctx.gradientMap, tokenColor('meadow-window', '#ffe082', ctx.readToken), 0.9)
  )
  addBox(ctx.group, [0.32, 0.06, 0.32], [x, height + 0.26, z], post)
}

const tuft = (ctx: DioramaContext, x: number, z: number) => {
  const shades = ['meadow-tree-light', 'meadow-tree-mid', 'meadow-tree-light']
  shades.forEach((token, idx) => {
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.5 + idx * 0.08, 4),
      toon(ctx.gradientMap, { color: tokenColor(token, '#4f9354', ctx.readToken) })
    )
    blade.position.set(x + (idx - 1) * 0.12, 0.25 + idx * 0.04, z + (idx % 2) * 0.08)
    blade.rotation.z = (idx - 1) * 0.25
    ctx.group.add(blade)
  })
}

/** A Poké Ball is always Poké Ball red (README: ball-trim never changes) */
const pokeBall = (ctx: DioramaContext, x: number, z: number, radius: number) => {
  const ball = new THREE.Group()
  const red = toon(ctx.gradientMap, { color: tokenColor('ball-trim', '#dc1f28', ctx.readToken) })
  const white = toon(ctx.gradientMap, { color: tokenColor('ball-band', '#ffffff', ctx.readToken) })
  const black = toon(ctx.gradientMap, { color: tokenColor('meadow-outline', '#1e2b28', ctx.readToken) })
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), red))
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white))
  const band = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, radius * 0.08, 6, 24), black)
  band.rotation.x = Math.PI / 2
  ball.add(band)
  const button = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, radius * 0.2, 12), white)
  button.rotation.x = Math.PI / 2
  button.position.z = radius * 0.95
  ball.add(button)
  ball.position.set(x, radius, z)
  ball.rotation.y = 0.5
  ctx.group.add(ball)
}

// ******************************
// ROOM SHELL: slab, floor, the two walls and the window
// ******************************
const buildRoomShell = (
  ctx: DioramaContext,
  floorKind: FloorKind,
  surfaces: THREE.Group,
  isAlive: () => boolean,
  sharedGrassTexture?: THREE.CanvasTexture
) => {
  const { gradientMap, gameColor, group } = ctx
  const wood = woodColor(ctx.readToken)
  const wallPaint = tokenColor('meadow-wall', '#e6eeeb', ctx.readToken)

  // Slab: a dark wooden base under a lighter band that sticks out a little (no shared faces to z-fight)
  const band = 0.12
  addBox(
    group,
    [ROOM_SIZE, SLAB_HEIGHT - band, ROOM_SIZE],
    [0, -band - (SLAB_HEIGHT - band) / 2, 0],
    toon(gradientMap, { color: wood.clone().multiplyScalar(0.78) })
  )
  addBox(
    group,
    [ROOM_SIZE + 0.08, band, ROOM_SIZE + 0.08],
    [0, -band / 2, 0],
    toon(gradientMap, { color: wood.clone().lerp(wallPaint, 0.3) })
  )

  // Floor surface: grass or cobbles
  let floorMaterial: THREE.Material
  if (floorKind === 'grass') {
    const grass = sharedGrassTexture ?? steadyPixelTexture(createMeadowTileTexture(isAlive))
    if (!sharedGrassTexture) grass.repeat.set(0.5, 0.5)
    floorMaterial = toon(gradientMap, { map: grass })
  } else {
    const stone = tokenColor('meadow-wall-shade', '#acc2bb', ctx.readToken).lerp(gameColor, 0.22)
    floorMaterial = toon(gradientMap, { map: createCobbleTexture(stone) })
  }
  const floorGeometry = new THREE.PlaneGeometry(ROOM_SIZE, ROOM_SIZE)
  // World-sized UVs, so the tiles keep their size whatever the room's size
  const uv = floorGeometry.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * ROOM_SIZE, uv.getY(i) * ROOM_SIZE)
  const floor = new THREE.Mesh(floorGeometry, floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = FLOOR_LIFT
  surfaces.add(floor)

  // Back wall: the game's colour (its sign is painted on separately)
  addBox(
    group,
    [ROOM_SIZE, WALL_HEIGHT, WALL_THICKNESS],
    [0, WALL_HEIGHT / 2, -HALF + WALL_THICKNESS / 2],
    toon(gradientMap, { color: gameColor })
  )

  // Left wall: a lighter tint, built around its window opening, with a mullion and a ledge
  const leftMaterial = toon(gradientMap, { color: gameColor.clone().lerp(wallPaint, 0.55) })
  const x = -HALF + WALL_THICKNESS / 2
  // One piece with a hole, so the ink outlines trace only the window and the wall's own edges. Drawn in the wall's
  // plane (shape x = room z, shape y = room y), extruded through its thickness, then turned to face the room.
  const outline = new THREE.Shape()
  outline.moveTo(BACK, 0)
  outline.lineTo(HALF, 0)
  outline.lineTo(HALF, WALL_HEIGHT)
  outline.lineTo(BACK, WALL_HEIGHT)
  outline.closePath()
  const opening = new THREE.Path()
  opening.moveTo(WINDOW.zMin, WINDOW.yMin)
  opening.lineTo(WINDOW.zMin, WINDOW.yMax)
  opening.lineTo(WINDOW.zMax, WINDOW.yMax)
  opening.lineTo(WINDOW.zMax, WINDOW.yMin)
  opening.closePath()
  outline.holes.push(opening)
  const leftWall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline, { depth: WALL_THICKNESS, bevelEnabled: false }),
    leftMaterial
  )
  // Turning -90° about y sends shape x to room z and the extrusion to -x
  leftWall.rotation.y = -Math.PI / 2
  leftWall.position.x = LEFT
  group.add(leftWall)
  const trim = toon(gradientMap, { color: wallPaint.clone().lerp(gameColor, 0.12) })
  const windowMiddle = (WINDOW.zMin + WINDOW.zMax) / 2
  const mullionHeight = WINDOW.yMax - (WINDOW.yMin + LEDGE_HEIGHT)
  addBox(
    group,
    [WALL_THICKNESS * 0.6, mullionHeight, 0.12],
    [x, WINDOW.yMin + LEDGE_HEIGHT + mullionHeight / 2, windowMiddle],
    trim
  )
  addBox(
    group,
    [LEDGE_DEPTH, LEDGE_HEIGHT, WINDOW.zMax - WINDOW.zMin + LEDGE_OVERHANG * 2],
    [LEDGE_X, WINDOW.yMin + LEDGE_HEIGHT / 2, windowMiddle],
    trim
  )

  // The game's world, seen through the window: a painted flat just outside the wall, wider than the opening so
  // the view through it stays filled from the camera's angle (but not so wide it shows past the wall's ends)
  const flatZMin = WINDOW.zMin - 0.75
  const flatZMax = WINDOW.zMax
  const flatYMin = WINDOW.yMin - 0.45
  const flatWidth = flatZMax - flatZMin
  const flatHeight = WINDOW.yMax - flatYMin
  const backdrop = steadyPixelTexture(paintBackdrop(ctx, flatWidth / flatHeight))
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(flatWidth, flatHeight), toon(gradientMap, { map: backdrop }))
  flat.rotation.y = Math.PI / 2
  flat.position.set(-HALF - 0.25, flatYMin + flatHeight / 2, (flatZMin + flatZMax) / 2)
  surfaces.add(flat)
}

/** A few small things on the window ledge: always a Poké Ball, and gems in the game's colour */
const ledgeItems = (ctx: DioramaContext) => {
  const y = WINDOW.yMin + LEDGE_HEIGHT
  const itemX = LEDGE_X + 0.02
  const ball = new THREE.Group()
  ctx.group.add(ball)
  pokeBall({ ...ctx, group: ball }, itemX, WINDOW.zMax - 0.28, 0.13)
  ball.position.y = y
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glow(ctx.gradientMap, ctx.gameColor, 0.9))
  gem.position.set(itemX, y + 0.12, WINDOW.zMax - 0.62)
  ctx.group.add(gem)
}

// ******************************
// DIORAMAS, one per game. Tall pieces go in the back-left corner, low ones along the back wall (under its sign)
// and the left wall (under its window); the front-right of the floor stays open for the roamers (ROOM_WALK).
// ******************************
type DioramaBuilder = (ctx: DioramaContext) => void

/** The back-left corner, where the tallest piece stands */
const CORNER = { x: LEFT + 0.75, z: BACK + 0.75 }

const DIORAMAS: Record<RoomGameGroup, { floor: FloorKind; build: DioramaBuilder }> = {
  // Lumiose City: Prism Tower in the corner, street lamps and a café table
  plza: {
    floor: 'stone',
    build: (ctx) => {
      const steel = toon(ctx.gradientMap, { color: tokenColor('meadow-wall-shade', '#acc2bb', ctx.readToken) })
      const tower = new THREE.Group()
      tower.position.set(CORNER.x - 0.1, 0, CORNER.z - 0.1)
      tower.scale.setScalar(1.15)
      addBox(tower, [0.8, 0.5, 0.8], [0, 0.25, 0], steel)
      addBox(tower, [0.56, 0.9, 0.56], [0, 0.95, 0], steel)
      addBox(tower, [0.36, 0.8, 0.36], [0, 1.8, 0], steel)
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 4), steel)
      spire.position.set(0, 2.5, 0)
      spire.rotation.y = Math.PI / 4
      tower.add(spire)
      addBox(tower, [0.14, 0.14, 0.14], [0, 2.86, 0], glow(ctx.gradientMap, ctx.gameColor, 1))
      ctx.group.add(tower)
      lamp(ctx, LEFT + 0.35, HALF - 0.35, 1.5)
      lamp(ctx, HALF - 0.35, BACK + 0.35, 1.2)
      const wood = toon(ctx.gradientMap, {
        color: ctx.gameColor.clone().lerp(tokenColor('meadow-wall', '#e6eeeb', ctx.readToken), 0.3)
      })
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), wood)
      top.position.set(0.6, 0.55, BACK + 0.5)
      ctx.group.add(top)
      addBox(ctx.group, [0.06, 0.52, 0.06], [0.6, 0.26, BACK + 0.5], steel)
    }
  },
  // Area Zero: glowing terastal crystals on rocky ground
  sv: {
    floor: 'stone',
    build: (ctx) => {
      const pale = ctx.gameColor.clone().lerp(new THREE.Color('#ffffff'), 0.45)
      crystal(ctx, ctx.gameColor, CORNER.x - 0.15, CORNER.z - 0.1, 3.6, 0.1)
      crystal(ctx, pale, CORNER.x + 0.35, CORNER.z - 0.2, 2.4, -0.3)
      crystal(ctx, pale, CORNER.x - 0.25, CORNER.z + 0.45, 2, 0.35)
      crystal(ctx, ctx.gameColor, HALF - 0.45, BACK + 0.35, 1.8, -0.2)
      crystal(ctx, pale, LEFT + 0.35, HALF - 0.5, 1.5, 0.2)
      rock(ctx, 0.4, BACK + 0.4, 0.3)
      rock(ctx, LEFT + 0.4, 0.5, 0.24)
    }
  },
  // Ancient Hisui: a pine in the corner, a young one by the back wall, mossy stones
  pla: {
    floor: 'grass',
    build: (ctx) => {
      const pine = (scale: number, x: number, z: number) => {
        const tree = buildVoxelTree(ctx.gradientMap, ctx.textures)
        tree.scale.setScalar(scale)
        tree.position.set(x, 0, z)
        ctx.group.add(tree)
      }
      // A pine's widest tier is 1.75 across at scale 1: kept small enough that its canopy stays behind the roamers
      pine(0.64, LEFT + 0.6, BACK + 0.6)
      pine(0.48, HALF - 0.5, BACK + 0.45)
      rock(ctx, LEFT + 0.4, 0.6, 0.26)
      rock(ctx, 0.5, BACK + 0.35, 0.2)
      tuft(ctx, LEFT + 0.35, HALF - 0.45)
    }
  },
  // Wild Area: a glowing Dynamax den in the corner, standing stones
  swsh: {
    floor: 'grass',
    build: (ctx) => {
      const stone = toon(ctx.gradientMap, { color: tokenColor('meadow-wall-deep', '#86a299', ctx.readToken) })
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.12, 6, 12), stone)
      ring.rotation.x = Math.PI / 2
      ring.position.set(CORNER.x, 0.08, CORNER.z)
      ctx.group.add(ring)
      const beamColor = tokenColor('meadow-roof', '#c8384f', ctx.readToken)
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.4, 2.9, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.4, depthWrite: false })
      )
      // Stops short of the wall tops
      beam.position.set(CORNER.x, 1.45, CORNER.z)
      beam.userData[NO_OUTLINE] = true
      ctx.group.add(beam)
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), glow(ctx.gradientMap, beamColor, 1))
      core.position.set(CORNER.x, 0.04, CORNER.z)
      ctx.group.add(core)
      addBox(ctx.group, [0.36, 1.2, 0.3], [HALF - 0.45, 0.6, BACK + 0.3], stone).rotation.z = 0.08
      addBox(ctx.group, [0.3, 0.8, 0.28], [HALF - 0.9, 0.4, BACK + 0.45], stone).rotation.z = -0.12
      tuft(ctx, LEFT + 0.35, 0.4)
      tuft(ctx, LEFT + 0.4, HALF - 0.4)
    }
  },
  // Sinnoh Underground: stone blocks stacked in the corner with gems, a lantern
  bdsp: {
    floor: 'stone',
    build: (ctx) => {
      const stone = toon(ctx.gradientMap, { color: tokenColor('meadow-wall-deep', '#86a299', ctx.readToken) })
      const blocks: [number, number, number, number][] = [
        [CORNER.x - 0.25, 0.35, CORNER.z - 0.25, 0.7],
        [CORNER.x + 0.45, 0.3, CORNER.z - 0.3, 0.6],
        [CORNER.x - 0.3, 0.3, CORNER.z + 0.45, 0.6],
        [CORNER.x - 0.2, 1.0, CORNER.z - 0.2, 0.6],
        [CORNER.x - 0.3, 1.55, CORNER.z - 0.3, 0.45]
      ]
      blocks.forEach(([x, y, z, size]) => addBox(ctx.group, [size, size, size], [x, y, z], stone))
      const gems = [
        ctx.gameColor,
        tokenColor('shiny', '#f5c451', ctx.readToken),
        tokenColor('game-plza', '#2ec4b6', ctx.readToken)
      ]
      const gemSpots: [number, number, number][] = [
        [CORNER.x + 0.45, 0.72, CORNER.z - 0.3],
        [CORNER.x - 0.2, 1.42, CORNER.z - 0.2],
        [CORNER.x - 0.3, 0.72, CORNER.z + 0.45],
        [CORNER.x - 0.3, 1.9, CORNER.z - 0.3]
      ]
      gemSpots.forEach(([x, y, z], idx) => {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.13, 0),
          glow(ctx.gradientMap, gems[idx % gems.length]!, 0.9)
        )
        gem.position.set(x, y, z)
        ctx.group.add(gem)
      })
      lamp(ctx, HALF - 0.4, BACK + 0.35, 1)
      rock(ctx, LEFT + 0.4, HALF - 0.6, 0.26)
    }
  },
  // Kanto: a bush in the corner, tall grass and a Poké Ball
  lgpe: {
    floor: 'grass',
    build: (ctx) => {
      const bush = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.95, 1.2),
        toon(ctx.gradientMap, { map: ctx.textures.treeFoliage })
      )
      bush.position.set(CORNER.x - 0.1, 0.48, CORNER.z - 0.1)
      ctx.group.add(bush)
      const tree = buildVoxelTree(ctx.gradientMap, ctx.textures)
      tree.scale.setScalar(0.5)
      tree.position.set(HALF - 0.5, 0, BACK + 0.45)
      ctx.group.add(tree)
      tuft(ctx, 0.3, BACK + 0.3)
      tuft(ctx, LEFT + 0.35, 0.3)
      tuft(ctx, LEFT + 0.3, 0.7)
      pokeBall(ctx, LEFT + 0.45, HALF - 0.45, 0.2)
    }
  }
}

// ******************************
// WALL SIGN: the game's name, painted on the back wall at device resolution
// ******************************
const SIGN_PX_W = 1024
const SIGN_WIDTH = ROOM_SIZE - WALL_THICKNESS
const SIGN_PX_H = Math.round((SIGN_PX_W * WALL_HEIGHT) / SIGN_WIDTH)

export type WallSign = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshToonMaterial>
  /** Paint `label`; call again once the display font has loaded */
  draw: (label: string) => void
}

const createWallSign = (ctx: DioramaContext, anisotropy: number): WallSign => {
  const canvas = document.createElement('canvas')
  canvas.width = SIGN_PX_W
  canvas.height = SIGN_PX_H
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = anisotropy
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_WIDTH, WALL_HEIGHT), toon(ctx.gradientMap, { map: texture }))
  // Starts at the left wall's inner face, so the sign never runs into it
  mesh.position.set(WALL_THICKNESS / 2, WALL_HEIGHT / 2, BACK + PAINT_LIFT)
  mesh.userData[NO_OUTLINE] = true

  const draw = (label: string) => {
    const c = canvas.getContext('2d')
    if (!c) return
    const read = createTokenReader()
    const w = SIGN_PX_W
    const fillColor = `#${ctx.gameColor.getHexString()}`
    const ink = read(`on-game-${ctx.groupName}`, '#ffffff')
    const shade = `#${ctx.gameColor
      .clone()
      .lerp(tokenColor('meadow-outline', '#1e2b28', read), 0.35)
      .getHexString()}`
    const font = read('font-display', 'Nunito, sans-serif')
    c.fillStyle = fillColor
    c.fillRect(0, 0, SIGN_PX_W, SIGN_PX_H)

    // Upper right: the tall set pieces stand in the back-left corner
    const left = w * 0.4
    const maxWidth = w - left - w * 0.07
    const top = SIGN_PX_H * 0.12
    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'

    // Up to three lines, shrinking to fit
    let size = 150
    let lines: string[] = []
    const wrap = () => {
      c.font = `800 ${size}px ${font}`
      lines = []
      let line = ''
      for (const word of label.split(' ')) {
        const next = line ? `${line} ${word}` : word
        if (c.measureText(next).width > maxWidth && line) {
          lines.push(line)
          line = word
        } else {
          line = next
        }
      }
      if (line) lines.push(line)
    }
    wrap()
    while (size > 56 && (lines.length > 3 || lines.some((l) => c.measureText(l).width > maxWidth))) {
      size -= 4
      wrap()
    }
    // A solid drop shade, like a painted sign
    const drop = Math.round(size / 16)
    lines.slice(0, 3).forEach((line, idx) => {
      const y = top + size * (idx + 0.85) * 1.04
      c.fillStyle = shade
      c.fillText(line, left + drop, y + drop, maxWidth)
      c.fillStyle = ink
      c.fillText(line, left, y, maxWidth)
    })
    texture.needsUpdate = true
  }
  return { mesh, draw }
}

// ******************************
// BUILD
// ******************************
export type RoomDiorama = {
  group: THREE.Group
  sign: WallSign
}

export const ROOM_GAME_GROUPS: readonly RoomGameGroup[] = ['plza', 'sv', 'pla', 'swsh', 'bdsp', 'lgpe']

const createContext = (
  group: RoomGameGroup,
  statics: THREE.Group,
  gradientMap: THREE.Texture,
  textures: Pick<TreeTextureSet, 'treeFoliage' | 'treeTrunk'>,
  mode: ThemeMode
): DioramaContext => {
  const tokenReader = createTokenReader()
  return {
    group: statics,
    gradientMap,
    textures,
    groupName: group,
    gameColor: tokenColor(`game-${group}`, '#dc1f28', tokenReader),
    mode,
    readToken: tokenReader
  }
}

/** Build only a game room's set pieces in room space (exposed for geometry overlap checks) */
export const buildRoomSetPieces = (
  group: RoomGameGroup,
  gradientMap: THREE.Texture,
  textures: Pick<TreeTextureSet, 'treeFoliage' | 'treeTrunk'>,
  mode: ThemeMode
): THREE.Group => {
  const statics = new THREE.Group()
  DIORAMAS[group].build(createContext(group, statics, gradientMap, textures, mode))
  return statics
}

/** A game's room: slab, walls, window, set pieces and wall sign, in room space; static meshes are merged */
export const buildRoomDiorama = (
  group: RoomGameGroup,
  gradientMap: THREE.Texture,
  textures: Pick<TreeTextureSet, 'treeFoliage' | 'treeTrunk'>,
  mode: ThemeMode,
  anisotropy: number,
  isAlive: () => boolean,
  sharedGrassTexture?: THREE.CanvasTexture
): RoomDiorama => {
  const statics = new THREE.Group()
  const surfaces = new THREE.Group()
  const ctx = createContext(group, statics, gradientMap, textures, mode)
  const theme = DIORAMAS[group]
  buildRoomShell(ctx, theme.floor, surfaces, isAlive, sharedGrassTexture)
  theme.build(ctx)
  ledgeItems(ctx)
  const sign = createWallSign(ctx, anisotropy)
  surfaces.add(sign.mesh)

  // See-through pieces keep their own mesh (and stay unoutlined)
  const seeThrough: THREE.Object3D[] = []
  statics.traverse((object) => {
    if (object.userData[NO_OUTLINE]) seeThrough.push(object)
  })
  seeThrough.forEach((object) => {
    object.updateMatrixWorld(true)
    const placed = object.clone()
    object.matrixWorld.decompose(placed.position, placed.quaternion, placed.scale)
    surfaces.add(placed)
    object.removeFromParent()
  })

  const root = new THREE.Group()
  root.add(mergeStaticMeshes(statics), surfaces)
  return { group: root, sign }
}

// ******************************
// INK OUTLINES: crisp lines on every crease, HD-2D's sharp edges
// ******************************
/** One outline material for a scene; keep its `resolution` at the canvas's drawing-buffer size */
export const createOutlineMaterial = (): LineMaterial =>
  new LineMaterial({ color: readToken('meadow-outline', '#1e2b28'), linewidth: 2.2, worldUnits: false })

/** The creases of every outlined mesh under `root`, as one line object in `root`'s space */
export const buildOutlines = (root: THREE.Object3D, material: LineMaterial, thresholdDeg = 35): LineSegments2 => {
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()
  const matrix = new THREE.Matrix4()
  const point = new THREE.Vector3()
  const positions: number[] = []
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || mesh.userData[NO_OUTLINE]) return
    const material = mesh.material as THREE.Material
    if (material.transparent) return
    const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg)
    matrix.multiplyMatrices(toRoot, mesh.matrixWorld)
    const attribute = edges.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < attribute.count; i += 1) {
      point.fromBufferAttribute(attribute, i).applyMatrix4(matrix)
      positions.push(point.x, point.y, point.z)
    }
    edges.dispose()
  })
  const geometry = new LineSegmentsGeometry()
  geometry.setPositions(positions)
  const lines = new LineSegments2(geometry, material)
  lines.computeLineDistances()
  return lines
}

// ******************************
// DRAW-CALL MERGING
// ******************************
const materialKey = (material: THREE.Material): string => {
  const m = material as THREE.MeshToonMaterial
  return [
    m.type,
    m.color?.getHexString(),
    m.emissive?.getHexString(),
    m.emissiveIntensity,
    m.map?.uuid,
    m.gradientMap?.uuid,
    m.transparent,
    m.opacity,
    m.side,
    m.depthWrite
  ].join('|')
}

const mergeMatrix = new THREE.Matrix4()

/**
 * Bakes every mesh under `root` into one mesh per look-alike material (the woodwork and set pieces never move on
 * their own), cutting each room from dozens of draw calls to a handful. Returns a new group in `root`'s space;
 * `root`'s geometries and the materials that were folded away are freed.
 */
export const mergeStaticMeshes = (root: THREE.Object3D): THREE.Group => {
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()
  const buckets = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>()
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (mesh.isMesh && !Array.isArray(mesh.material)) meshes.push(mesh)
  })

  const merged = new THREE.Group()
  meshes.forEach((mesh) => {
    const material = mesh.material as THREE.Material
    const key = materialKey(material)
    const bucket = buckets.get(key) ?? { material, geometries: [] }
    buckets.set(key, bucket)
    if (bucket.material !== material) material.dispose()
    // Polyhedra are non-indexed, boxes and cylinders indexed: merging needs one or the other
    let geometry = mesh.geometry.clone().applyMatrix4(mergeMatrix.multiplyMatrices(toRoot, mesh.matrixWorld))
    if (geometry.index) {
      const flat = geometry.toNonIndexed()
      geometry.dispose()
      geometry = flat
    }
    geometry.clearGroups()
    bucket.geometries.push(geometry)
    mesh.geometry.dispose()
  })

  buckets.forEach(({ material, geometries }) => {
    const geometry = geometries.length === 1 ? geometries[0]! : mergeGeometries(geometries)
    if (geometry) {
      merged.add(new THREE.Mesh(geometry, material))
      if (geometries.length > 1) geometries.forEach((part) => part.dispose())
      return
    }
    // Attribute sets didn't match: keep the pieces as separate meshes
    geometries.forEach((part) => merged.add(new THREE.Mesh(part, material)))
  })
  return merged
}
