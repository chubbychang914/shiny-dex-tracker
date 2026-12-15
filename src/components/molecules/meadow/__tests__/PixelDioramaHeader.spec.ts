import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'

describe('PixelDioramaHeader', () => {
  it('renders the box-jump button with caption and emits select on click', async () => {
    const wrapper = mount(PixelDioramaHeader, { props: { title: '#0001–#0030 · 3/30' } })
    const button = wrapper.find('.diorama-trigger')

    expect(button.attributes('aria-label')).toBe('#0001–#0030 · 3/30. Open box jump')
    expect(wrapper.find('.diorama-caption').text()).toBe('#0001–#0030 · 3/30')

    await button.trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('shows a caught progress bar only when the box has entries', async () => {
    const wrapper = mount(PixelDioramaHeader, { props: { title: 'Box', caught: 3, total: 12 } })
    expect(wrapper.find<HTMLElement>('.diorama-progress__fill').element.style.width).toBe('25%')

    await wrapper.setProps({ total: 0 })
    expect(wrapper.find('.diorama-progress').exists()).toBe(false)
  })

  it('marks the progress bar complete only when every entry in the box is caught', async () => {
    const wrapper = mount(PixelDioramaHeader, { props: { title: 'Box', caught: 11, total: 12 } })
    expect(wrapper.find('.diorama-progress').classes()).not.toContain('diorama-progress--complete')

    await wrapper.setProps({ caught: 12 })
    expect(wrapper.find('.diorama-progress').classes()).toContain('diorama-progress--complete')
  })

  it('renders the static hero caption for variant="hero" while interactive still defaults to true', () => {
    const wrapper = mount(PixelDioramaHeader, {
      props: { variant: 'hero', title: 'Bulbasaur', subtitle: '#0001 · Kanto' }
    })

    expect(wrapper.find('.diorama-trigger').exists()).toBe(false)
    expect(wrapper.find('.diorama-hero__title').text()).toBe('Bulbasaur')
    expect(wrapper.find('.diorama-hero__subtitle').text()).toBe('#0001 · Kanto')
  })
})
