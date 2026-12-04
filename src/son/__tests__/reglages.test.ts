import { describe, expect, test } from 'vitest'
import { REGLAGES } from '@/son/reglages'

/*
 * Ces nombres-là ne sont pas des réglages par défaut : ce sont ceux qu'elle a
 * trouvés à l'oreille sur la scène, entre le 25 novembre et le 4 décembre
 * 2026, et la spec dit qu'ils font foi (§6). Un test les tient, parce qu'un
 * nombre sans gardien se fait arrondir.
 */
describe('les réglages du 4 décembre', () => {
  test('les quinze valeurs entendues', () => {
    expect(REGLAGES).toMatchObject({
      maitre: 0.44,
      bande: 6300,
      espace: 0.45,
      plancher: 0.005,
      grave: 0.53,
      sifflement: 0.11,
      vent: 0.25,
      joints: 0.46,
      pas: 0.25,
      ecart: 0.275,
      declic: 2,
      voix: 0.5,
      ailes: 0.5,
      musVol: 0.39,
      lointain: 1400,
    })
  })

  // §6 : « Ces quatre-là restent dans le code, à zéro, avec leur raison écrite
  // à côté. On ne les supprime pas : ils ont été entendus et refusés, et
  // quelqu'un qui les retrouverait à zéro sans explication les réparerait. »
  test.each(['crissement', 'bourdon', 'cableVol', 'chute'] as const)(
    '%s est à zéro, et c’est un choix',
    (cle) => {
      expect(REGLAGES[cle]).toBe(0)
    },
  )

  test('la table est figée : personne ne la modifie en cours de route', () => {
    expect(Object.isFrozen(REGLAGES)).toBe(true)
  })
})
