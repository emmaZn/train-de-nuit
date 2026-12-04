/**
 * Quand relancer le morceau, pour qu'on n'entende jamais le raccord.
 *
 * Deux pièges, tous deux mesurés le 4 décembre 2026 (spec §7).
 *
 * **Pas de `loop = true`.** Un MP3 décodé porte le silence que l'encodeur
 * ajoute au début et à la fin : en boucle sèche, un trou puis une reprise
 * franche toutes les deux minutes. Deux passages se croisent donc sur
 * `FONDU` secondes — ce qui raccourcit la cadence d'autant.
 *
 * **Pas de minuterie de 115 s.** Un onglet qui passe derrière voit ses
 * minuteries bridées à une par minute : le passage suivant serait arrivé
 * *après* le silence, précisément quand personne ne regarde. On regarde donc
 * chaque seconde et on programme `AVANCE` secondes à l'avance, sur l'horloge
 * du son — la seule qui ne dérive pas.
 */

/** Le croisement de deux passages, en secondes. */
export const FONDU = 2.5

/** Jusqu'où on programme devant soi, en secondes. */
const AVANCE = 5

/** Quand on arrive en retard, on repart de maintenant — avec ce souffle, parce
    qu'un départ exactement à `currentTime` est déjà passé quand il arrive. */
const SOUFFLE = 0.05

/** La cadence : un passage de plus toutes les `duree - FONDU` secondes. Un
    morceau plus court que le fondu garderait de quoi se croiser quand même. */
export function pasDeBoucle(duree: number): number {
  return Math.max(FONDU + 1, duree - FONDU)
}

/**
 * Les départs à programmer, et quand le prochain tombera.
 *
 * `prochain` dans le passé veut dire qu'on a été bridé : on repart de
 * maintenant au lieu de programmer en arrière, ce que l'API jouerait d'un
 * coup, au milieu du fondu.
 */
export function prochainsDeparts(
  maintenant: number,
  prochain: number,
  duree: number,
): { departs: number[]; suivant: number } {
  const pas = pasDeBoucle(duree)
  let suivant = prochain < maintenant ? maintenant + SOUFFLE : prochain

  const departs: number[] = []
  while (suivant < maintenant + AVANCE) {
    departs.push(suivant)
    suivant += pas
  }
  return { departs, suivant }
}
