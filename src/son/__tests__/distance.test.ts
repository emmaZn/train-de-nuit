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

/*
 * Le panneau de développement règle ces deux nombres pendant que le train
 * roule : c'est ainsi qu'elle a trouvé 0,25 et 0,275, à l'oreille, sur la
 * scène qui tourne. Un curseur qui ne changerait rien serait pire qu'un
 * curseur absent — il mentirait sur ce qu'on entend.
 */
describe('régler l’horloge en cours de route', () => {
  const regle = { pas: 0.25, ecart: 0.275 }

  test('un pas plus court resserre les joints', () => {
    const h = new HorlogeDistance(regle)
    h.regler(0.05, 0.275)
    // 0,1 de distance au pas de 0,05 : deux joints, donc quatre essieux.
    expect(h.avancer(1, 0.1)).toHaveLength(4)
  })

  test('changer le pas ne lâche pas la distance déjà parcourue d’un coup', () => {
    const h = new HorlogeDistance(regle)
    // Deux images : `dt` est planché à `DT_MAX`, une seule de 0,2 n'en
    // avancerait que 0,1.
    h.avancer(1, 0.1)
    h.avancer(1, 0.1) // 0,2 parcouru, aucun joint encore
    h.regler(0.05, 0.275)
    // Le nouveau pas compte **à partir d'ici** : les 0,2 d'avant ne doivent
    // pas ressortir en quatre joints d'un seul coup.
    expect(h.avancer(0, 0.1)).toEqual([])
    expect(h.distance).toBeCloseTo(0.2, 6)
  })

  test('un écart réglé sépare autrement les deux essieux', () => {
    const h = new HorlogeDistance(regle)
    h.regler(0.25, 0.4)
    h.avancer(1, 0.1)
    h.avancer(1, 0.1)
    const coups = h.avancer(1, 0.1)
    expect(coups[1] - coups[0]).toBeCloseTo(0.4, 6)
  })

  /*
   * Trouvé par la revue du 5 décembre 2026, et c'est le défaut que la
   * correction de ce jour-là avait fabriqué : un `<input type=range>` émet
   * `oninput` à chaque pixel de glissement. Si chaque appel recalait le
   * compteur sur la distance parcourue, l'écart n'atteignait jamais le pas et
   * **les joints se taisaient exactement pendant qu'elle les écoutait**.
   */
  test('tirer le curseur ne fait pas taire les joints pendant qu’on l’écoute', () => {
    const h = new HorlogeDistance(regle)
    let coups = 0
    // Dix secondes à pleine vitesse, le curseur tiré à chaque image — un
    // glissement réel en émet au moins autant.
    for (let i = 0; i < 100; i++) {
      h.regler(0.25, 0.275)
      coups += h.avancer(1, 0.1).length
    }
    // Sans curseur : un joint tous les 0,25, soit 40 coups sur 10 de distance.
    expect(coups).toBeGreaterThan(60)
  })

  test('régler l’écart seul ne retarde pas le joint suivant', () => {
    const h = new HorlogeDistance(regle)
    h.avancer(1, 0.1)
    h.avancer(1, 0.1) // 0,2 : le joint est pour la prochaine image
    h.regler(0.25, 0.4) // le pas ne bouge pas, l'écart oui
    expect(h.avancer(1, 0.1)).toHaveLength(2)
  })

  test('le plancher du pas tient aussi quand on le règle', () => {
    const h = new HorlogeDistance(regle)
    h.regler(0.0001, 0.275)
    // Planché à 0,03 : une image de 0,1 de distance donne au plus quatre
    // joints, pas mille.
    expect(h.avancer(1, 0.1).length).toBeLessThanOrEqual(8)
  })
})
