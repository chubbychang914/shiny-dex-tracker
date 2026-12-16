import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import {
  createRoamer,
  createRoamerShadowParts,
  findFootGap,
  revealRoamer,
  stepRoamer,
  stepRoamerAppear
} from '@/utils/meadowScene'
import * as spritePreload from '@/utils/spritePreload'

describe('meadowScene roamers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('hides both sprite and shadow initially and shares geometry + placeholder texture', async () => {
    let resolveImg!: (img: HTMLImageElement | null) => void
    vi.spyOn(spritePreload, 'preloadSpriteImage').mockImplementation(
      () =>
        new Promise<HTMLImageElement | null>((resolve) => {
          resolveImg = resolve
        })
    )

    const parent = new THREE.Group()
    const parts = createRoamerShadowParts(1.5)
    const onTextureReady = vi.fn()

    const roamer = createRoamer(parent, {
      id: 25,
      spriteStyle: 'default',
      size: 1.5,
      phase: 0,
      pickPoint: () => ({ x: 1, z: 2 }),
      shadowParts: parts,
      isAlive: () => true,
      onTextureReady
    })

    expect(roamer.sprite.visible).toBe(false)
    expect(roamer.shadow.visible).toBe(false)
    expect(roamer.appearProgress).toBe(-1)
    expect(roamer.sprite.geometry).toBe(parts.spriteGeometry)
    expect(roamer.sprite.material.map).toBe(parts.placeholderTexture)

    // Walking does nothing while the texture has not arrived yet
    stepRoamer(roamer, 0.05, 1, 0.5, () => ({ x: 0, z: 0 }))
    expect(roamer.appearProgress).toBe(-1)

    const fakeImage = { width: 96, height: 96 } as unknown as HTMLImageElement
    resolveImg(fakeImage)
    await Promise.resolve()
    await Promise.resolve()

    expect(onTextureReady).toHaveBeenCalledTimes(1)
    const [, loadedTexture] = onTextureReady.mock.calls[0]!
    expect(loadedTexture).toBeInstanceOf(THREE.Texture)

    loadedTexture.dispose()
    parts.placeholderTexture.dispose()
    parts.spriteGeometry.dispose()
    parts.geometry.dispose()
    parts.material.dispose()
  })

  it('reveals sprite and shadow together and animates pop-in smoothly unless instant', () => {
    vi.spyOn(spritePreload, 'preloadSpriteImage').mockReturnValue(new Promise(() => {}))
    const parent = new THREE.Group()
    const parts = createRoamerShadowParts(1.5)
    const roamer = createRoamer(parent, {
      id: 1,
      spriteStyle: 'home',
      size: 1.5,
      phase: 0,
      pickPoint: () => ({ x: 0, z: 0 }),
      shadowParts: parts,
      isAlive: () => true
    })

    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    revealRoamer(roamer, tex, false)
    expect(roamer.sprite.visible).toBe(true)
    expect(roamer.shadow.visible).toBe(true)
    expect(roamer.sprite.material.map).toBe(tex)
    expect(roamer.appearProgress).toBe(0)
    expect(roamer.sprite.scale.x).toBeCloseTo(0.01)

    stepRoamerAppear(roamer, 0.14)
    expect(roamer.appearProgress).toBeCloseTo(0.5)
    expect(roamer.sprite.scale.x).toBeGreaterThan(0.5)
    expect(roamer.shadow.scale.x).toBeCloseTo(0.5)

    stepRoamerAppear(roamer, 0.2)
    expect(roamer.appearProgress).toBe(1)
    expect(roamer.sprite.scale.x).toBe(1)
    expect(roamer.shadow.scale.x).toBe(1)

    // Instant mode (reduced motion) skips directly to full scale
    revealRoamer(roamer, tex, true)
    expect(roamer.appearProgress).toBe(1)
    expect(roamer.sprite.scale.x).toBe(1)
    expect(roamer.shadow.scale.x).toBe(1)

    tex.dispose()
    parts.placeholderTexture.dispose()
    parts.spriteGeometry.dispose()
    parts.geometry.dispose()
    parts.material.dispose()
  })

  it('steers roamers around the inaccessible central mini-circle when minRadius is set', () => {
    vi.spyOn(spritePreload, 'preloadSpriteImage').mockReturnValue(new Promise(() => {}))
    const parent = new THREE.Group()
    const parts = createRoamerShadowParts(1.5)
    const minRadius = 3.5

    for (const [start, goal] of [
      [
        { x: -4, z: 0 },
        { x: 4, z: 0 }
      ],
      [
        { x: -3.5, z: 0 },
        { x: 3.5, z: 0.2 }
      ]
    ] as const) {
      const roamer = createRoamer(parent, {
        id: 25,
        spriteStyle: 'default',
        size: 1.5,
        phase: 0.4,
        pickPoint: () => start,
        shadowParts: parts,
        isAlive: () => true
      })
      const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
      revealRoamer(roamer, tex, true)
      roamer.restSeconds = 0
      roamer.position.set(start.x, 0, start.z)
      roamer.goal.set(goal.x, 0, goal.z)

      let reached = false
      for (let i = 0; i < 600; i++) {
        stepRoamer(roamer, 0.05, i * 0.05, 0.65, () => goal, minRadius)
        const radius = Math.hypot(roamer.position.x, roamer.position.z)
        expect(radius).toBeGreaterThanOrEqual(minRadius - 1e-6)
        if (Math.hypot(roamer.position.x - goal.x, roamer.position.z - goal.z) < 0.1) {
          reached = true
          break
        }
      }
      expect(reached).toBe(true)
      tex.dispose()
    }

    parts.placeholderTexture.dispose()
    parts.spriteGeometry.dispose()
    parts.geometry.dispose()
    parts.material.dispose()
  })
})

describe('findFootGap', () => {
  const image = (size: number, opaqueRows: number[]) => {
    const rgba = new Uint8ClampedArray(size * size * 4)
    opaqueRows.forEach((row) => rgba.fill(255, row * size * 4, (row + 1) * size * 4))
    return rgba
  }

  it('measures the empty rows under the lowest visible pixel', () => {
    expect(findFootGap(image(10, [2, 7]), 10, 10)).toBeCloseTo(0.2)
    expect(findFootGap(image(10, [9]), 10, 10)).toBe(0)
  })

  it('treats a blank image as having no gap', () => {
    expect(findFootGap(image(10, []), 10, 10)).toBe(0)
  })
})
