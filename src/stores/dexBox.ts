import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { BoxSummaryItem } from '@/types'

export const useDexBoxStore = defineStore('dexBox', () => {
  // ******************************
  // STATE
  // ******************************
  const activeBoxByDex = ref<Record<string, number>>({})
  const jumpDexName = ref<string>('national')
  const jumpBoxes = shallowRef<readonly BoxSummaryItem[]>([])
  const jumpRequestId = ref(0)
  const pendingJump = ref<{ dexName: string; index: number } | null>(null)

  // ******************************
  // GETTERS & ACTIONS
  // ******************************
  const getBoxIndex = (dexName: string): number => {
    return activeBoxByDex.value[dexName] ?? 0
  }

  const setBoxIndex = (dexName: string, index: number, totalBoxes?: number) => {
    const safeMin = Math.max(0, Math.floor(index))
    const clamped = typeof totalBoxes === 'number' ? Math.min(Math.max(0, totalBoxes - 1), safeMin) : safeMin
    activeBoxByDex.value = {
      ...activeBoxByDex.value,
      [dexName]: clamped
    }
  }

  const setJumpContext = (dexName: string, boxes: readonly BoxSummaryItem[]) => {
    jumpDexName.value = dexName
    jumpBoxes.value = boxes
  }

  const requestBoxJump = (dexName: string, index: number, totalBoxes?: number) => {
    const safeMin = Math.max(0, Math.floor(index))
    const clamped = typeof totalBoxes === 'number' ? Math.min(Math.max(0, totalBoxes - 1), safeMin) : safeMin
    pendingJump.value = { dexName, index: clamped }
    jumpRequestId.value += 1
  }

  const clearPendingJump = () => {
    pendingJump.value = null
  }

  return {
    activeBoxByDex,
    jumpDexName,
    jumpBoxes,
    jumpRequestId,
    pendingJump,
    getBoxIndex,
    setBoxIndex,
    setJumpContext,
    requestBoxJump,
    clearPendingJump
  }
})
