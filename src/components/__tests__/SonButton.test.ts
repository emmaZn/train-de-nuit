import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, test } from 'vitest'
import SonButton from '@/components/SonButton.vue'
import { TEXTES } from '@/i18n/textes'

beforeEach(() => setActivePinia(createPinia()))

/*
 * Le haut-parleur, choisi le 5 décembre 2026 — « part sur un vrai picto de
 * son ». Son état **est** le dessin : le cône seul quand c'est éteint, le cône
 * et ses deux ondes quand c'est ouvert. Rien n'est barré par-dessus : la chose
 * se met à sonner, c'est tout.
 */

test('éteint, le haut-parleur n’a pas d’ondes', () => {
  const w = mount(SonButton, { props: { ouvert: false } })
  // Le cône, rempli puis tracé : deux chemins, et pas un de plus.
  expect(w.findAll('path')).toHaveLength(2)
  expect(w.get('button').attributes('aria-pressed')).toBe('false')
})

test('ouvert, il en a deux', () => {
  const w = mount(SonButton, { props: { ouvert: true } })
  expect(w.findAll('path')).toHaveLength(4)
  expect(w.get('button').attributes('aria-pressed')).toBe('true')
})

test('un clic demande la bascule', async () => {
  const w = mount(SonButton, { props: { ouvert: false } })
  await w.get('button').trigger('click')
  expect(w.emitted('basculer')).toHaveLength(1)
})

test('il annonce ce qu’il fait aux lecteurs d’écran', () => {
  const w = mount(SonButton, { props: { ouvert: false } })
  expect(w.get('button').attributes('aria-label')).toBe(TEXTES.fr.commandes.son)
  // Un libellé sans direction, comme celui du jour/nuit : c'est `aria-pressed`
  // qui dit où l'on en est, pas le texte.
  expect(TEXTES.fr.commandes.son).toBe('Ouvrir ou couper le son')
  expect(TEXTES.en.commandes.son).toBe('Turn the sound on or off')
})

test('c’est un bouton, pas une image cliquable', () => {
  expect(mount(SonButton, { props: { ouvert: false } }).find('button').exists()).toBe(true)
})

/*
 * WCAG 1.4.2, niveau A : au-delà de trois secondes, la page elle-même doit
 * permettre de couper le son. Le mute d'onglet du navigateur ne compte pas, et
 * sur téléphone il n'existe pas. C'est ce bouton, et il n'y en a pas d'autre.
 */
test('ouvert, le même bouton est le moyen d’arrêter', async () => {
  const w = mount(SonButton, { props: { ouvert: true } })
  await w.get('button').trigger('click')
  expect(w.emitted('basculer')).toHaveLength(1)
})

test('le dessin ne porte pas de place : c’est la barre qui la donne', () => {
  const w = mount(SonButton, { props: { ouvert: false } })
  expect(w.get('button').attributes('style') ?? '').not.toContain('position')
})
