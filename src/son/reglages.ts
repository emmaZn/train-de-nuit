/**
 * Les nombres du son, tels qu'elle les a trouvés.
 *
 * Ce ne sont pas des valeurs par défaut : ce sont celles qu'elle a réglées à
 * l'oreille sur la scène qui tourne, entre le 25 novembre et le 4 décembre
 * 2026, avec le panneau de curseurs qui existe encore en développement
 * (`src/son/panneau.ts`), un par nombre ci-dessous. La spec le dit en toutes lettres :
 * **ils font foi** (§6). Un test les tient, parce qu'un nombre sans gardien
 * se fait arrondir.
 */
export type Reglages = {
  /** Le volume de sortie, juste avant le limiteur. */
  maitre: number
  /** Le haut de la bande commune, en hertz. */
  bande: number
  /** La part d'espace — le « mouillé » qui passe par la convolution. */
  espace: number
  /** Le bruit de fond, toujours là, même train à l'arrêt. */
  plancher: number
  /** Le roulement : le grave qui monte avec la vitesse. */
  grave: number
  /** Le frottement des rails, qui ne vient qu'avec la vitesse. */
  sifflement: number
  /** Le vent sur la crête, là même quand le train dort. */
  vent: number
  /** Le volume d'un coup de joint. */
  joints: number
  /** La distance entre deux joints (en secondes à pleine vitesse). */
  pas: number
  /** L'écart des deux essieux d'un bogie. */
  ecart: number
  /** L'interrupteur du réverbère, poussé au maximum. */
  declic: number
  /** Le maître des voix — tout ce qui n'est ni le monde ni la musique. */
  voix: number
  /** Les ailes de l'oiseau. */
  ailes: number
  /** La musique. */
  musVol: number
  /** Le passe-bas qui met la musique derrière le monde, en hertz. */
  lointain: number
  /** La fréquence du fil télégraphique. Voir `cableVol`. */
  cable: number
  /** Le long crissement du freinage. Voir plus bas. */
  crissement: number
  /** La lanterne allumée. Voir plus bas. */
  bourdon: number
  /** L'oiseau qui fait vibrer le fil. Voir plus bas. */
  cableVol: number
  /** L'oiseau qui s'écrase. Voir plus bas. */
  chute: number
}

const VALEURS: Reglages = {
  maitre: 0.44,
  bande: 6300,
  espace: 0.45,
  plancher: 0.005,
  grave: 0.53,
  sifflement: 0.11,
  vent: 0.25,
  joints: 0.46,

  /*
   * 0,25 et 0,275 font que le second coup d'une paire tombe après le début de
   * la paire suivante. À pleine vitesse ce n'est donc plus « ta-tac », c'est un
   * cliquetis continu. Elle l'a réglé ainsi en l'entendant : ce n'est pas un
   * débordement, c'est le réglage.
   */
  pas: 0.25,
  ecart: 0.275,

  declic: 2,
  voix: 0.5,
  ailes: 0.5,
  musVol: 0.39,
  lointain: 1400,

  /* La corde du fil télégraphique est à 70 Hz. Elle ne s'entend pas : son
     volume, `cableVol`, est à zéro juste en dessous. */
  cable: 70,

  /*
   * ————————————————————————————————————————————————————————————————————————
   * Les quatre que j'ai entendus et refusés. Ce sont des choix, pas des trous.
   * Ils restent dans le code à zéro, avec leur raison, parce que quelqu'un qui
   * les retrouverait à zéro sans explication les « réparerait » (spec §6).
   * ————————————————————————————————————————————————————————————————————————
   */

  /** Le long crissement du freinage. Le freinage ne s'entend plus que par le
      roulement qui descend — c'est plus juste et moins appuyé. */
  crissement: 0,

  /** La lanterne allumée ne s'entend pas. Une lampe à huile ne bourdonne pas ;
      seul le déclic de l'interrupteur reste. */
  bourdon: 0,

  /** L'oiseau ne fait plus vibrer le fil en s'envolant. */
  cableVol: 0,

  /** Il ne s'écrase plus. De l'oiseau il ne reste **que les ailes**. */
  chute: 0,
}

export const REGLAGES: Readonly<Reglages> = Object.freeze(VALEURS)
