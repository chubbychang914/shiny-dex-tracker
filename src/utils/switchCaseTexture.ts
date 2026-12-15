import type { DexTierTag, GameCaseVisualMeta, GameGroupMeta, SpriteType } from '@/types'
import { SWITCH_LOGO, SWITCH_LOGO_MARK } from '@/constants/referenceData'
import { getPokemonSpriteUrl } from '@/utils/helpers'

export type CaseProgressSnapshot = {
  caught: number
  total: number
  percent: number
  dexCount: number
}

/** One Base / DLC dex chip on a case front */
export type CaseDexProgress = {
  tag: DexTierTag
  name: string
  percent: number
}

/** Everything a game case paints */
export type CaseCoverItem = {
  game: GameGroupMeta
  visual: GameCaseVisualMeta
  progress: CaseProgressSnapshot
  dexes: readonly CaseDexProgress[]
}

export const COVER_CANVAS_WIDTH = 512
export const COVER_CANVAS_HEIGHT = 830
export const SPINE_CANVAS_WIDTH = 96
export const SPINE_CANVAS_HEIGHT = 830

const SWITCH_RED = '#e60012'
export const SHINY_GOLD = '#f5c451'
const SHINY_GOLD_GLOW = 'rgba(245, 196, 81, 0.36)'

type CaseColorSource = { visual: GameCaseVisualMeta; progress: CaseProgressSnapshot }

/** A game case's accent colour: its own accent, or shiny gold once the game is 100% complete */
export const getCaseAccent = (item: CaseColorSource | undefined): string => {
  if (!item || item.progress.percent >= 100) return SHINY_GOLD
  return item.visual.accentColor
}

/** A game case's glow colour, gold once the game is 100% complete */
export const getCaseGlow = (item: CaseColorSource | undefined): string => {
  if (!item || item.progress.percent >= 100) return SHINY_GOLD_GLOW
  return item.visual.glowColor
}

// Cache the in-flight promise (not just the loaded image) so concurrent callers share one request
// and their `.then` callbacks run in call order, which keeps async repaints from landing out of order.
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()
// Images that already finished loading, so repaints can draw them synchronously without a fallback flash
const loadedImages = new Map<string, HTMLImageElement>()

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
    img.onload = () => {
      loadedImages.set(cacheKey, img)
      resolve(img)
    }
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

/** Synchronously read a same-origin image that `loadImageSafe` already finished loading */
const peekLoadedImage = (src: string): HTMLImageElement | null => loadedImages.get(`local:${src}`) ?? null

/**
 * Paint with whatever is already loaded, then load the missing image and paint again.
 * Keeps sync repaints (progress refresh) flicker-free once the image is cached.
 */
const paintWithLocalImage = (
  src: string,
  paint: (img: HTMLImageElement | null) => void,
  onAsyncRedraw?: () => void
) => {
  const ready = peekLoadedImage(src)
  paint(ready)
  if (ready) return
  loadImageSafe(src, false).then((img) => {
    if (!img) return
    paint(img)
    onAsyncRedraw?.()
  })
}

// ******************************
// LEGENDARY SPRITES (follow the user's sprite style)
// ******************************
type CaseSprite =
  | { kind: 'still'; image: HTMLImageElement; pixel: boolean }
  | {
      kind: 'animated'
      frames: ImageBitmap[]
      /** Cumulative end time of each frame in ms, so a frame is found from `time % duration` */
      frameEnds: number[]
      duration: number
      width: number
      height: number
    }

const spriteCache = new Map<string, Promise<CaseSprite | null>>()
const loadedSprites = new Map<string, CaseSprite>()

// Browsers play GIF frame delays under 20 ms at 100 ms; match them
const MIN_GIF_FRAME_MS = 20
const DEFAULT_GIF_FRAME_MS = 100

/**
 * Every frame of an animated sprite; `missing` when the file doesn't exist, or `null` when it can't be decoded here
 * (no `ImageDecoder`), so the caller shows it as a still image instead
 */
