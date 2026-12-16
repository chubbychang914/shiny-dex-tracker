import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GameDexStats from '@/components/organisms/games/GameDexStats.vue'
import { ALL_POKEDEX_GROUPS, GAME_CARD_VISUALS, GAME_GROUP_LIST } from '@/constants/referenceData'

const svGame = GAME_GROUP_LIST.find((game) => game.group === 'sv')!
const svDexList = ALL_POKEDEX_GROUPS.filter((dex) => dex.group === 'sv')

const baseProps = {
  game: svGame,
  visual: GAME_CARD_VISUALS.sv,
  dexList: svDexList,
  groupProgress: { caught: 10, total: 100, percent: 10 },
  dexProgressMap: {
    paldea: { caught: 10, total: 100 }
  }
}

describe('GameDexStats', () => {
  it('renders close button and emits back on click or downward drag when sheet is true', async () => {
    const wrapper = mount(GameDexStats, {
      props: { ...baseProps, sheet: true }
    })

    const closeBtn = wrapper.find('[aria-label="Close stats"]')
    expect(closeBtn.exists()).toBe(true)

    await closeBtn.trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)

    const bar = wrapper.find('.game-dex-stats__sheet-bar').element
    const fire = (type: string, clientY: number) =>
      bar.dispatchEvent(Object.assign(new MouseEvent(type, { clientY, bubbles: true }), { pointerId: 1 }))
    fire('pointerdown', 100)
    fire('pointermove', 190)
    fire('pointerup', 190)
    expect(wrapper.emitted('back')).toHaveLength(2)
  })

  it('omits the sheet bar and close button when sheet is false', () => {
    const wrapper = mount(GameDexStats, {
      props: { ...baseProps, sheet: false }
    })

    expect(wrapper.find('.game-dex-stats__sheet-bar').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Close stats"]').exists()).toBe(false)
  })
})
