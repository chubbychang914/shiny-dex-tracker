import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { DexGroup, PokemonEntry } from '@/types'

export type InspectOriginRect = { x: number; y: number; width: number; height: number }

export type InspectTarget = {
  entry: PokemonEntry
  dexGroup: DexGroup
  /** The dex it was opened from, for its dex number */
  pokedexName: string
  /** The tile's sprite box on screen: the 3D view starts (and lands) exactly there */
  originRect: InspectOriginRect | null
  /** The tile to focus again after closing */
  returnFocus: HTMLElement | null
}

/** The Pokémon open in the long-press 3D inspect view (App.vue mounts it while set) */
export const usePokemonInspectStore = defineStore('pokemonInspect', () => {
  const target = shallowRef<InspectTarget | null>(null)
  const isOpen = computed(() => target.value !== null)

  const open = (next: InspectTarget) => {
    target.value = next
  }

  const close = () => {
    const focusEl = target.value?.returnFocus
    target.value = null
    if (focusEl?.isConnected) focusEl.focus({ preventScroll: true })
  }

  return { target, isOpen, open, close }
})
