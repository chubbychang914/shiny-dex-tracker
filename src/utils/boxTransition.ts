export type BoxTransitionDirection = 'next' | 'prev'

export const BOX_DRAG_START_PX = 10
export const BOX_PULL_MAX_PX = 56
export const BOX_PULL_BOUNDARY_MAX_PX = 18
export const BOX_PULL_COMMIT_PX = 54
export const BOX_WHEEL_COMMIT_PX = 110
export const BOX_WHEEL_SETTLE_MS = 160
export const BOX_WHEEL_COOLDOWN_MS = 350

/** Non-linear rubber-band resistance offset for edge pull and wheel tension */
export const computeRubberBandOffset = (rawDelta: number, hasTarget: boolean): number => {
  if (rawDelta === 0) return 0
  const maxOffset = hasTarget ? BOX_PULL_MAX_PX : BOX_PULL_BOUNDARY_MAX_PX
  const sign = Math.sign(rawDelta)
  const abs = Math.abs(rawDelta)
  return sign * maxOffset * (1 - Math.exp(-abs / 90))
}

/**
 * Extracts signed box-step wheel delta (+ = next/right, - = prev/left).
 * Horizontal wheel/trackpad always steps; vertical wheel steps when at the corresponding vertical scroll edge.
 */
export const getBoxWheelDelta = (deltaX: number, deltaY: number, atTopEdge: boolean, atBottomEdge: boolean): number => {
  if (deltaX !== 0 && Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX
  }
  if (deltaY > 0 && atBottomEdge) {
    return deltaY
  }
  if (deltaY < 0 && atTopEdge) {
    return deltaY
  }
  return 0
}

/** Returns grid dimensions [rows, cols] for GSAP 2D grid stagger */
export const getBoxGridShape = (itemCount: number, layoutType: 'default' | 'mini'): [number, number] => {
  const cols = layoutType === 'mini' ? 6 : 4
  const rows = Math.max(1, Math.ceil(itemCount / cols))
  return [rows, cols]
}
