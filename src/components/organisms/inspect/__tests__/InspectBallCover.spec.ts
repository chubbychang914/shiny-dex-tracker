import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

const reducedMotion = vi.hoisted(() => ({ value: false }))

vi.mock('@/utils/helpers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/helpers')>()),
  prefersReducedMotion: () => reducedMotion.value
}))

const mountCover = async (shut: boolean) => {
  const { default: InspectBallCover } = await import('@/components/organisms/inspect/InspectBallCover.vue')
  return mount(InspectBallCover, { props: { shut } })
}

describe('InspectBallCover', () => {
  afterEach(() => {
    reducedMotion.value = false
  })

  it('shuts on mount and reports each slide once its transform transition ends', async () => {
    const wrapper = await mountCover(true)
    await nextTick()
    expect(wrapper.classes()).toContain('is-shut')
    expect(wrapper.emitted('shut')).toBeUndefined()

    const top = wrapper.get('.ball-cover__half--top')
    await top.trigger('transitionend', { propertyName: 'opacity' })
    expect(wrapper.emitted('shut')).toBeUndefined()
    await top.trigger('transitionend', { propertyName: 'transform' })
    expect(wrapper.emitted('shut')).toHaveLength(1)

    await wrapper.setProps({ shut: false })
    expect(wrapper.classes()).not.toContain('is-shut')
    await top.trigger('transitionend', { propertyName: 'transform' })
    expect(wrapper.emitted('opened')).toHaveLength(1)
    expect(wrapper.emitted('shut')).toHaveLength(1)
  })

  it('reports a slide whose transition never ends after a fallback delay', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = await mountCover(true)
      expect(wrapper.emitted('shut')).toBeUndefined()
      vi.advanceTimersByTime(900)
      expect(wrapper.emitted('shut')).toHaveLength(1)
      await wrapper.get('.ball-cover__half--top').trigger('transitionend', { propertyName: 'transform' })
      expect(wrapper.emitted('shut')).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reports at once under reduced motion', async () => {
    reducedMotion.value = true
    const wrapper = await mountCover(true)
    expect(wrapper.emitted('shut')).toHaveLength(1)

    await wrapper.setProps({ shut: false })
    expect(wrapper.emitted('opened')).toHaveLength(1)
  })
})
