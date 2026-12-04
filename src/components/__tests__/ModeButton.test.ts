import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, test } from 'vitest'
import ModeButton from '@/components/ModeButton.vue'
import { TEXTES } from '@/i18n/textes'

beforeEach(() => setActivePinia(createPinia()))

/*
 * L'astre, choisi le 5 décembre 2026 — « part sur un picto dark/light plutôt
 * qu'un œil ». Il montre **ce que le clic donne** : le soleil quand on est
 * dans la nuit, la lune quand on est dans le jour. L'œil, lui, ne prenait pas
 * parti ; le demi-disque de contraste a été regardé puis écarté.
 */

/** Le croissant : un disque de 7 mordu par un disque de 6,2. */
const LUNE = 'A6.2 6.2'
/** Le soleil a un cercle et ses huit rais. */
const SOLEIL = '<circle'

test('dans la nuit, il montre le soleil — ce que le clic donne', () => {
  const html = mount(ModeButton, { props: { mode: 'nuit' } }).html()
  expect(html).toContain(SOLEIL)
  expect(html).not.toContain(LUNE)
})

test('dans le jour, il montre la lune', () => {
  const html = mount(ModeButton, { props: { mode: 'jour' } }).html()
  expect(html).toContain(LUNE)
  expect(html).not.toContain(SOLEIL)
})

test('un clic demande le jour quand on est de nuit', async () => {
  const w = mount(ModeButton, { props: { mode: 'nuit' } })
  await w.get('button').trigger('click')
  expect(w.emitted('change')?.[0]).toEqual(['jour'])
})

test('un clic demande la nuit quand on est de jour', async () => {
  const w = mount(ModeButton, { props: { mode: 'jour' } })
  await w.get('button').trigger('click')
  expect(w.emitted('change')?.[0]).toEqual(['nuit'])
})

test('il annonce ce qu’il fait aux lecteurs d’écran', () => {
  const w = mount(ModeButton)
  expect(w.get('button').attributes('aria-label')).toBe(TEXTES.fr.commandes.mode)
  // Le libellé n'a pas changé en changeant de dessin : il était déjà sans
  // direction, et il convient toujours.
  expect(TEXTES.fr.commandes.mode).toBe('Basculer entre le jour et la nuit')
  expect(TEXTES.en.commandes.mode).toBe('Switch between day and night')
})

test('c’est un bouton, pas une image cliquable', () => {
  expect(mount(ModeButton).find('button').exists()).toBe(true)
})

/*
 * La grammaire que l'œil avait posée, et que les deux dessins gardent : une
 * boîte de 24, un trait de 1,25, un intérieur à `fill-opacity` faible plutôt
 * que rempli d'une couleur fixe — sans quoi le dessin disparaît sur la nuit
 * encre et tranche sur le papier du jour.
 */
test('le dessin garde la grammaire de l’œil', () => {
  const html = mount(ModeButton, { props: { mode: 'nuit' } }).html()
  expect(html).toContain('viewBox="0 0 24 24"')
  expect(html).toContain('stroke-width="1.25"')
  expect(html).toContain('fill-opacity="0.18"')
})

test('vingt pixels de dessin, et non vingt-quatre', () => {
  // Regardé le 5 décembre : à 24, les pictos étaient les plus grosses choses
  // de la bande sombre et tiraient l'œil plus que sa signature.
  const html = mount(ModeButton, { props: { mode: 'nuit' } }).html()
  expect(html).toContain('width="20"')
  expect(html).toContain('height="20"')
})
