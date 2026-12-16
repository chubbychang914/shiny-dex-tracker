import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildRoomDiorama, buildRoomSetPieces, ROOM_GAME_GROUPS, WINDOW_LEDGE_BOX } from '@/utils/gameRoomDioramas'
import { disposeObjectTree } from '@/utils/meadowScene'
import { createToonGradientMap, createTreeTextureSet } from '@/utils/pokemonCenterTexture'

const overlapsBox = (
  a: THREE.Box3,
  b: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
): boolean =>
  a.max.x > b.minX && a.min.x < b.maxX && a.max.y > b.minY && a.min.y < b.maxY && a.max.z > b.minZ && a.min.z < b.maxZ

describe('gameRoomDioramas', () => {
  it('keeps every cubicle set piece clear of the window ledge', () => {
    const gradientMap = createToonGradientMap()
    const textures = createTreeTextureSet('dark')

    try {
      for (const groupName of ROOM_GAME_GROUPS) {
        const setPieces = buildRoomSetPieces(groupName, gradientMap, textures, 'dark')
        setPieces.updateMatrixWorld(true)

        const meshBox = new THREE.Box3()
        let meshCount = 0
        setPieces.traverse((object) => {
          const mesh = object as THREE.Mesh
          if (!mesh.isMesh) return
          meshCount += 1
          meshBox.setFromObject(mesh)
          expect(overlapsBox(meshBox, WINDOW_LEDGE_BOX), `${groupName} mesh overlaps window ledge`).toBe(false)
        })

        expect(meshCount).toBeGreaterThan(0)
        disposeObjectTree(setPieces)
      }
    } finally {
      gradientMap.dispose()
      textures.dispose()
    }
  })

  it('builds complete dioramas cleanly for all 6 games', () => {
    const gradientMap = createToonGradientMap()
    const textures = createTreeTextureSet('dark')
    const sharedGrass = new THREE.CanvasTexture(document.createElement('canvas'))

    try {
      for (const groupName of ROOM_GAME_GROUPS) {
        const diorama = buildRoomDiorama(groupName, gradientMap, textures, 'dark', 1, () => true, sharedGrass)
        diorama.sign.draw(groupName)
        expect(diorama.group.children.length).toBeGreaterThan(0)
        disposeObjectTree(diorama.group)
      }
    } finally {
      sharedGrass.dispose()
      gradientMap.dispose()
      textures.dispose()
    }
  })
})
