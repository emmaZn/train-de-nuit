import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { createAppRouter } from '@/router'

// jsdom n'a pas de WebGL : la scène ne peut pas s'initialiser ici. Ce qu'on
// vérifie, c'est que la couche HTML se monte autour d'elle.
// `SCENE_KEY` vient du vrai module : App.vue la fournit aux gares, et deux
// symboles différents feraient une injection qui ne trouve rien.
vi.mock('@/composables/useScene', async (importOriginal) => {
  const { ref } = await import('vue')
  const reel = await importOriginal<typeof import('@/composables/useScene')>()
  return {
    ...reel,
    useScene: () => ({
      scene: ref(null),
      mode: ref('nuit' as const),
      frame: ref(null),
      rideau: ref(null),
      basculerMode: async () => {},
    }),
  }
})

async function monter() {
  const router = createAppRouter(createMemoryHistory())
  await router.push('/ici')
  await router.isReady()
  return mount(App, { global: { plugins: [createPinia(), router] } })
}

test('App se monte et contient le canvas de la scène', async () => {
  const wrapper = await monter()
  expect(wrapper.find('canvas.scene').exists()).toBe(true)
})

test('App pose l’icône œil par-dessus la scène', async () => {
  const wrapper = await monter()
  expect(wrapper.find('button[aria-label="Basculer entre le jour et la nuit"]').exists()).toBe(true)
})

test('la gare ici affiche sa phrase', async () => {
  const wrapper = await monter()
  expect(wrapper.text()).toContain('Chaque étoile est quelqu’un qui est passé par ici.')
})

/*
 * Emmanuelle, le 5 décembre 2026 : « enlève la signature je pense ». Son nom
 * ne paraît donc plus nulle part sur l'écran — il reste dans le titre de la
 * page, c'est-à-dire dans l'onglet et dans les résultats de recherche. Ce
 * n'est pas un oubli : « pas d'égotrip » (CONCEPT §2), poussé jusqu'au bout.
 */
test('le nom ne paraît plus à l’écran', async () => {
  const wrapper = await monter()
  expect(wrapper.text()).not.toContain('Emmanuelle Zenou')
})

test('App pose la frise des gares par-dessus la scène', async () => {
  const wrapper = await monter()
  expect(wrapper.find('nav.frise').exists()).toBe(true)
  expect(wrapper.get('[data-etat="a-quai"]').attributes('data-gare')).toBe('ici')
})
