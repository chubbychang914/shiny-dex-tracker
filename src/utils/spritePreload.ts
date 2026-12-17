import { getPokemonSpriteUrl } from '@/utils/helpers'
import type { SpriteType } from '@/types'

export const MAX_CACHED_SPRITE_IMAGES = 96
export const SPRITE_CACHE_NAME = 'pokemon-sprites'
export const OPAQUE_SPRITE_PURGE_KEY = 'pokedex/sprite-cache-opaque-purged'

const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

const touchLru = (key: string, promise: Promise<HTMLImageElement | null>) => {
  imageCache.delete(key)
  imageCache.set(key, promise)
  if (imageCache.size > MAX_CACHED_SPRITE_IMAGES) {
    const oldest = imageCache.keys().next().value
    if (oldest !== undefined) imageCache.delete(oldest)
  }
}

const loadImageElement = (url: string, lowPriority = false): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    if (lowPriority) {
      ;(img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low'
    }
    img.onload = async () => {
      try {
        await img.decode?.()
      } catch {
        // Certain browsers may reject decode() even though the image loaded
      }
      resolve(img)
    }
    img.onerror = () => resolve(null)
    img.src = url
  })

/**
 * Fetch and decode a Pokémon sprite off the main thread, deduplicating concurrent requests and
 * keeping a bounded LRU cache of decoded images (falls back to official artwork on 404).
 */
export const preloadSpriteImage = (
  id: number,
  style: SpriteType,
  isShiny = true,
  lowPriority = false
): Promise<HTMLImageElement | null> => {
  const key = `${style}:${isShiny ? 'shiny' : 'normal'}:${id}`
  const existing = imageCache.get(key)
  if (existing) {
    touchLru(key, existing)
    return existing
  }

  let pending: Promise<HTMLImageElement | null> | null = null
  pending = (async (): Promise<HTMLImageElement | null> => {
    const img = await loadImageElement(getPokemonSpriteUrl(id, style, isShiny), lowPriority)
    if (img) return img
    if (style !== 'artwork') {
      const fallback = await preloadSpriteImage(id, 'artwork', isShiny, lowPriority)
      if (fallback) return fallback
    }
    if (imageCache.get(key) === pending) {
      imageCache.delete(key)
    }
    return null
  })()

  touchLru(key, pending)
  return pending
}

/** Kick off parallel sprite downloads + decoding for a batch of Pokémon IDs */
export const preloadSpriteImages = (
  ids: readonly number[],
  style: SpriteType,
  isShiny = true,
  lowPriority = false
): void => {
  for (const id of ids) {
    void preloadSpriteImage(id, style, isShiny, lowPriority)
  }
}

export const clearSpriteImageCache = (): void => {
  imageCache.clear()
}

export const purgeOpaqueSpriteCache = async (): Promise<number> => {
  try {
    if (typeof caches === 'undefined' || localStorage.getItem(OPAQUE_SPRITE_PURGE_KEY)) return 0
    let removed = 0
    if (await caches.has(SPRITE_CACHE_NAME)) {
      const cache = await caches.open(SPRITE_CACHE_NAME)
      const requests = await cache.keys()
      await Promise.all(
        requests.map(async (request) => {
          const response = await cache.match(request)
          if (response && (response.type === 'opaque' || response.status === 0) && (await cache.delete(request))) {
            removed++
          }
        })
      )
    }
    localStorage.setItem(OPAQUE_SPRITE_PURGE_KEY, '1')
    return removed
  } catch {
    return 0
  }
}