const decodeAnimatedSprite = async (url: string): Promise<CaseSprite | 'missing' | null> => {
  if (typeof ImageDecoder === 'undefined' || typeof createImageBitmap === 'undefined') return null
  try {
    const response = await fetch(url)
    if (response.status === 404) return 'missing'
    if (!response.ok) return null
    const type = response.headers.get('content-type') || 'image/gif'
    if (!(await ImageDecoder.isTypeSupported(type))) return null

    const decoder = new ImageDecoder({ data: await response.arrayBuffer(), type })
    try {
      await decoder.tracks.ready
      const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1
      const frames: ImageBitmap[] = []
      const frameEnds: number[] = []
      let elapsed = 0
      for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
        const { image } = await decoder.decode({ frameIndex })
        frames.push(await createImageBitmap(image))
        const frameMs = (image.duration ?? 0) / 1000
        elapsed += frameMs < MIN_GIF_FRAME_MS ? DEFAULT_GIF_FRAME_MS : frameMs
        frameEnds.push(elapsed)
        image.close()
      }
      const first = frames[0]
      if (!first) return null
      return { kind: 'animated', frames, frameEnds, duration: elapsed, width: first.width, height: first.height }
    } finally {
      decoder.close()
    }
  } catch {
    return null
  }
}

const loadCaseSprite = (pokemonId: number, style: SpriteType): Promise<CaseSprite | null> => {
  const url = getPokemonSpriteUrl(pokemonId, style)
  const cached = spriteCache.get(url)
  if (cached) return cached

  const pending = (async (): Promise<CaseSprite | null> => {
    const animated = style === 'showdown' ? await decodeAnimatedSprite(url) : null
    if (animated && animated !== 'missing') return animated
    const image = animated === 'missing' ? null : await loadImageSafe(url, true)
    if (image) return { kind: 'still', image, pixel: style === 'default' || style === 'showdown' }
    // Some Pokémon have no animated sprite (e.g. shiny Miraidon): use the still pixel one
    return style === 'showdown' ? loadCaseSprite(pokemonId, 'default') : null
  })().then((sprite) => {
    if (sprite) {
      loadedSprites.set(url, sprite)
    } else {
      spriteCache.delete(url)
    }
    return sprite
  })
  spriteCache.set(url, pending)
  return pending
}

const peekCaseSprite = (pokemonId: number, style: SpriteType): CaseSprite | null =>
  loadedSprites.get(getPokemonSpriteUrl(pokemonId, style)) ?? null

const getSpriteFrameIndex = (sprite: CaseSprite, timeMs: number): number => {
  if (sprite.kind !== 'animated' || sprite.frames.length < 2 || sprite.duration <= 0) return 0
  const t = timeMs % sprite.duration
  const index = sprite.frameEnds.findIndex((end) => t < end)
  return index < 0 ? 0 : index
}

type SpriteBox = { x: number; y: number; size: number; mirror: boolean }

/** Fit a sprite in its box: pixel styles scale by whole numbers without smoothing so pixels stay square */
const drawSpriteInBox = (ctx: CanvasRenderingContext2D, sprite: CaseSprite, timeMs: number, box: SpriteBox) => {
  const source = sprite.kind === 'animated' ? sprite.frames[getSpriteFrameIndex(sprite, timeMs)] : sprite.image
  const srcW = sprite.kind === 'animated' ? sprite.width : sprite.image.naturalWidth || sprite.image.width
  const srcH = sprite.kind === 'animated' ? sprite.height : sprite.image.naturalHeight || sprite.image.height
  if (!source || !srcW || !srcH) return

  const isPixel = sprite.kind === 'animated' || sprite.pixel
  const fit = box.size / Math.max(srcW, srcH)
  const scale = isPixel ? Math.max(1, Math.round(fit)) : fit
  const drawW = srcW * scale
  const drawH = srcH * scale

  ctx.save()
  ctx.imageSmoothingEnabled = !isPixel
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 10
  ctx.translate(box.x + box.size / 2, box.y + box.size / 2)
  if (box.mirror) ctx.scale(-1, 1)
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH)
  ctx.restore()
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

