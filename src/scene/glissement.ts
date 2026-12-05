/**
 * Changer de gare d'un coup de pouce.
 *
 * Emmanuelle, le 24 novembre 2026, troisième de ses trois remarques sur le
 * site en ligne : « on devrait pouvoir slide pour changer de gare je pense ».
 *
 * Ce module ne connaît ni le DOM ni le routeur : il ne fait que **lire un
 * geste**. C'est ce qui permet de le tenir par des tests, là où un écouteur
 * de pointeur ne se vérifie qu'à la main sur un téléphone qu'on n'a pas.
 */

/**
 * Ce qu'il faut parcourir pour que ce soit un glissement, en pixels d'écran.
 *
 * Soixante-quatre : un peu plus d'un doigt, assez pour qu'un appui qui ripe ne
 * fasse pas partir le train, assez peu pour que le geste reste un geste. Sur
 * le plus étroit des téléphones visés (360 px), c'est moins d'un cinquième de
 * la largeur.
 */
export const COURSE_MIN = 64

/**
 * De combien l'horizontale doit l'emporter sur la verticale.
 *
 * Un pouce ne va jamais droit. En dessous de ce rapport, c'est un geste
 * vertical qu'on ne veut pas interpréter — le CV d'« ailleurs » défile, et
 * rien n'interdit qu'autre chose défile un jour.
 */
export const DOMINANCE = 1.4

/**
 * Ce qu'on laisse au système sur chaque bord, en pixels d'écran.
 *
 * iOS fait revenir en arrière quand un geste part du bord, et Android a le
 * sien. Un glissement qui commence là appartient au téléphone, pas au site :
 * le lui disputer donnerait les deux à la fois.
 */
export const BORD_SYSTEME = 24

/**
 * Au-delà, ce n'est plus un geste mais un déplacement.
 *
 * Sans cette borne, traîner lentement la souris d'un bout à l'autre de la
 * scène ferait partir le train. C'est surtout vrai au pointeur, où rien ne
 * limite la durée d'un appui.
 */
export const DUREE_MAX_MS = 800

/**
 * Ce geste fait-il partir le train ?
 *
 * Vers la gauche, on pousse la scène et la gare suivante arrive — le sens
 * d'un carrousel, et celui de la frise, où les gares défilent de la droite
 * vers la gauche à mesure que le train avance.
 *
 * **Vers la droite, rien.** Le 5 décembre 2026 : « A uniquement ». Jusque-là
 * ce geste ramenait à la gare d'avant, et c'était un mensonge sur la ligne :
 * elle est à sens unique. `finirEtape()` n'appelle que `gareSuivante()`,
 * `etapesRestantes` ne compte que vers l'avant — le train ne recule jamais.
 * Pousser à droite n'aurait donc pu signifier que « refais tout le tour »,
 * trois étapes, ce que personne ne veut dire en poussant à droite.
 *
 * C'est pour cela que cette fonction ne rend plus un sens mais un oui ou un
 * non : il n'y a plus de sens à lire, seulement un départ ou rien.
 */
export function estUnGlissement(
  dx: number,
  dy: number,
  dureeMs: number,
  departX: number,
  largeur: number,
): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false
  if (dureeMs > DUREE_MAX_MS) return false
  if (departX <= BORD_SYSTEME || departX >= Math.max(largeur, 1) - BORD_SYSTEME) return false
  if (Math.abs(dx) < COURSE_MIN) return false
  if (Math.abs(dx) < DOMINANCE * Math.abs(dy)) return false
  return dx < 0
}

/**
 * Les cibles d'un appui qui ne nous regardent pas.
 *
 * Le formulaire de « là-haut » a deux champs et un bouton, la frise a ses
 * liens, les commandes ont les leurs : y glisser le doigt, c'est y
 * sélectionner du texte ou viser un lien, jamais changer de gare. On s'écarte
 * dès que la cible est, ou est dans, l'un de ces éléments.
 */
const INTERACTIFS = 'input, textarea, select, button, a, [contenteditable], [role="button"]'

export function surUnElementInteractif(cible: EventTarget | null): boolean {
  return cible instanceof Element && cible.closest(INTERACTIFS) !== null
}
