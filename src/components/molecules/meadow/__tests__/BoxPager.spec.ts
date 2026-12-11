import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BoxPager from '@/components/molecules/meadow/BoxPager.vue'

const mountPager = (props: Partial<InstanceType<typeof BoxPager>['$props']> = {}) =>
  mount(BoxPager, { props: { boxIndex: 0, totalBoxes: 3, ...props } })

describe('BoxPager', () => {
  it('labels the current box and disables the step past each end', async () => {
    const wrapper = mountPager()
    const [prev, next] = wrapper.findAll('.box-pager__step')

    expect(wrapper.find('.box-pager__label').text()).toBe('Box 1 / 3')
    expect(prev!.attributes('disabled')).toBeDefined()
    expect(next!.attributes('disabled')).toBeUndefined()

    await wrapper.setProps({ boxIndex: 2 })
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 3 / 3')
    expect(prev!.attributes('disabled')).toBeUndefined()
    expect(next!.attributes('disabled')).toBeDefined()
  })

  it('emits prev, next and open', async () => {
    const wrapper = mountPager({ boxIndex: 1 })
    const [prev, next] = wrapper.findAll('.box-pager__step')

    await prev!.trigger('click')
    await next!.trigger('click')
    await wrapper.find('.box-pager__label').trigger('click')

    expect(wrapper.emitted('prev')).toHaveLength(1)
    expect(wrapper.emitted('next')).toHaveLength(1)
    expect(wrapper.emitted('open')).toHaveLength(1)
  })

  it('highlights the pulled direction and asks to release when armed', async () => {
    const wrapper = mountPager({ boxIndex: 1, pullDirection: 'next' })
    const [prev, next] = wrapper.findAll('.box-pager__step')

    expect(next!.classes()).toContain('is-pulling')
    expect(prev!.classes()).not.toContain('is-pulling')

    await wrapper.setProps({ armedDirection: 'next' })
    expect(next!.classes()).toContain('is-armed')
    expect(wrapper.find('.box-pager__label').text()).toBe('Release for Box 3')

    await wrapper.setProps({ pullDirection: 'prev', armedDirection: 'prev' })
    expect(prev!.classes()).toContain('is-armed')
    expect(wrapper.find('.box-pager__label').text()).toBe('Release for Box 1')
  })
})