const drawSparkles = (ctx: CanvasRenderingContext2D, accentColor: string, isComplete: boolean) => {
  const stars = [
    { x: 196, y: 236, size: 13, color: SHINY_GOLD, alpha: 0.9 },
    { x: 470, y: 452, size: 10, color: '#ffffff', alpha: 0.78 },
    { x: 360, y: 560, size: 12, color: accentColor, alpha: 0.85 },
    { x: 116, y: 330, size: 9, color: '#ffffff', alpha: 0.65 }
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

/** Rounded progress bar: a translucent track with an accent fill (always at least a round dot once started) */
const drawProgressBar = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  percent: number,
  fillColor: string,
  trackColor: string
) => {
  const radius = height / 2
  drawRoundedRect(ctx, x, y, width, height, radius)
  ctx.fillStyle = trackColor
  ctx.fill()

  if (percent > 0) {
    drawRoundedRect(ctx, x, y, Math.max(height, (width * percent) / 100), height, radius)
    ctx.fillStyle = fillColor
    ctx.fill()
  }
}

const drawCompletionFrame = (ctx: CanvasRenderingContext2D, w: number, h: number, isComplete: boolean) => {
  if (!isComplete) return
  ctx.save()
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.65)'
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, w - 6, h - 6)
  ctx.restore()
}

// ******************************
// FRONT COVER: accent spine stripe, region title, face-off legendaries, Base / DLC chips
// ******************************
const FRONT_STRIPE_WIDTH = 72
const FRONT_TEXT_X = FRONT_STRIPE_WIDTH + 28
const FRONT_EDGE = 24
const DEX_CHIP_HEIGHT = 46
const DEX_CHIP_GAP = 10
const SUMMARY_BASELINE_OFFSET = 34

/** Two box legendaries face off across the case (top-right, bottom-left mirrored); one sits centered */
const getFaceOffBoxes = (count: number, w: number): SpriteBox[] => {
  if (count >= 2) {
    return [
      { x: w - FRONT_EDGE - 250, y: 176, size: 250, mirror: false },
      { x: FRONT_STRIPE_WIDTH + 12, y: 372, size: 250, mirror: true }
    ]
  }
  const size = 300
  return [{ x: FRONT_STRIPE_WIDTH + (w - FRONT_STRIPE_WIDTH - size) / 2, y: 214, size, mirror: false }]
}

const formatRegionName = (watermark: string) => watermark.charAt(0) + watermark.slice(1).toLowerCase()

/** The subtitle without a leading "Region · " that the region title above already says */
const getSubtitleUnderRegion = (subtitle: string, region: string) => {
  const [first, ...rest] = subtitle.split(' · ')
  return rest.length > 0 && first?.toLowerCase() === region.toLowerCase() ? rest.join(' · ') : subtitle
}

