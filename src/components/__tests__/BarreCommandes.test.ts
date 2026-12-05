import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { ref } from 'vue'
import BarreCommandes from '@/components/BarreCommandes.vue'
import { SCENE_KEY } from '@/composables/useScene'
import { SEUIL_MOBILE } from '@/scene/layout'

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
  /** Ce que le bloc `@media` du composant contient, et lui seul. */
  async function surGrandEcran(): Promise<string> {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    return /@media \(min-width: 720px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
  }

  test('centrée, au bas de l’écran, 18 px entre les marques', async () => {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    expect(css).toMatch(/position:\s*fixed/)
    expect(css).toMatch(/left:\s*50%/)
    expect(css).toMatch(/bottom:\s*var\(--marge-ecran\)/)
    expect(css).toMatch(/gap:\s*18px/)
  })

  /*
   * Emmanuelle, le 5 décembre 2026 : « peut-être la barre de contrôle que sur
   * mobile ; sur desktop tout reste en haut à côté de la frise ». Un seul
   * composant, deux places — mêmes boîtes, même écart, même ordre.
   */
  test('sur grand écran, elle remonte sur la ligne de la voie, à droite', async () => {
    const media = await surGrandEcran()
    expect(media).toMatch(/right:\s*var\(--marge-ecran\)/)
    // Centrée sur la voie : la moitié des 36 px de la boîte.
    expect(media).toMatch(/top:\s*calc\(var\(--haut-voie\)\s*-\s*18px\)/)
    // Et elle lâche la place du bas : sans ça les deux poses se cumulent.
    expect(media).toMatch(/bottom:\s*auto/)
    expect(media).toMatch(/left:\s*auto/)
    expect(media).toMatch(/transform:\s*none/)
  })

  /*
   * Le seuil du CSS et celui du gabarit doivent tomber sur le **même** pixel.
   * `layout.ts` teste `largeur < SEUIL_MOBILE`, donc 720 est un grand écran :
   * il faut `min-width: 720px`, et non le `max-width: 720px` habituel du
   * dépôt, qui ferait dégager 160 px à la voie pour une barre encore en bas.
   */
  /*
   * « On peut encadrer la barre de contrôle ? Qu'elle ressemble à une vraie
   * barre de contrôle » — le 5 décembre 2026. Un trait et un fond : la
   * grammaire du site n'en a pas d'autre.
   *
   * Le trait est au **fort**, et c'est la scène qui l'a décidé. Au murmure
   * (0,2) il était invisible ; au faible (0,42), le poids des marques qu'il
   * contient, il se lisait sur le fond sombre et se noyait partout où le
   * grain est dense — un cadre qui n'existe que sur trois côtés. La barre se
   * tient sur la terre, là où le grain est le plus blanc : rien d'à demi
   * éteint ne s'y lit.
   */
  test('la barre du téléphone est un objet : un trait, un fond', async () => {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    const regles = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const barre = /\.barre \{([^}]*)\}/.exec(regles)?.[1] ?? ''
    expect(barre).toMatch(/border:\s*1px solid/)
    // Le fond du site, pas une couleur à lui : la barre masque le grain
    // derrière elle comme le corps du train masque la montagne.
    expect(barre).toMatch(/background:\s*var\(--fond\)/)
    // Le trait tient au jeton, et non à un pourcentage qui dériverait de lui.
    expect(barre).toMatch(/var\(--fort\)/)
    // Aucun arrondi : le site n'a que des cercles et des angles droits.
    expect(barre).not.toMatch(/border-radius/)
  })

  test('sur grand écran, le cadre disparaît : c’est une rangée, pas une barre', async () => {
    const media = await surGrandEcran()
    expect(media).toMatch(/border:\s*0/)
    expect(media).toMatch(/background:\s*none/)
    expect(media).toMatch(/padding:\s*0/)
  })

  test('le seuil du CSS est celui du gabarit, au pixel près', async () => {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    // Les commentaires ôtés : celui qui explique le choix nomme l'autre forme,
    // et on cherche ce que le navigateur applique, pas ce qu'on en dit.
    const regles = css.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(regles).toMatch(/@media \(min-width: 720px\)/)
    expect(regles).not.toMatch(/max-width:\s*720px/)
    expect(SEUIL_MOBILE).toBe(720)
  })

  test('aucune commande ne se pose elle-même', async () => {
    for (const nom of ['SonButton', 'ModeButton', 'LangueButton']) {
      const css = (await import(`@/components/${nom}.vue?raw`)).default
      expect(css, nom).not.toMatch(/position:\s*fixed/)
    }
  })
})

/*
 * « A, retirer la signature si nécessaire », le 4 décembre 2026 : elle n'était
 * retirée que sur un écran court. Le 5, elle l'est partout — « enlève la
 * signature je pense ». La barre a donc le bas de l'écran pour elle seule, et
 * c'est ce que ce test tient : plus personne au-dessus d'elle.
 */
describe('la barre a le bas de l’écran pour elle', () => {
  test('il n’y a plus de signature à décaler', async () => {
    const app = (await import('@/App.vue?raw')).default
    expect(app).not.toMatch(/Signature/)
    // Et la barre est restée où elle était : au bas de l'écran, à sa marge.
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    expect(css).toMatch(/bottom:\s*var\(--marge-ecran\)/)
  })
})
