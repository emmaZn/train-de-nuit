import { beforeEach, describe, expect, test } from 'vitest'
import { Chaine } from '@/son/chaine'
import { Monde } from '@/son/monde'
import { REGLAGES } from '@/son/reglages'
import { creerFauxContexte } from './faux-audio'
import type { FauxContexte, FauxNoeud } from './faux-audio'

/*
 * Le monde qui s'entend. Le roulement et le vent sont du bruit filtré qui suit
 * la vitesse ; les joints de rail tombent **à la distance**, comme les roues
 * avancent et comme le massif tourne (CONCEPT §6).
 */
describe('les voix du monde', () => {
  let ctx: FauxContexte
  let monde: Monde

  beforeEach(() => {
    ctx = creerFauxContexte()
    const chaine = new Chaine(ctx as unknown as BaseAudioContext, REGLAGES)
    monde = new Monde(chaine, REGLAGES)
  })

  /** Les sources programmées depuis maintenant : c'est ainsi qu'on compte les coups. */
  const programmes = () => ctx.demarrages.filter((d) => d.quand > 0).length

  const image = (vitesse: number, combien = 1) => {
    for (let i = 0; i < combien; i++) {
      ctx.avancer(0.1)
      monde.suivre(vitesse, 0.1)
    }
  }

  test('le roulement monte avec la vitesse', () => {
    monde.suivre(0, 0.1)
    const arret = monde.gainDuRoulement
    monde.suivre(1, 0.1)
    expect(monde.gainDuRoulement).toBeGreaterThan(arret)
  })

  test('le sifflement ne vient qu’avec la vitesse : au ralenti, un grondement seul', () => {
    monde.suivre(0.2, 0.1)
    const lent = monde.gainDuSifflement
    monde.suivre(1, 0.1)
    // En v², un cinquième de la vitesse donne un vingt-cinquième du sifflement.
    expect(lent).toBeLessThan(monde.gainDuSifflement / 10)
  })

  test('le vent et le plancher restent quand le train dort', () => {
    monde.suivre(0, 0.1)
    expect(monde.gainDuVent).toBeGreaterThan(0)
    expect(monde.gainDuPlancher).toBeGreaterThan(0)
  })

  test('les joints tombent à la distance, et s’arrêtent avec le sol', () => {
    image(1, 30)
    const enRoulant = programmes()
    expect(enRoulant).toBeGreaterThan(0)
    image(0, 30)
    expect(programmes()).toBe(enRoulant)
  })

  /*
   * Review Focus 1 — mouvement réduit, ou pas de WebGL : la scène n'anime
   * rien, la vitesse reste 0 pour toujours. Le moteur doit se taire de
   * lui-même du côté du train, et continuer du côté du lieu.
   */
  test('à vitesse nulle pour toujours : du vent, du plancher, aucun joint', () => {
    image(0, 6000) // dix minutes
    expect(programmes()).toBe(0)
    expect(monde.gainDuVent).toBeGreaterThan(0)
    expect(monde.gainDuPlancher).toBeGreaterThan(0)
  })

  /*
   * Spec §6 : ces quatre-là ont été entendus et refusés. Le test est là pour
   * que personne ne les « répare » sans s'en apercevoir.
   */
  test('les quatre sons éteints le restent, quoi qu’il arrive', () => {
    image(1, 40)
    image(0.3, 20) // une décélération : c'est là que le crissement sortirait
    monde.declic(true)
    monde.oiseau()
    expect(monde.gainDuCrissement).toBe(0)
    expect(monde.gainDuBourdon).toBe(0)
  })

  test('le réverbère fait un déclic, allumé comme éteint', () => {
    const avant = ctx.demarrages.length
    monde.declic(true)
    expect(ctx.demarrages.length).toBeGreaterThan(avant)
  })

  test('de l’oiseau, il ne reste que les ailes', () => {
    const avant = ctx.demarrages.length
    monde.oiseau()
    // Cinq battements au départ, sept au retour : douze sources au moins.
    expect(ctx.demarrages.length - avant).toBeGreaterThanOrEqual(12)
  })

  test('tout ce que le monde crée entre dans la chaîne, et nulle part ailleurs', () => {
    image(1, 10)
    monde.declic(true)
    monde.oiseau()
    const sorties = ctx.liaisons.filter((l) => (l.vers as FauxNoeud) === ctx.destination)
    // Seule la chaîne touche la destination : une voix branchée en direct
    // sauterait le limiteur, et c'est précisément ce qu'il est là pour éviter.
    expect(sorties).toHaveLength(1)
  })

  test('régler le vent, les joints ou les ailes ne lève pas', () => {
    for (const cle of ['vent', 'plancher', 'joints', 'pas', 'ecart', 'voix', 'ailes'] as const) {
      expect(() => monde.regler(cle, 0.3)).not.toThrow()
    }
  })

  test('un réglage qui ne le concerne pas le laisse tranquille', () => {
    const avant = ctx.noeuds.length
    monde.regler('musVol', 0.9)
    expect(ctx.noeuds).toHaveLength(avant)
  })
})
