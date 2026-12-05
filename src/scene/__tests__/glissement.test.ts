import { describe, expect, test } from 'vitest'

import {
  BORD_SYSTEME,
  COURSE_MIN,
  DOMINANCE,
  DUREE_MAX_MS,
  estUnGlissement,
  surUnElementInteractif,
} from '@/scene/glissement'
import { GARES, garePrecedente, gareSuivante } from '@/scene/types'

/**
 * **« On devrait pouvoir slide pour changer de gare je pense. »**
 *
 * Emmanuelle, le 24 novembre 2026. Le geste lui-même ne se teste pas ici — il
 * faudrait un doigt et un téléphone. Ce qui se teste, c'est la **règle** : ce
 * qui est un glissement et ce qui n'en est pas un. Tout ce que ce fichier
 * refuse est une chose qu'un pouce fait sans le vouloir.
 */
const LARGEUR = 390
const MILIEU = LARGEUR / 2

describe('lire un glissement', () => {
  test('vers la gauche, on va à la gare suivante', () => {
    expect(estUnGlissement(-120, 0, 200, MILIEU, LARGEUR)).toBe(true)
  })

  /*
   * Le 5 décembre 2026 : « A uniquement ». Jusque-là, pousser vers la droite
   * ramenait à la gare d'avant. La ligne est à sens unique — `finirEtape()`
   * n'appelle que `gareSuivante()`, le train ne recule jamais —, donc un
   * glissement vers la droite n'aurait pu signifier que « refais tout le
   * tour ». Ce n'est pas ce qu'on veut dire en poussant à droite.
   */
  test('vers la droite, rien ne part : la ligne est à sens unique', () => {
    expect(estUnGlissement(120, 0, 200, MILIEU, LARGEUR)).toBe(false)
    expect(estUnGlissement(COURSE_MIN, 0, 120, MILIEU, LARGEUR)).toBe(false)
    // Et une course franche vers la droite reste sans effet, bords compris.
    expect(estUnGlissement(300, 0, 200, MILIEU, LARGEUR)).toBe(false)
  })

  test('un appui qui ripe n’est pas un glissement', () => {
    for (const dx of [0, 5, -12, COURSE_MIN - 1, -(COURSE_MIN - 1)]) {
      expect(estUnGlissement(dx, 0, 120, MILIEU, LARGEUR), `${dx}`).toBe(false)
    }
    // La borne est bien franchie à `COURSE_MIN` : vers la gauche, elle part.
    expect(estUnGlissement(-COURSE_MIN, 0, 120, MILIEU, LARGEUR)).toBe(true)
  })

  test('un geste vertical reste vertical', () => {
    // Le CV d'« ailleurs » défile ; un jour, autre chose défilera.
    expect(estUnGlissement(-100, 200, 300, MILIEU, LARGEUR)).toBe(false)
    expect(estUnGlissement(-100, 100, 300, MILIEU, LARGEUR)).toBe(false)
    // Juste au-dessus du rapport exigé, l'horizontale l'emporte.
    expect(estUnGlissement(-100, 100 / DOMINANCE - 1, 300, MILIEU, LARGEUR)).toBe(true)
  })

  test('les bords appartiennent au téléphone, pas au site', () => {
    // iOS fait revenir en arrière depuis le bord : le lui disputer donnerait
    // les deux à la fois.
    expect(estUnGlissement(-120, 0, 200, BORD_SYSTEME, LARGEUR)).toBe(false)
    expect(estUnGlissement(-120, 0, 200, 2, LARGEUR)).toBe(false)
    expect(estUnGlissement(-120, 0, 200, LARGEUR - BORD_SYSTEME, LARGEUR)).toBe(false)
    expect(estUnGlissement(-120, 0, 200, BORD_SYSTEME + 1, LARGEUR)).toBe(true)
  })

  test('traîner la souris n’est pas un geste', () => {
    expect(estUnGlissement(-300, 0, DUREE_MAX_MS + 1, MILIEU, LARGEUR)).toBe(false)
    expect(estUnGlissement(-300, 0, DUREE_MAX_MS, MILIEU, LARGEUR)).toBe(true)
  })

  test('ne se laisse pas prendre à des nombres qui n’en sont pas', () => {
    expect(estUnGlissement(Number.NaN, 0, 200, MILIEU, LARGEUR)).toBe(false)
    expect(estUnGlissement(-120, Number.NaN, 200, MILIEU, LARGEUR)).toBe(false)
    // Une fenêtre de largeur nulle n'est que deux bords : plus rien au milieu.
    expect(estUnGlissement(-120, 0, 200, MILIEU, 0)).toBe(false)
  })
})

describe('ce sur quoi on ne glisse pas', () => {
  test('les champs, les boutons et les liens gardent leur geste', () => {
    const page = document.createElement('div')
    page.innerHTML = `
      <input id="phrase" />
      <button id="laisser"><span id="dedans">laisser</span></button>
      <a id="gare" href="/ici">ici</a>
      <div id="ciel"></div>
    `
    for (const id of ['phrase', 'laisser', 'dedans', 'gare']) {
      expect(surUnElementInteractif(page.querySelector(`#${id}`)), id).toBe(true)
    }
    expect(surUnElementInteractif(page.querySelector('#ciel'))).toBe(false)
    expect(surUnElementInteractif(null)).toBe(false)
  })
})

describe('la ligne est circulaire, la marche ne l’est pas', () => {
  test('suivante et précédente se répondent, sur tout le tour', () => {
    for (const g of GARES) {
      expect(garePrecedente(gareSuivante(g))).toBe(g)
      expect(gareSuivante(garePrecedente(g))).toBe(g)
    }
  })

  test('la précédente de la première est la dernière', () => {
    expect(garePrecedente(GARES[0])).toBe(GARES[GARES.length - 1])
  })
})
