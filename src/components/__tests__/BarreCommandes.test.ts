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

  /*
   * 24 px et non `--marge-ecran` (40) : « on peut descendre un peu la barre
   * sur téléphone ? », le 5 décembre 2026, les deux hauteurs regardées sur la
   * scène. La marge d'écran est ce que le **texte** respecte — « ici », le
   * formulaire, le bord droit de la voie. La pilule n'est pas du texte posé
   * dans la page : elle flotte au-dessus du dessin, donc elle se range plus
   * près du bord, comme une barre d'application.
   *
   * 14 px a été rendu aussi : la pilule touchait presque le bord.
   */
  test('centrée, au bas de l’écran, 18 px entre les marques', async () => {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    expect(css).toMatch(/position:\s*fixed/)
    expect(css).toMatch(/left:\s*50%/)
    expect(css).toMatch(/bottom:\s*24px/)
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
  /** Les déclarations de `.barre`, commentaires ôtés. */
  async function surTelephone(): Promise<string> {
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    const regles = css.replace(/\/\*[\s\S]*?\*\//g, '')
    return /\.barre \{([^}]*)\}/.exec(regles)?.[1] ?? ''
  }

  /*
   * « Ça devrait être plus "UI web" » — le 5 décembre 2026, après qu'un
   * premier cadre à angles droits eut été posé et regardé. La pilule est ce
   * qu'elle a choisi sur trois essais rendus sur la scène du téléphone.
   *
   * C'est la seule chose du site qui ne suive pas la règle des angles droits,
   * et c'est voulu : la barre n'appartient pas au dessin, elle flotte
   * par-dessus. Ce qui l'autorise à avoir la forme d'un objet d'écran.
   */
  test('sur téléphone, c’est une pilule : elle flotte au-dessus du dessin', async () => {
    const barre = await surTelephone()
    expect(barre).toMatch(/border-radius:\s*999px/)
    expect(barre).toMatch(/border:\s*1px solid/)
  })

  /*
   * Le verre : le grain passe au travers, flou. C'est lui qui fait la pilule
   * un objet posé sur la scène plutôt qu'un trou découpé dedans — un fond
   * plein, à cet endroit, efface la terre qu'elle traverse.
   *
   * Les deux valeurs sont tirées des **jetons** et non écrites en dur : le
   * mode jour est une inversion exacte, et une couleur à elle ne tournerait
   * pas avec lui.
   */
  test('le verre est bâti sur les jetons, donc il s’inverse au jour', async () => {
    const barre = await surTelephone()
    expect(barre).toMatch(/background:\s*color-mix\(in srgb, var\(--fond\)/)
    expect(barre).toMatch(/border:\s*1px solid color-mix\(in srgb, var\(--trait\)/)
  })

  /*
   * Safari n'a l'écriture courte que depuis la 18, et ce bouton-ci est
   * d'abord celui du téléphone. Le dépôt préfixe à la main (`VoletTexte`) :
   * il n'y a pas d'autoprefixer dans la chaîne.
   */
  test('le flou est préfixé : sans ça, pas de verre sur iPhone', async () => {
    const barre = await surTelephone()
    expect(barre).toMatch(/-webkit-backdrop-filter:\s*blur\(/)
    expect(barre).toMatch(/\n\s*backdrop-filter:\s*blur\(/)
  })

  /*
   * Sur grand écran, tout cela doit **partir**, et pas seulement le trait :
   * un rayon ou un flou oubliés laisseraient la pilule dans le coin haut
   * droit, où il n'y a plus de barre mais une rangée de repères.
   */
  test('sur grand écran, la pilule disparaît tout entière', async () => {
    const media = await surGrandEcran()
    expect(media).toMatch(/border:\s*0/)
    expect(media).toMatch(/background:\s*none/)
    expect(media).toMatch(/padding:\s*0/)
    expect(media).toMatch(/border-radius:\s*0/)
    expect(media).toMatch(/-webkit-backdrop-filter:\s*none/)
    expect(media).toMatch(/\n\s*backdrop-filter:\s*none/)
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
    // Et la barre est restée où elle était : au bas de l'écran.
    const css = (await import('@/components/BarreCommandes.vue?raw')).default
    expect(css).toMatch(/bottom:\s*24px/)
  })
})
