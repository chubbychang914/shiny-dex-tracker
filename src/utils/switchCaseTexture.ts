import type { GameCaseVisualMeta, GameGroupMeta } from '@/types'
import { GAME_ICONS } from '@/constants/referenceData'
import { getPokemonSpriteUrl } from '@/utils/helpers'

export type CaseProgressSnapshot = {
  caught: number
  total: number
  percent: number
  dexCount: number
}

export const COVER_CANVAS_WIDTH = 512
export const COVER_CANVAS_HEIGHT = 830
export const SPINE_CANVAS_WIDTH = 96
export const SPINE_CANVAS_HEIGHT = 830

const SWITCH_RED = '#e60012'
const SHINY_GOLD = '#f5c451'

// Cache the in-flight promise (not just the loaded image) so concurrent callers share one request
// and their `.then` callbacks run in call order, which keeps async repaints from landing out of order.
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

/** Load an image safely without rejecting or tainting the canvas */
export const loadImageSafe = (src: string, useCors = false): Promise<HTMLImageElement | null> => {
  if (!src || typeof Image === 'undefined') {
    return Promise.resolve(null)
  }

  const cacheKey = `${useCors ? 'cors:' : 'local:'}${src}`
  const cached = imageCache.get(cacheKey)
  if (cached) {
    return cached
  }

  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    if (useCors) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => {
      // Drop failed loads so a later repaint (e.g. back online) can retry
      imageCache.delete(cacheKey)
      resolve(null)
    }
    img.src = src
  })
  imageCache.set(cacheKey, pending)
  return pending
}

const loadMascotSprite = async (pokemonId: number): Promise<HTMLImageElement | null> => {
  const artworkImg = await loadImageSafe(getPokemonSpriteUrl(pokemonId, 'artwork'), true)
  if (artworkImg) return artworkImg
  return loadImageSafe(getPokemonSpriteUrl(pokemonId, 'home'), true)
}

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

