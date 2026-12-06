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

/**
 * Le souffle devant chaque départ, en secondes.
 *
 * **Aucun passage ne se pose à moins de ça de maintenant**, et pas seulement
 * ceux qu'on rattrape. `currentTime` est publié à la fin d'une tranche de
 * rendu : le fil audio est toujours un peu plus loin que ce que le fil
 * principal lit, donc un départ posé *pile* sur `currentTime` est déjà passé
 * quand il arrive.
 *
 * Ce que ça coûtait, mesuré dans Chrome 158 le 6 décembre 2026 : Chrome cale
 * alors le début de la courbe de montée sur son propre instant, la valeur
 * posée une milliseconde après la fin du fondu tombe *dans* la courbe, et
 * `setValueAtTime` lève `NotSupportedError`. L'exception remontait dans le
 * `catch` de `charger` — plus un seul passage de toute la visite, en silence,
 * pendant que le monde continuait de sonner. **Quatre fois sur quatre cents**
 * dans une boucle à vide : c'est ce qui a été compté, et rien de plus. Sous la
 * charge d'une scène qui tourne, le fil principal est bousculé plus souvent,
 * donc ce serait davantage — mais ça n'a pas été mesuré.
 *
 * 50 ms, c'est vingt tranches de 128 échantillons à 48 kHz : de quoi couvrir
 * aussi un fil principal qu'on bouscule.
 */
export const SOUFFLE = 0.05

/** La cadence : un passage de plus toutes les `duree - FONDU` secondes. Un
    morceau plus court que le fondu garderait de quoi se croiser quand même. */
export function pasDeBoucle(duree: number): number {
  return Math.max(FONDU + 1, duree - FONDU)
}

/**
 * Les départs à programmer, et quand le prochain tombera.
 *
 * `prochain` trop près de maintenant veut dire l'une de deux choses : on a été
 * bridé et il est dans le passé — programmer en arrière, l'API le jouerait
 * d'un coup, au milieu du fondu — ou c'est le tout premier passage, posé sur
 * l'horloge qu'on vient de lire. Les deux se règlent pareil : le plancher.
 */
export function prochainsDeparts(
  maintenant: number,
  prochain: number,
  duree: number,
): { departs: number[]; suivant: number } {
  const pas = pasDeBoucle(duree)
  const plancher = maintenant + SOUFFLE
  let suivant = prochain < plancher ? plancher : prochain

  const departs: number[] = []
  while (suivant < maintenant + AVANCE) {
    departs.push(suivant)
    suivant += pas
  }
  return { departs, suivant }
}