/** Shorten text with an ellipsis until it fits `maxWidth` */
const fitText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
  if (maxWidth <= 0) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}…`
}

const drawFrontStripe = (
  ctx: CanvasRenderingContext2D,
  h: number,
  accent: string,
  title: string,
  logoMark: HTMLImageElement | null
) => {
  ctx.save()
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, FRONT_STRIPE_WIDTH, h)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.fillRect(FRONT_STRIPE_WIDTH - 2, 0, 2, h)

  // Switch red cap with the Joy-Con mark
  ctx.fillStyle = SWITCH_RED
  ctx.fillRect(0, 0, FRONT_STRIPE_WIDTH, FRONT_STRIPE_WIDTH)
  if (logoMark) {
    ctx.drawImage(logoMark, 12, 12, FRONT_STRIPE_WIDTH - 24, FRONT_STRIPE_WIDTH - 24)
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 22px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('SW', FRONT_STRIPE_WIDTH / 2, FRONT_STRIPE_WIDTH / 2)
  }

  // Vertical title, read bottom to top like a spine
  ctx.translate(FRONT_STRIPE_WIDTH / 2, FRONT_STRIPE_WIDTH + (h - FRONT_STRIPE_WIDTH) / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = 'rgba(11, 12, 16, 0.88)'
  ctx.font = '800 26px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(fitText(ctx, title, h - FRONT_STRIPE_WIDTH - 48), 0, 0)
  ctx.restore()
}

/** Base / DLC chips stacked above the overall shiny count; returns the top of the chip block */
const drawDexChips = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dexes: readonly CaseDexProgress[],
  progress: CaseProgressSnapshot,
  accent: string
) => {
  const isComplete = progress.percent >= 100
  const x = FRONT_TEXT_X
  const width = w - x - FRONT_EDGE
  const summaryY = h - SUMMARY_BASELINE_OFFSET
  const chipsTop = summaryY - 44 - dexes.length * (DEX_CHIP_HEIGHT + DEX_CHIP_GAP) + DEX_CHIP_GAP

  ctx.save()
  dexes.forEach((dex, index) => {
    const y = chipsTop + index * (DEX_CHIP_HEIGHT + DEX_CHIP_GAP)
    const midY = y + DEX_CHIP_HEIGHT / 2 + 1
    const pct = Math.max(0, Math.min(100, dex.percent))

    ctx.save()
    drawRoundedRect(ctx, x, y, width, DEX_CHIP_HEIGHT, 12)
    ctx.fillStyle = 'rgba(8, 9, 13, 0.62)'
    ctx.fill()
    ctx.clip()
    if (pct > 0) {
      ctx.globalAlpha = 0.3
      ctx.fillStyle = accent
      ctx.fillRect(x, y, (width * pct) / 100, DEX_CHIP_HEIGHT)
      ctx.globalAlpha = 1
    }
    ctx.restore()

    drawRoundedRect(ctx, x, y, width, DEX_CHIP_HEIGHT, 12)
    ctx.strokeStyle = pct >= 100 ? SHINY_GOLD : 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.font = '800 16px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = accent
    ctx.fillText(dex.tag, x + 14, midY)
    const nameX = x + 14 + ctx.measureText(dex.tag).width + 10

    ctx.textAlign = 'right'
    ctx.font = '800 18px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = pct >= 100 ? SHINY_GOLD : '#ffffff'
    const pctLabel = `${pct}%`
    ctx.fillText(pctLabel, x + width - 14, midY)
    const pctWidth = ctx.measureText(pctLabel).width

    ctx.textAlign = 'left'
    ctx.font = '600 18px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.fillText(fitText(ctx, dex.name, x + width - 14 - pctWidth - 12 - nameX), nameX, midY)
  })

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = '700 20px system-ui, -apple-system, sans-serif'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
  ctx.fillText(`★ ${progress.caught} / ${progress.total} shiny`, x, summaryY)

  ctx.textAlign = 'right'
  ctx.font = '800 26px system-ui, -apple-system, sans-serif'
  ctx.fillStyle = isComplete ? SHINY_GOLD : '#ffffff'
  ctx.fillText(isComplete ? '★ 100%' : `${Math.max(0, progress.percent)}%`, w - FRONT_EDGE, summaryY)
  ctx.restore()

  return chipsTop
}

type FrontCoverState = {
  item: CaseCoverItem
  spriteStyle: SpriteType
  logoMark: HTMLImageElement | null
  sprites: (CaseSprite | null)[]
  /** Animation clock of the last paint, so progress repaints keep the current frame */
  timeMs: number
  frameKey: string
  loadToken: number
}

const frontStates = new WeakMap<HTMLCanvasElement, FrontCoverState>()

const getFrameKey = (state: FrontCoverState, timeMs: number) =>
  state.sprites.map((sprite) => (sprite ? getSpriteFrameIndex(sprite, timeMs) : -1)).join(',')

const paintFrontCover = (canvas: HTMLCanvasElement, state: FrontCoverState) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const { game, visual, progress, dexes } = state.item
  const w = canvas.width
  const h = canvas.height
  const isComplete = progress.percent >= 100
  const accent = isComplete ? SHINY_GOLD : visual.accentColor
  const bodyCenterX = FRONT_STRIPE_WIDTH + (w - FRONT_STRIPE_WIDTH) / 2
  state.frameKey = getFrameKey(state, state.timeMs)

  // 1. Background, aura and Poké Ball watermark
  const bgGrad = ctx.createLinearGradient(0, 0, w * 0.65, h)
  bgGrad.addColorStop(0, visual.gradientStart)
  bgGrad.addColorStop(0.52, visual.gradientMid)
  bgGrad.addColorStop(1, visual.gradientEnd)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  const aura = ctx.createRadialGradient(bodyCenterX, h * 0.44, 20, bodyCenterX, h * 0.44, 250)
  aura.addColorStop(0, visual.glowColor)
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = aura
  ctx.fillRect(0, 0, w, h)

  drawPokeballWatermark(ctx, bodyCenterX, h * 0.46, 150, accent, 0.12)

  // 2. Region title + subtitle
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 60px system-ui, -apple-system, sans-serif'
  const region = formatRegionName(visual.regionWatermark)
  ctx.fillText(region, FRONT_TEXT_X, 118)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.font = '600 22px system-ui, -apple-system, sans-serif'
  const subtitle = getSubtitleUnderRegion(visual.subtitle, region)
  ctx.fillText(fitText(ctx, subtitle, w - FRONT_TEXT_X - FRONT_EDGE), FRONT_TEXT_X, 154)
  ctx.restore()

  // 3. Box legendaries
  const boxes = getFaceOffBoxes(visual.mascotIds.length, w)
  state.sprites.forEach((sprite, index) => {
    const box = boxes[index]
    if (sprite && box) drawSpriteInBox(ctx, sprite, state.timeMs, box)
  })
  drawSparkles(ctx, visual.accentColor, isComplete)

  // 4. Scrim, then Base / DLC chips and the overall count
  const scrimTop = h - SUMMARY_BASELINE_OFFSET - 44 - dexes.length * (DEX_CHIP_HEIGHT + DEX_CHIP_GAP) - 90
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h)
  scrim.addColorStop(0, 'rgba(8, 9, 13, 0)')
  scrim.addColorStop(0.45, 'rgba(8, 9, 13, 0.7)')
  scrim.addColorStop(1, 'rgba(8, 9, 13, 0.92)')
  ctx.fillStyle = scrim
  ctx.fillRect(0, scrimTop, w, h - scrimTop)
  drawDexChips(ctx, w, h, dexes, progress, accent)

  // 5. Accent spine stripe on top, then the gold frame once complete
  drawFrontStripe(ctx, h, accent, visual.spineTitle || game.displayName, state.logoMark)
  drawCompletionFrame(ctx, w, h, isComplete)
}

/** Paint or repaint a back-cover canvas with current caught progress (repaints once the Switch logo loads) */
export const drawBackCoverProgress = (
  canvas: HTMLCanvasElement,
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  onAsyncRedraw?: () => void
) => {
  paintWithLocalImage(SWITCH_LOGO, (logo) => paintBackCover(canvas, game, visual, progress, logo), onAsyncRedraw)
}

const paintBackCover = (
  canvas: HTMLCanvasElement,
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  switchLogo: HTMLImageElement | null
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
  if (switchLogo) {
    ctx.drawImage(switchLogo, 28, 20, 56, 56)
  } else {
    ctx.fillText('NINTENDO SWITCH', 28, 48)
  }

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
  const clampedPct = Math.max(0, Math.min(100, progress.percent))
  drawProgressBar(ctx, barX, barY, barW, barH, clampedPct, activeAccent, 'rgba(255, 255, 255, 0.14)')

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

const peekFrontImages = (state: FrontCoverState) => {
  state.sprites = state.item.visual.mascotIds.map((id) => peekCaseSprite(id, state.spriteStyle))
  state.logoMark = peekLoadedImage(SWITCH_LOGO_MARK)
}

const isFrontReady = (state: FrontCoverState) => Boolean(state.logoMark) && state.sprites.every(Boolean)

const loadFrontImages = (canvas: HTMLCanvasElement, state: FrontCoverState, onAsyncRedraw?: () => void) => {
  const token = ++state.loadToken
  const style = state.spriteStyle
  Promise.all([
    Promise.all(state.item.visual.mascotIds.map((id) => loadCaseSprite(id, style))),
    loadImageSafe(SWITCH_LOGO_MARK, false)
  ]).then(([sprites, logoMark]) => {
    // A newer draw (progress or sprite style change) owns the canvas now
    if (token !== state.loadToken) return
    state.sprites = sprites
    state.logoMark = logoMark
    paintFrontCover(canvas, state)
    onAsyncRedraw?.()
  })
}

/**
 * Paint or repaint a front cover. Legendaries follow `spriteStyle`; anything not cached yet loads and
 * repaints async (`onAsyncRedraw`), otherwise the paint is synchronous.
 */
export const drawFrontCover = (
  canvas: HTMLCanvasElement,
  item: CaseCoverItem,
  spriteStyle: SpriteType,
  onAsyncRedraw?: () => void
) => {
  let state = frontStates.get(canvas)
  if (!state) {
    state = { item, spriteStyle, logoMark: null, sprites: [], timeMs: 0, frameKey: '', loadToken: 0 }
    frontStates.set(canvas, state)
  }
  state.item = item
  state.spriteStyle = spriteStyle
  peekFrontImages(state)
  paintFrontCover(canvas, state)

  if (isFrontReady(state)) {
    state.loadToken += 1
  } else {
    loadFrontImages(canvas, state, onAsyncRedraw)
  }
}

/** Create and hydrate the Switch front-cover canvas */
export const createFrontCoverCanvas = (
  item: CaseCoverItem,
  spriteStyle: SpriteType,
  onAsyncRedraw?: () => void
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_CANVAS_WIDTH
  canvas.height = COVER_CANVAS_HEIGHT
  drawFrontCover(canvas, item, spriteStyle, onAsyncRedraw)
  return canvas
}

/** Step animated legendaries to `timeMs`; true when a new frame was painted and the texture needs an upload */
export const advanceFrontCoverAnimation = (canvas: HTMLCanvasElement, timeMs: number): boolean => {
  const state = frontStates.get(canvas)
  if (!state || !state.sprites.some((sprite) => sprite?.kind === 'animated')) return false
  if (getFrameKey(state, timeMs) === state.frameKey) return false
  state.timeMs = timeMs
  paintFrontCover(canvas, state)
  return true
}

/** Create an authentic red Nintendo Switch spine canvas (repaints once the Switch logo mark loads) */
export const createSpineCanvas = (visual: GameCaseVisualMeta, onAsyncRedraw?: () => void): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = SPINE_CANVAS_WIDTH
  canvas.height = SPINE_CANVAS_HEIGHT
  paintWithLocalImage(SWITCH_LOGO_MARK, (logoMark) => paintSpine(canvas, visual, logoMark), onAsyncRedraw)
  return canvas
}

const paintSpine = (canvas: HTMLCanvasElement, visual: GameCaseVisualMeta, logoMark: HTMLImageElement | null) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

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
  if (logoMark) {
    ctx.drawImage(logoMark, (w - 52) / 2, 16, 52, 52)
  } else {
    ctx.fillText('SW', w / 2, 42)
  }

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
}

/** Create a Switch back-cover canvas */
export const createBackCoverCanvas = (
  game: GameGroupMeta,
  visual: GameCaseVisualMeta,
  progress: CaseProgressSnapshot,
  onAsyncRedraw?: () => void
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_CANVAS_WIDTH
  canvas.height = COVER_CANVAS_HEIGHT
  drawBackCoverProgress(canvas, game, visual, progress, onAsyncRedraw)
  return canvas
}
