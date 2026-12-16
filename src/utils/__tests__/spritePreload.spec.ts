import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearSpriteImageCache,
  MAX_CACHED_SPRITE_IMAGES,
  preloadSpriteImage,
  preloadSpriteImages
} from '@/utils/spritePreload'

type MockImageRecord = {
  src: string
  crossOrigin: string | null
  decoding: string
  onload: (() => void) | null
  onerror: (() => void) | null
  decode: ReturnType<typeof vi.fn>
}

describe('spritePreload', () => {
  let createdImages: MockImageRecord[] = []
  let OriginalImage: typeof Image
  let decodeShouldReject = false
  let omitDecode = false

  beforeEach(() => {
    clearSpriteImageCache()
    createdImages = []
    decodeShouldReject = false
    omitDecode = false
    OriginalImage = globalThis.Image

    class MockImage {
      src = ''
      crossOrigin: string | null = null
      decoding = ''
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      decode = omitDecode
        ? (undefined as unknown as () => Promise<void>)
        : vi.fn(() => (decodeShouldReject ? Promise.reject(new Error('decode error')) : Promise.resolve()))

      constructor() {
        createdImages.push(this as unknown as MockImageRecord)
      }
    }

    globalThis.Image = MockImage as unknown as typeof Image
  })

  afterEach(() => {
    globalThis.Image = OriginalImage
    clearSpriteImageCache()
    vi.restoreAllMocks()
  })

  it('deduplicates concurrent loads and awaits off-thread image decode', async () => {
    const first = preloadSpriteImage(25, 'default')
    const second = preloadSpriteImage(25, 'default')

    expect(first).toBe(second)
    expect(createdImages).toHaveLength(1)
    expect(createdImages[0]!.crossOrigin).toBe('anonymous')
    expect(createdImages[0]!.decoding).toBe('async')
    expect(createdImages[0]!.src).toContain('/shiny/25.png')

    createdImages[0]!.onload?.()
    const [imgA, imgB] = await Promise.all([first, second])
    expect(imgA).toBe(createdImages[0])
    expect(imgB).toBe(createdImages[0])
    expect(createdImages[0]!.decode).toHaveBeenCalledTimes(1)
  })

  it('resolves gracefully when decode() rejects or is unavailable', async () => {
    decodeShouldReject = true
    const rejected = preloadSpriteImage(1, 'default')
    createdImages[0]!.onload?.()
    await expect(rejected).resolves.toBe(createdImages[0])

    clearSpriteImageCache()
    createdImages = []
    omitDecode = true
    const noDecode = preloadSpriteImage(4, 'home')
    createdImages[0]!.onload?.()
    await expect(noDecode).resolves.toBe(createdImages[0])
  })

  it('falls back to official artwork on error and caches neither when both fail', async () => {
    const promise = preloadSpriteImage(9999, 'home')
    expect(createdImages).toHaveLength(1)
    expect(createdImages[0]!.src).toContain('/other/home/shiny/9999.png')

    // Primary 404 triggers artwork fallback
    createdImages[0]!.onerror?.()
    await Promise.resolve()
    expect(createdImages).toHaveLength(2)
    expect(createdImages[1]!.src).toContain('/other/official-artwork/shiny/9999.png')

    // Fallback succeeds
    createdImages[1]!.onload?.()
    await expect(promise).resolves.toBe(createdImages[1])

    // If both fail, the failed entry is removed so a retry can try again
    clearSpriteImageCache()
    createdImages = []
    const failed = preloadSpriteImage(8888, 'default')
    createdImages[0]!.onerror?.()
    await Promise.resolve()
    createdImages[1]!.onerror?.()
    await expect(failed).resolves.toBeNull()

    const retry = preloadSpriteImage(8888, 'default')
    expect(createdImages).toHaveLength(3)
    createdImages[2]!.onload?.()
    await expect(retry).resolves.toBe(createdImages[2])
  })

  it('evicts the least-recently used entry past MAX_CACHED_SPRITE_IMAGES and preloads batches', async () => {
    const ids = Array.from({ length: MAX_CACHED_SPRITE_IMAGES }, (_, i) => i + 1)
    preloadSpriteImages(ids, 'default')
    expect(createdImages).toHaveLength(MAX_CACHED_SPRITE_IMAGES)
    createdImages.forEach((img) => img.onload?.())

    // Touch id=1 so id=2 becomes the oldest
    await preloadSpriteImage(1, 'default')
    expect(createdImages).toHaveLength(MAX_CACHED_SPRITE_IMAGES)

    // Adding one more evicts id=2
    const extra = preloadSpriteImage(1000, 'default')
    createdImages[createdImages.length - 1]!.onload?.()
    await extra

    // id=1 is still cached; id=2 triggers a new fetch
    const before = createdImages.length
    await preloadSpriteImage(1, 'default')
    expect(createdImages.length).toBe(before)

    void preloadSpriteImage(2, 'default')
    expect(createdImages.length).toBe(before + 1)
  })

  it('caches shiny and normal sprites independently and falls back to normal official artwork', async () => {
    const shinyPromise = preloadSpriteImage(25, 'home', true)
    const normalPromise = preloadSpriteImage(25, 'home', false)

    expect(shinyPromise).not.toBe(normalPromise)
    expect(createdImages).toHaveLength(2)
    expect(createdImages[0]!.src).toContain('/other/home/shiny/25.png')
    expect(createdImages[1]!.src).toMatch(/\/other\/home\/25\.png$/)

    createdImages[0]!.onload?.()
    // Normal home 404 triggers normal official-artwork fallback
    createdImages[1]!.onerror?.()
    await Promise.resolve()
    expect(createdImages).toHaveLength(3)
    expect(createdImages[2]!.src).toMatch(/\/other\/official-artwork\/25\.png$/)

    createdImages[2]!.onload?.()
    await expect(shinyPromise).resolves.toBe(createdImages[0])
    await expect(normalPromise).resolves.toBe(createdImages[2])
  })
})
