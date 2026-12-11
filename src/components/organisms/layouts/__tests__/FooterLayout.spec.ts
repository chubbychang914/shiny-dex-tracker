import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import FooterLayout from '@/components/organisms/layouts/FooterLayout.vue'

const DummyView = defineComponent({ template: '<div />' })

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: DummyView },
      { path: '/national-dex', component: DummyView },
      { path: '/game-dex', component: DummyView },
      { path: '/game-dex/:pokedexName', component: DummyView },
      { path: '/settings', component: DummyView }
    ]
  })

const mountAt = async (path: string) => {
  const router = makeRouter()
  await router.push(path)
  await router.isReady()
  const wrapper = mount(FooterLayout, { global: { plugins: [router] } })
  return { router, wrapper }
}

describe('FooterLayout', () => {
  it.each([
    ['/', 'Home', 0],
    ['/national-dex', 'National', 1],
    ['/game-dex/paldea', 'Games', 2],
    ['/settings', 'Settings', 3]
  ])('marks %s as the %s tab and moves the droplet to index %i', async (path, label, index) => {
    const { wrapper } = await mountAt(path)

    expect(wrapper.find('[aria-current="page"]').text()).toBe(label)
    expect(wrapper.find('.tabbar').attributes('style')).toContain(`--active-index: ${index}`)
  })

  it('replaces the route with the tapped tab path', async () => {
    const { router, wrapper } = await mountAt('/')

    const settings = wrapper.findAll('.tabbar__item').find((item) => item.text() === 'Settings')
    await settings!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/settings')
    expect(wrapper.find('.tabbar').attributes('style')).toContain('--active-index: 3')
  })
})
