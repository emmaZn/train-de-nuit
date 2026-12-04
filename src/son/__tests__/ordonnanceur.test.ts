import { describe, expect, test } from 'vitest'
import { FONDU, pasDeBoucle, prochainsDeparts } from '@/son/ordonnanceur'

/*
 * Deux pièges mesurés le 4 décembre (spec §7, pièges 2 et 3).
 *
 * Un MP3 décodé porte le silence que l'encodeur ajoute : en boucle sèche, un
 * trou puis une reprise franche toutes les deux minutes. Deux passages se
 * croisent donc sur `FONDU` — d'où une cadence plus courte que la durée.
 *
 * Et un onglet qui passe derrière voit ses minuteries bridées à une par
 * minute : on regarde chaque seconde et on programme cinq secondes à l'avance
 * sur l'horloge du son, la seule qui ne dérive pas.
 */
describe('l’ordonnanceur de la boucle', () => {
  test('la cadence est la durée moins le fondu', () => {
    expect(pasDeBoucle(120)).toBeCloseTo(120 - FONDU, 6)
  })

  test('un morceau très court garde FONDU + 1 de cadence', () => {
    expect(pasDeBoucle(2)).toBeCloseTo(FONDU + 1, 6)
  })

  test('on programme cinq secondes à l’avance, pas plus', () => {
    expect(prochainsDeparts(0, 0, 10).departs).toEqual([0])
  })

  test('deux appels d’affilée ne reprogramment pas le même passage', () => {
    const premier = prochainsDeparts(0, 0, 10)
    const second = prochainsDeparts(3, premier.suivant, 10)
    expect(second.departs).toEqual([premier.suivant])
    expect(second.departs).not.toContain(0)
  })

  // Le retard est le cas qui compte : programmer dans le passé, l'API le
  // jouerait d'un coup, au milieu du fondu.
  test('un passage attendu dans le passé repart de maintenant', () => {
    const { departs, suivant } = prochainsDeparts(100, 40, 120)
    expect(departs[0]).toBeGreaterThanOrEqual(100)
    expect(suivant).toBeGreaterThan(100)
  })

  test('jamais un départ avant maintenant, même très en retard', () => {
    for (const retard of [1, 60, 600, 36_000]) {
      const { departs } = prochainsDeparts(retard, 0, 120)
      for (const d of departs) expect(d).toBeGreaterThanOrEqual(retard)
    }
  })
})
