import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AppearanceSettings from '@/components/organisms/settings/AppearanceSettings.vue'
import DataStorageSettings from '@/components/organisms/settings/DataStorageSettings.vue'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { GAME_GROUP_LIST } from '@/constants/referenceData'

describe('Settings controls', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('toggles showShinySprites via the Sprite colors segmented control in AppearanceSettings', async () => {
    const prefsStore = useUserPreferencesStore()
    const wrapper = mount(AppearanceSettings)

    const radios = wrapper.findAll('[role="radio"]')
    const shinyBtn = radios.find((btn) => btn.text() === 'Shiny')!
    const normalBtn = radios.find((btn) => btn.text() === 'Normal')!

    expect(shinyBtn.attributes('aria-checked')).toBe('true')
    expect(normalBtn.attributes('aria-checked')).toBe('false')

    await normalBtn.trigger('click')
    expect(prefsStore.showShinySprites).toBe(false)
    expect(shinyBtn.attributes('aria-checked')).toBe('false')
    expect(normalBtn.attributes('aria-checked')).toBe('true')

    await shinyBtn.trigger('click')
    expect(prefsStore.showShinySprites).toBe(true)
  })

  it('renders the labeled reset-dex select with all Pokédex groups and updates selection', async () => {
    const wrapper = mount(DataStorageSettings)

    const label = wrapper.find('label[for="reset-dex-group"]')
    const select = wrapper.find<HTMLSelectElement>('select#reset-dex-group')

    expect(label.exists()).toBe(true)
    expect(select.exists()).toBe(true)
    expect(wrapper.find('.danger-zone__select-icon').exists()).toBe(true)

    const options = select.findAll('option')
    expect(options).toHaveLength(1 + GAME_GROUP_LIST.length)
    expect(select.element.value).toBe('national')

    await select.setValue('bdsp')
    expect(select.element.value).toBe('bdsp')
  })
})