const drawPokeballWatermark = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number
) => {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = Math.max(4, radius * 0.08)

  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()

  const innerR = radius * 0.3
  ctx.beginPath()
  ctx.moveTo(cx - radius, cy)
  ctx.lineTo(cx - innerR, cy)
  ctx.moveTo(cx + innerR, cy)
  ctx.lineTo(cx + radius, cy)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, innerR * 0.45, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const drawSwitchCornerBadge = (ctx: CanvasRenderingContext2D) => {
  ctx.save()
  ctx.fillStyle = SWITCH_RED
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(86, 0)
  ctx.lineTo(86, 84)
  ctx.quadraticCurveTo(86, 102, 68, 102)
  ctx.lineTo(0, 102)
  ctx.closePath()
  ctx.fill()

  // Minimalist Joy-Con pair icon inside the red corner badge
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineWidth = 3.5

  // Left Joy-Con (solid)
  drawRoundedRect(ctx, 22, 24, 18, 48, 8)
  ctx.fill()
  ctx.fillStyle = SWITCH_RED
  ctx.beginPath()
  ctx.arc(31, 38, 3.5, 0, Math.PI * 2)
  ctx.fill()

  // Right Joy-Con (outlined)
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  drawRoundedRect(ctx, 45, 24, 18, 48, 8)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(54, 56, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const drawSparkles = (ctx: CanvasRenderingContext2D, accentColor: string, isComplete: boolean) => {
  const stars = [
    { x: 92, y: 215, size: 13, color: SHINY_GOLD, alpha: 0.9 },
    { x: 422, y: 248, size: 10, color: '#ffffff', alpha: 0.78 },
    { x: 405, y: 470, size: 12, color: accentColor, alpha: 0.85 },
    { x: 112, y: 490, size: 9, color: '#ffffff', alpha: 0.65 }
  ]

  for (const star of stars) {
    ctx.save()
    ctx.globalAlpha = isComplete ? Math.min(1, star.alpha + 0.1) : star.alpha
    ctx.fillStyle = star.color
    ctx.translate(star.x, star.y)
    ctx.beginPath()
    ctx.moveTo(0, -star.size)
    ctx.quadraticCurveTo(0, 0, star.size, 0)
    ctx.quadraticCurveTo(0, 0, 0, star.size)
    ctx.quadraticCurveTo(0, 0, -star.size, 0)
    ctx.quadraticCurveTo(0, 0, 0, -star.size)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}

const paintFrontCover = (
  canvas: HTMLCanvasElement,
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  iconImages: (HTMLImageElement | null)[],
  mascotImages: (HTMLImageElement | null)[]
) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  const isComplete = progress.percent >= 100
  const activeAccent = isComplete ? SHINY_GOLD : visual.accentColor

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, w * 0.65, h)
  bgGrad.addColorStop(0, visual.gradientStart)
  bgGrad.addColorStop(0.52, visual.gradientMid)
  bgGrad.addColorStop(1, visual.gradientEnd)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  // 2. Soft radial aura behind hero artwork
  const aura = ctx.createRadialGradient(w * 0.52, h * 0.43, 20, w * 0.52, h * 0.43, 240)
  aura.addColorStop(0, visual.glowColor)
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = aura
  ctx.fillRect(0, 0, w, h)

  // 3. Watermark region label & Pokéball
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)'
  ctx.font = '900 78px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(visual.regionWatermark, w / 2, 195)
  ctx.restore()

  drawPokeballWatermark(ctx, w / 2, h * 0.44, 155, activeAccent, 0.16)

  // 4. Flagship shiny sprites
  const validMascots = mascotImages.filter((img): img is HTMLImageElement => Boolean(img))
  if (validMascots.length === 1) {
    const img = validMascots[0]!
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 12
    ctx.drawImage(img, (w - 340) / 2, 185, 340, 340)
    ctx.restore()
  } else if (validMascots.length >= 2) {
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)'
    ctx.shadowBlur = 20
    ctx.shadowOffsetY = 10
    ctx.drawImage(validMascots[0]!, 34, 215, 246, 246)
    ctx.drawImage(validMascots[1]!, 232, 235, 246, 246)
    ctx.restore()
  }

  drawSparkles(ctx, visual.accentColor, isComplete)

  // 5. Switch corner badge
  drawSwitchCornerBadge(ctx)

  // 6. Top-right game icons + 100% completion star pill
  const iconSize = 46
  const iconGap = 10
  let cursorX = w - 24
  for (let i = iconImages.length - 1; i >= 0; i--) {
    const iconImg = iconImages[i]
    cursorX -= iconSize
    ctx.save()
    drawRoundedRect(ctx, cursorX, 24, iconSize, iconSize, 10)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.lineWidth = 2
    ctx.stroke()
    if (iconImg) {
      ctx.clip()
      ctx.drawImage(iconImg, cursorX + 4, 28, iconSize - 8, iconSize - 8)
    }
    ctx.restore()
    cursorX -= iconGap
  }

  if (isComplete) {
    ctx.save()
    drawRoundedRect(ctx, cursorX - 78, 30, 74, 34, 17)
    ctx.fillStyle = SHINY_GOLD
    ctx.fill()
    ctx.fillStyle = '#121318'
    ctx.font = '800 18px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('★ 100%', cursorX - 41, 48)
    ctx.restore()
  }

  // 7. Dark bottom gradient scrim for sharp typography
  const scrim = ctx.createLinearGradient(0, h * 0.56, 0, h)
  scrim.addColorStop(0, 'rgba(0, 0, 0, 0)')
  scrim.addColorStop(0.45, 'rgba(8, 9, 13, 0.72)')
  scrim.addColorStop(1, 'rgba(8, 9, 13, 0.94)')
  ctx.fillStyle = scrim
  ctx.fillRect(0, h * 0.56, w, h * 0.44)

  // 8. Title, subtitle & progress bar
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
  ctx.font = '600 22px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(visual.subtitle, 28, h - 134)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 40px system-ui, -apple-system, sans-serif'
  ctx.fillText(game.displayName, 28, h - 88)

  // Progress track
  const barX = 28
  const barY = h - 54
  const barW = w - 122
  const barH = 12
  drawRoundedRect(ctx, barX, barY, barW, barH, 6)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
  ctx.fill()

  const clampedPct = Math.max(0, Math.min(100, progress.percent))
  if (clampedPct > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(12, (barW * clampedPct) / 100), barH, 6)
    ctx.fillStyle = activeAccent
    ctx.fill()
  }

  ctx.fillStyle = isComplete ? SHINY_GOLD : '#ffffff'
  ctx.font = '800 24px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${clampedPct}%`, w - 28, barY + barH / 2 + 1)
  ctx.restore()

  // 9. Gold holographic frame accent when complete
  if (isComplete) {
    ctx.save()
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.65)'
    ctx.lineWidth = 6
    ctx.strokeRect(3, 3, w - 6, h - 6)
    ctx.restore()
  }
}

