import { describe, expect, test } from 'vitest'
import { REGLAGES } from '@/son/reglages'

/*
 * Ces nombres-là ne sont pas des réglages par défaut : ce sont ceux qu'elle a
 * trouvés à l'oreille sur la scène, entre le 25 novembre et le 5 décembre
 * 2026, et la spec dit qu'ils font foi (§6). Un test les tient, parce qu'un
 * nombre sans gardien se fait arrondir.
 *
 * Le 5 décembre, après avoir posé la musique à 0,3 et écouté : « musique 5 %
 * moins fort, le reste 5 % plus fort ». Ce n'est pas une multiplication
 * passée sur toute la table — le graphe l'interdit :
 *
 *  - `maitre` est le **maître global**, posé juste avant le limiteur. Le
 *    monter monterait la musique avec le reste, c'est-à-dire le contraire de
 *    ce qui est demandé. Il ne bouge pas.
 *  - `voix` est un **sous-maître** : `monde.ts` écrit `voix * declic` et
 *    `voix * ailes`. Les 5 % passent donc par lui **une seule fois**, et ni
 *    `declic` ni `ailes` ne bougent — sinon ces deux-là prendraient 10 %.
 *  - `espace`, `bande`, `lointain`, `cable`, `pas`, `ecart` ne sont pas des
 *    volumes : une part de mouillé, trois fréquences, deux distances.
 *  - les quatre refusés restent à zéro ; 0 × 1,05 vaut toujours 0.
 *
 * Restent cinq voix du monde et le sous-maître des voix à ×1,05, et la
 * musique à ×0,95. Les produits tombent juste, aucun n'est arrondi.
 */
describe('les réglages du 5 décembre', () => {
  test('les quinze valeurs entendues', () => {
    expect(REGLAGES).toMatchObject({
      maitre: 0.44,
      bande: 6300,
      espace: 0.45,
      plancher: 0.00525,
      grave: 0.5565,
      sifflement: 0.1155,
      vent: 0.2625,
      joints: 0.483,
      pas: 0.25,
      ecart: 0.275,
      declic: 2,
      voix: 0.525,
      ailes: 0,
      musVol: 0.15,
      lointain: 1400,
    })
  })

  /*
   * La montée du monde, tenue à part : six valeurs qui ne valent rien seules.
   * Si quelqu'un en retouche une sans les autres, le ×1,05 du 5 décembre
   * devient une bosse dans la table et plus personne ne sait pourquoi.
   *
   * **La musique n'est plus dans ce compte**, et c'est voulu. Elle est partie
   * à ×0,95, puis Emmanuelle l'a reprise au curseur le soir même et posée à
   * **0,15** — moins de la moitié du 0,39 de départ. Les 5 % étaient un
   * moment, pas une règle ; l'oreille a tranché après. Seule la liste des
   * quinze valeurs la tient désormais.
   */
  test('le monde a pris 5 % le 5 décembre, et le maître n’a pas bougé', () => {
    expect(REGLAGES.plancher).toBeCloseTo(0.005 * 1.05, 10)
    expect(REGLAGES.grave).toBeCloseTo(0.53 * 1.05, 10)
    expect(REGLAGES.sifflement).toBeCloseTo(0.11 * 1.05, 10)
    expect(REGLAGES.vent).toBeCloseTo(0.25 * 1.05, 10)
    expect(REGLAGES.joints).toBeCloseTo(0.46 * 1.05, 10)
    expect(REGLAGES.voix).toBeCloseTo(0.5 * 1.05, 10)
    // Il porte la musique aussi : le monter aurait monté les deux.
    expect(REGLAGES.maitre).toBe(0.44)
  })

  // §6 : « Ceux-là restent dans le code, à zéro, avec leur raison écrite à
  // côté. On ne les supprime pas : ils ont été entendus et refusés, et
  // quelqu'un qui les retrouverait à zéro sans explication les réparerait. »
  //
  // La liste a changé le soir du 5 décembre 2026, sans changer de longueur :
  // `cableVol` et `chute` en sortent, rallumés, et `ailes` y entre.
  test.each(['crissement', 'bourdon', 'ailes'] as const)(
    '%s est à zéro, et c’est un choix',
    (cle) => {
      expect(REGLAGES[cle]).toBe(0)
    },
  )

  /*
   * L'oiseau du 5 décembre au soir, et c'est l'inverse de celui du matin :
   * les ailes se taisent, le fil vibre, il s'écrase. Ce test tient le
   * renversement entier, pour que remettre une seule des trois valeurs
   * d'avant ne passe pas inaperçu.
   */
  test('de l’oiseau il reste le fil et l’atterrissage, plus les ailes', () => {
    expect(REGLAGES.ailes).toBe(0)
    expect(REGLAGES.cableVol).toBe(1)
    expect(REGLAGES.chute).toBe(2)
  })

  test('la table est figée : personne ne la modifie en cours de route', () => {
    expect(Object.isFrozen(REGLAGES)).toBe(true)
  })
})
