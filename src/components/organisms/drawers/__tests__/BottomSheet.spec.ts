import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import BottomSheet from '@/components/organisms/drawers/BottomSheet.vue'

describe('BottomSheet', () => {
  it('mounts slot content when opened, sets sheet size, and emits closed on dismiss', async () => {
    const wrapper = mount(BottomSheet, {
      props: {
        modelValue: false,
        size: '72%'
      },
      slots: {
        default: '<div class="test-content">Sheet body</div>'
      }
    })

    expect(wrapper.find('.test-content').exists()).toBe(false)

    await wrapper.setProps({ modelValue: true })
    await nextTick()

    const dialog = wrapper.get('dialog')
    expect(dialog.attributes('style')).toContain('--sheet-size: 72%')
    expect(wrapper.find('.test-content').exists()).toBe(true)

    await dialog.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])

    await wrapper.setProps({ modelValue: false })
    await nextTick()

    expect(wrapper.find('.test-content').exists()).toBe(false)
    expect(wrapper.emitted('closed')).toHaveLength(1)
  })
})
