import { describe, expect, test } from 'vitest'
import { DT_MAX, HorlogeDistance } from '@/son/distance'

/*
 * Le son n'a pas d'horloge à lui : il intègre la vitesse que la scène émet, et
 * ses joints de rail tombent donc à la distance, comme les roues avancent et
 * comme le massif tourne (CONCEPT §6). C'est tout ce que ce module fait, et
 * c'est ce qui se teste sans oreilles.
 */
describe('l’horloge de la distance', () => {
  const regle = { pas: 0.25, ecart: 0.275 }

  test('à pleine vitesse, un joint tous les 0,25 de distance', () => {
    const h = new HorlogeDistance(regle)
    expect(h.avancer(1, 0.1)).toEqual([]) // 0,1 de distance : pas encore
    expect(h.avancer(1, 0.1)).toEqual([]) // 0,2 : toujours pas
    expect(h.avancer(1, 0.1)).toHaveLength(2) // 0,3 : le joint, et ses deux essieux
  })

  test('les coups vont par paires, séparées de `ecart`', () => {
    const h = new HorlogeDistance(regle)
    h.avancer(1, 0.1)
    h.avancer(1, 0.1)
    const coups = h.avancer(1, 0.1)
    expect(coups).toHaveLength(2)
    expect(coups[1] - coups[0]).toBeCloseTo(0.275, 6)
  })

  test('à l’arrêt, aucun coup, même au bout de dix secondes', () => {
    const h = new HorlogeDistance(regle)
    for (let i = 0; i < 100; i++) expect(h.avancer(0, 0.1)).toEqual([])
  })

  // Review Focus 5 : un onglet laissé derrière revient avec un `dt` énorme. Sans
  // borne, dix minutes d'absence lâcheraient des milliers de coups d'un seul coup.
  test('un dt de dix minutes ne lâche pas de salve', () => {
    const enorme = new HorlogeDistance(regle).avancer(1, 600)
    const borne = new HorlogeDistance(regle).avancer(1, DT_MAX)
    expect(enorme).toEqual(borne)
  })

  test('un dt négatif ne fait pas reculer la distance', () => {
    const h = new HorlogeDistance(regle)
    h.avancer(1, 0.1)
    h.avancer(1, -5)
    expect(h.distance).toBeCloseTo(0.1, 6)
  })

  test('un `pas` minuscule est planché à 0,03 : pas de boucle infinie', () => {
    const h = new HorlogeDistance({ pas: 0, ecart: 0.275 })
    expect(h.avancer(1, 0.1).length).toBeLessThanOrEqual(8)
  })
})
