import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { ref } from 'vue'
import BarreCommandes from '@/components/BarreCommandes.vue'
import { SCENE_KEY } from '@/composables/useScene'

/*
 * « Mmh peut-être qu'on pourrait créer une toolbar en bas ? » — le 4 décembre
 * 2026. Trois places ont été rendues sur la scène qui tourne et regardées côte
 * à côte ; elle a choisi A, la barre centrée au bas de l'écran.
 *
 * Ce qu'elle gagne : les commandes **quittent** le coin haut droit au lieu de
 * s'y ajouter, et le haut de l'écran redevient la frise et rien d'autre.
 */
describe('la barre des commandes', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const monter = (props: Record<string, unknown> = {}) =>
    mount(BarreCommandes, {
      props: { mode: 'nuit' as const, son: false, ...props },
      global: { provide: { [SCENE_KEY as symbol]: ref(null) } },
    })

  test('elle porte les trois commandes, dans cet ordre', () => {
    const w = monter()
    const marques = w.findAll('.barre > *').map((e) => e.classes().join(' '))
    expect(marques[0]).toContain('son')
    expect(marques[1]).toContain('mode')
    expect(marques[2]).toContain('langues')
    expect(marques).toHaveLength(3)
  })

  test('le son passe le geste, le jour/nuit passe le mode', async () => {
    const w = monter()
    await w.get('button.son').trigger('click')
    expect(w.emitted('basculerSon')).toHaveLength(1)
    await w.get('button.mode').trigger('click')
    expect(w.emitted('changerMode')?.[0]).toEqual(['jour'])
  })

  test('le haut-parleur montre l’état qu’on lui donne', () => {
    expect(monter({ son: false }).get('button.son').attributes('aria-pressed')).toBe('false')
    expect(monter({ son: true }).get('button.son').attributes('aria-pressed')).toBe('true')
  })
})

/*
 * Le gabarit, mesuré sur la scène le 5 décembre 2026 : la barre est centrée au
 * bas de l'écran, 18 px entre les marques, et sa signature remonte juste
 * au-dessus. Les nombres ne sont pas des préférences — ils tiennent le bloc
 * centré dans la bande sombre sous la voie, à 2,5 px près.
 */
describe('le gabarit de la barre', () => {
  test('centrée, au bas de l’écran, 18 px entre les marques', async () => {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    expect(css).toMatch(/position:\s*fixed/)
    expect(css).toMatch(/left:\s*50%/)
    expect(css).toMatch(/bottom:\s*var\(--marge-ecran\)/)
    expect(css).toMatch(/gap:\s*18px/)
  })

  test('aucune commande ne se pose elle-même', async () => {
    for (const nom of ['SonButton', 'ModeButton', 'LangueButton']) {
      const css = (await import(`@/components/${nom}.vue?raw`)).default
      expect(css, nom).not.toMatch(/position:\s*fixed/)
    }
  })
})

/*
 * « A, retirer la signature si nécessaire » — le 4 décembre. Elle remonte de
 * 50 px pour laisser la place ; et sur un écran court — un téléphone couché
 * fait 390 px de haut — elle était déjà posée à 16 px du bas, exactement là où
 * la barre va. Là, et seulement là, elle s'efface.
 */
describe('la signature laisse la place', () => {
  test('elle remonte au-dessus de la barre', async () => {
    const css = (await import('@/components/Signature.vue?raw')).default
    expect(css).toMatch(/bottom:\s*calc\(var\(--marge-ecran\)\s*\+\s*50px\)/)
  })

  test('sur un écran court, elle s’efface — c’est la barre qui a la place', async () => {
    const css = (await import('@/components/Signature.vue?raw')).default
    const court = css.slice(css.indexOf('@media (max-height: 480px)'))
    expect(court).toMatch(/display:\s*none/)
  })
})
