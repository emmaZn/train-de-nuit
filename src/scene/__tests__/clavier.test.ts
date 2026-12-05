import { describe, expect, test } from 'vitest'

import { TOUCHE_DEPART, estUnDepart, surUneSaisie } from '@/scene/clavier'

/**
 * **« Est-ce que tu peux ajouter la navigation avec les touches du clavier
 * entre les gares ? »** — le 5 décembre 2026.
 *
 * Comme pour le glissement, ce qui se teste ici n'est pas le départ : c'est la
 * **règle**. Ce qui est une demande de départ, et ce qui n'en est pas une.
 * Tout ce que ce fichier refuse est une touche qui appartient à quelqu'un
 * d'autre — au navigateur, à un champ de saisie, ou à la touche restée
 * enfoncée.
 */
const touche = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init)

describe('lire une touche', () => {
  test('la flèche droite fait partir', () => {
    expect(estUnDepart(touche({ key: TOUCHE_DEPART }))).toBe(true)
  })

  /*
   * « A uniquement ». La ligne est à sens unique : le train ne recule jamais,
   * et une flèche gauche ne pourrait signifier que « fais tout le tour ».
   */
  test('la flèche gauche ne fait rien : la ligne est à sens unique', () => {
    expect(estUnDepart(touche({ key: 'ArrowLeft' }))).toBe(false)
  })

  test('les autres touches ne sont pas à nous', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'd', 'Tab']) {
      expect(estUnDepart(touche({ key })), key).toBe(false)
    }
  })

  /* Cmd+→ est « page suivante » sur Safari, Alt+→ sur Firefox. Ce sont les
     raccourcis du navigateur, et on ne les lui prend pas. */
  test('un modificateur appartient au navigateur', () => {
    for (const mod of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey'] as const) {
      expect(estUnDepart(touche({ key: TOUCHE_DEPART, [mod]: true })), mod).toBe(false)
    }
  })

  /* Sans ce refus, garder la touche enfoncée ferait une file de départs :
     le navigateur répète l'événement tant que le doigt est dessus. */
  test('la touche maintenue ne fait qu’un départ', () => {
    expect(estUnDepart(touche({ key: TOUCHE_DEPART, repeat: true }))).toBe(false)
  })
})

/**
 * La liste est **plus étroite** que celle du pouce, et c'est délibéré.
 *
 * `surUnElementInteractif` écarte aussi les boutons et les liens, parce que
 * glisser le doigt sur un lien, c'est viser le lien. Au clavier c'est faux :
 * la flèche droite sur un lien de la frise ne fait rien d'autre, elle doit
 * donc pouvoir faire partir le train. Seule la **saisie de texte** garde sa
 * flèche — c'est le curseur qui se déplace dedans.
 */
describe('ce qui garde sa flèche', () => {
  const page = document.createElement('div')
  page.innerHTML = `
    <input id="phrase" />
    <textarea id="mot"></textarea>
    <select id="liste"><option>un</option></select>
    <div id="libre" contenteditable><span id="dedans-du-libre">a</span></div>
    <button id="laisser"><span id="dedans-du-bouton">laisser</span></button>
    <form id="formulaire">
      <input id="phrase-du-formulaire" />
      <button id="envoyer" type="submit"><span id="dedans-d-envoyer">laisser</span></button>
    </form>
    <a id="gare" href="/ici">ici</a>
    <div id="ciel"></div>
  `
  const el = (id: string) => page.querySelector(`#${id}`)

  test('la saisie de texte garde sa flèche', () => {
    for (const id of ['phrase', 'mot', 'liste', 'libre', 'dedans-du-libre']) {
      expect(surUneSaisie(el(id)), id).toBe(true)
    }
  })

  test('un lien ou un bouton ne la garde pas : le train part quand même', () => {
    for (const id of ['laisser', 'dedans-du-bouton', 'gare', 'ciel']) {
      expect(surUneSaisie(el(id)), id).toBe(false)
    }
    expect(surUneSaisie(null)).toBe(false)
  })

  /*
   * **Le formulaire entier garde sa flèche, bouton d'envoi compris.**
   *
   * C'est l'anti-but de la spec, et il nomme ce formulaire : « une flèche qui
   * ferait partir le train pendant qu'on remplit un champ serait pire que pas
   * de raccourci du tout ». Le raisonnement « un bouton au focus ne garde pas
   * sa flèche » est juste pour la frise ; appliqué au bouton « laisser » de
   * « là-haut », il faisait partir le train et **effaçait la phrase écrite** —
   * `phrase` et `prenom` sont des refs locales au composant, elles meurent
   * avec lui. Un visiteur qui tabule jusqu'au bouton, hésite, et appuie sur la
   * flèche perdait ce qu'il venait d'écrire, sans avertissement.
   *
   * Le site n'a **qu'un** `<form>`, celui de « là-haut » : rien d'autre n'est
   * protégé par ricochet, et aucun lien de la frise n'est dans un formulaire.
   */
  test('le formulaire entier garde sa flèche, bouton d’envoi compris', () => {
    for (const id of ['formulaire', 'phrase-du-formulaire', 'envoyer', 'dedans-d-envoyer']) {
      expect(surUneSaisie(el(id)), id).toBe(true)
    }
  })
})