/** Paint or repaint a back-cover canvas with current caught progress */
export const drawBackCoverProgress = (
  canvas: HTMLCanvasElement,
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot
) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  const isComplete = progress.percent >= 100
  const activeAccent = isComplete ? SHINY_GOLD : visual.accentColor

  const bgGrad = ctx.createLinearGradient(0, 0, w, h)
  bgGrad.addColorStop(0, '#181a22')
  bgGrad.addColorStop(1, '#0c0d11')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  // Header bar
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.font = '800 22px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('NINTENDO SWITCH', 28, 48)

  drawRoundedRect(ctx, w - 114, 30, 86, 36, 8)
  ctx.fillStyle = SWITCH_RED
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 18px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('HOME', w - 71, 49)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(28, 86)
  ctx.lineTo(w - 28, 86)
  ctx.stroke()

  // Center watermark & stats
  drawPokeballWatermark(ctx, w / 2, h * 0.4, 128, activeAccent, 0.22)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 32px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(game.displayName, w / 2, h * 0.59)

  ctx.fillStyle = SHINY_GOLD
  ctx.font = '700 26px system-ui, -apple-system, sans-serif'
  ctx.fillText(`★ ${progress.caught} / ${progress.total} Shiny`, w / 2, h * 0.65)

  // Progress bar
  const barX = 48
  const barY = h * 0.71
  const barW = w - 96
  const barH = 14
  drawRoundedRect(ctx, barX, barY, barW, barH, 7)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.fill()

  const clampedPct = Math.max(0, Math.min(100, progress.percent))
  if (clampedPct > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(14, (barW * clampedPct) / 100), barH, 7)
    ctx.fillStyle = activeAccent
    ctx.fill()
  }

  // Footer divider + labels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.beginPath()
  ctx.moveTo(28, h - 86)
  ctx.lineTo(w - 28, h - 86)
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
  ctx.font = '600 20px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'left'
  const dexLabel = progress.dexCount === 1 ? '1 Pokédex' : `${progress.dexCount} Pokédexes`
  ctx.fillText(dexLabel, 28, h - 46)

  ctx.fillStyle = isComplete ? SHINY_GOLD : 'rgba(255, 255, 255, 0.75)'
  ctx.font = '700 20px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(isComplete ? '★ 100% Complete' : `${clampedPct}% Caught`, w - 28, h - 46)
  ctx.restore()
}

const loadCoverImages = (game: GameGroupMeta, visual: GameCaseVisualMeta) => {
  return Promise.all([
    Promise.all(game.gameIconList.map((key) => loadImageSafe(GAME_ICONS[key] ?? '', false))),
    Promise.all(visual.mascotIds.map((id) => loadMascotSprite(id)))
  ])
}

/** Redraw an existing front-cover canvas with updated progress once icons & sprites are available */
export const redrawFrontCoverProgress = (
  canvas: HTMLCanvasElement,
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  onAsyncRedraw?: () => void
) => {
  loadCoverImages(game, visual).then(([icons, mascots]) => {
    paintFrontCover(canvas, game, visual, progress, icons, mascots)
    onAsyncRedraw?.()
  })
}

/** Create and hydrate the Switch front-cover canvas */
export const createFrontCoverCanvas = (
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  onAsyncRedraw?: () => void
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_CANVAS_WIDTH
  canvas.height = COVER_CANVAS_HEIGHT

  // Synchronous immediate paint so cases never appear blank
  paintFrontCover(canvas, game, visual, progress, [], [])

  // Async overlay of local game icons + PokeAPI shiny sprites
  redrawFrontCoverProgress(canvas, game, visual, progress, onAsyncRedraw)

  return canvas
}

/** Create an authentic red Nintendo Switch spine canvas */
export const createSpineCanvas = (visual: GameCaseVisualMeta): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = SPINE_CANVAS_WIDTH
  canvas.height = SPINE_CANVAS_HEIGHT

  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const w = canvas.width
  const h = canvas.height

  const grad = ctx.createLinearGradient(0, 0, w, 0)
  grad.addColorStop(0, '#b2000d')
  grad.addColorStop(0.45, SWITCH_RED)
  grad.addColorStop(0.65, '#ff2637')
  grad.addColorStop(1, '#bd000e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // Top Switch badge text
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.font = '900 22px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SW', w / 2, 42)

  // Vertical spine title
  ctx.translate(w / 2, h / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 25px system-ui, -apple-system, sans-serif'
  ctx.fillText(visual.spineTitle, 0, 0)
  ctx.restore()

  // Bottom minimal emblem
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(w / 2, h - 42, 11, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  return canvas
}

/** Create a Switch back-cover canvas */
export const createBackCoverCanvas = (
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_CANVAS_WIDTH
  canvas.height = COVER_CANVAS_HEIGHT
  drawBackCoverProgress(canvas, game, visual, progress)
  return canvas
}
