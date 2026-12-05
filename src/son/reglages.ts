/**
 * Les nombres du son, tels qu'elle les a trouvés.
 *
 * Ce ne sont pas des valeurs par défaut : ce sont celles qu'elle a réglées à
 * l'oreille sur la scène qui tourne, entre le 25 novembre et le 5 décembre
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
  /*
   * Le maître ne bouge pas, et c'est voulu. Le 5 décembre 2026 : « musique
   * 5 % moins fort, le reste 5 % plus fort ». Il est posé juste avant le
   * limiteur, donc il porte la musique aussi : le monter monterait les deux.
   * Les 5 % sont descendus dans les voix, une par une.
   */
  maitre: 0.44,
  bande: 6300,
  espace: 0.45,

  /* Les cinq voix du monde, à ×1,05 depuis le 5 décembre 2026. */
  plancher: 0.00525,
  grave: 0.5565,
  sifflement: 0.1155,
  vent: 0.2625,
  joints: 0.483,

  /*
   * 0,25 et 0,275 font que le second coup d'une paire tombe après le début de
   * la paire suivante. À pleine vitesse ce n'est donc plus « ta-tac », c'est un
   * cliquetis continu. Elle l'a réglé ainsi en l'entendant : ce n'est pas un
   * débordement, c'est le réglage.
   */
  pas: 0.25,
  ecart: 0.275,

  declic: 2,

  /*
   * `voix` est un **sous-maître** : `monde.ts` écrit `voix * declic` et
   * `voix * ailes`. Les 5 % du 5 décembre passent donc par lui, et par lui
   * seul — `declic` et `ailes` restent où ils étaient, sans quoi ces deux-là
   * en prendraient dix.
   */
  voix: 0.525,

  /*
   * **Les ailes se taisent**, et c'est le dernier état de l'oiseau, repris au
   * curseur le 5 décembre 2026 au soir. Elles valaient 0,5 le matin ; le
   * commentaire d'alors disait « de l'oiseau il ne reste que les ailes ».
   * C'est l'inverse qui est vrai maintenant : il ne reste **que le fil et
   * l'atterrissage** (`cableVol`, `chute`, juste en dessous).
   *
   * Les éclats de bruit étaient le bruitage, pas l'oiseau. Ce qu'on entend
   * d'un oiseau qui part d'un fil télégraphique, c'est le fil.
   */
  ailes: 0,

  /*
   * **La musique est loin derrière**, et c'est l'oreille qui l'y a mise, pas
   * un calcul. Le 5 décembre 2026 : d'abord 0,39, puis 0,3 posé au curseur,
   * puis « musique 5 % moins fort » — ce qui donnait 0,285 —, et enfin 0,15,
   * repris au curseur le soir même et confirmé : « oui, 0,15 est la bonne
   * valeur ».
   *
   * Moins de la moitié de ce qu'elle était le matin. Les 5 % demandés étaient
   * un pas dans une direction, pas la mesure du pas : c'est en écoutant
   * qu'elle a trouvé la distance. Le reste de la table garde son ×1,05 ; la
   * musique, elle, est sortie du rapport.
   */
  musVol: 0.15,
  lointain: 1400,

  /*
   * **Le fil télégraphique**, la corde de Karplus-Strong de `monde.ts`.
   * `cable` est sa hauteur, 70 Hz ; `cableVol` est son volume, et il n'est
   * plus à zéro depuis le 5 décembre 2026 au soir : l'oiseau fait de nouveau
   * vibrer le fil en s'envolant, et une seconde fois en se posant.
   */
  cable: 70,
  cableVol: 1,

  /*
   * **L'atterrissage**, lui aussi rallumé le même soir, et fort : 2, quand le
   * curseur du panneau ne montait qu'à 1,6. La valeur a été posée à la main
   * dans ce fichier, pas au curseur — j'ai remonté la borne du panneau pour
   * qu'elle redevienne atteignable.
   *
   * 2 × `voix` (0,525) fait 1,05 de gain à l'entrée du monde : au-dessus de
   * l'unité, et c'est le limiteur qui tient la sortie. C'est volontaire.
   */
  chute: 2,

  /*
   * ————————————————————————————————————————————————————————————————————————
   * Les deux que j'ai entendus et refusés. Ce sont des choix, pas des trous.
   * Ils restent dans le code à zéro, avec leur raison, parce que quelqu'un qui
   * les retrouverait à zéro sans explication les « réparerait » (spec §6).
   *
   * Ils étaient quatre jusqu'au soir du 5 décembre 2026. `cableVol` et
   * `chute` sont remontés plus haut, rallumés ; `ailes`, qui n'était pas de
   * ce compte, est descendu à zéro à leur place. Le nombre de voix éteintes
   * n'a pas bougé — c'est l'oiseau qui a changé de son.
   * ————————————————————————————————————————————————————————————————————————
   */

  /** Le long crissement du freinage. Le freinage ne s'entend plus que par le
      roulement qui descend — c'est plus juste et moins appuyé. */
  crissement: 0,

  /** La lanterne allumée ne s'entend pas. Une lampe à huile ne bourdonne pas ;
      seul le déclic de l'interrupteur reste. */
  bourdon: 0,
}

export const REGLAGES: Readonly<Reglages> = Object.freeze(VALEURS)
