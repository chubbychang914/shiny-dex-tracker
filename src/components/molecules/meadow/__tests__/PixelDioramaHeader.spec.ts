import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'

describe('PixelDioramaHeader', () => {
  it('renders the compact box-jump button by default', async () => {
    const wrapper = mount(PixelDioramaHeader, { props: { title: 'Box 1' } })
    const button = wrapper.find('.diorama-trigger')

    expect(button.exists()).toBe(true)
    expect(button.attributes('aria-label')).toContain('Box 1')

    await button.trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.find('.diorama-hero__subtitle').exists()).toBe(false)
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
