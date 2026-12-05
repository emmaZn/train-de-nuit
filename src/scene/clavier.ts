/**
 * Changer de gare à la touche.
 *
 * Emmanuelle, le 5 décembre 2026 : « est-ce que tu peux ajouter la navigation
 * avec les touches du clavier entre les gares ? », puis, sur les trois formes
 * proposées : « A uniquement », et « non on allonge pas le voyage ».
 *
 * Comme `glissement.ts`, ce module ne connaît ni le routeur ni le magasin : il
 * ne fait que **lire une touche**. C'est ce qui permet de le tenir par des
 * tests, là où un écouteur posé sur `window` ne se vérifie qu'à la main.
 *
 * Il n'y a qu'une touche, et c'est la ligne qui le décide. `finirEtape()`
 * n'appelle que `gareSuivante()`, `etapesRestantes` ne compte que vers
 * l'avant : le train ne recule jamais. Une flèche gauche ne pourrait donc
 * signifier que « refais tout le tour », trois étapes — ce que personne ne
 * veut dire en appuyant sur gauche.
 */

/** La seule touche qui parle au train. */
export const TOUCHE_DEPART = 'ArrowRight'

/**
 * Cette touche demande-t-elle un départ ?
 *
 * Trois refus, et chacun rend une touche à son propriétaire :
 *
 * - **un modificateur** : Cmd+→ est « page suivante » sur Safari, Alt+→ sur
 *   Firefox. Ce sont les raccourcis du navigateur, on ne les lui prend pas.
 * - **la répétition** : le navigateur réémet l'événement tant que le doigt
 *   reste sur la touche. Sans ce refus, garder `→` enfoncée ferait une file
 *   de départs, et `partirVers` les prendrait tous.
 * - **toute autre touche**, évidemment.
 *
 * Ce que cette fonction ne regarde pas : où est le focus — c'est
 * `surUneSaisie` —, et si le train roule déjà — c'est au pont d'en décider,
 * puisque lui seul connaît le magasin.
 */
export function estUnDepart(event: KeyboardEvent): boolean {
  if (event.key !== TOUCHE_DEPART) return false
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return false
  if (event.repeat) return false
  return true
}

/**
 * Les endroits où la flèche appartient à ce qu'on est en train de remplir.
 *
 * La liste est **plus étroite** que celle du pouce
 * (`glissement.surUnElementInteractif`), et c'est délibéré. Le pouce s'écarte
 * aussi des boutons et des liens, parce que glisser le doigt dessus, c'est
 * les viser. Au clavier c'est faux : la flèche droite sur un lien de la frise
 * ne fait rien d'autre, elle doit donc pouvoir faire partir le train.
 *
 * **Mais `form` est dans la liste, et il doit y rester.** La version d'avant
 * s'arrêtait aux champs, et elle laissait passer un cas qui est exactement
 * l'anti-but de la spec : à « là-haut », le visiteur écrit sa phrase, tabule
 * jusqu'au bouton « laisser », hésite, appuie sur la flèche — le train
 * partait et la phrase **disparaissait**. `phrase` et `prenom` sont des refs
 * locales au composant (à la différence de `envoi` et `nonConfirmee`, qu'on a
 * mis dans le magasin exprès parce qu'ils doivent survivre) : elles meurent
 * avec lui, sans avertissement et sans retour en arrière.
 *
 * Le remède est étroit parce que le site n'a **qu'un** `<form>`, celui de
 * « là-haut » : rien d'autre n'est protégé par ricochet, et aucun lien de la
 * frise n'est dans un formulaire. Un formulaire qu'on remplit garde ses
 * flèches entières, bouton d'envoi compris ; c'est tout.
 */
const SAISIES = 'input, textarea, select, [contenteditable], form'

export function surUneSaisie(cible: EventTarget | null): boolean {
  return cible instanceof Element && cible.closest(SAISIES) !== null
}
