import { describe, expect, test } from 'vitest'
import { gainDuFichier } from '@/son/mesure'

/*
 * Le piège mesuré le 4 décembre : un morceau masterisé fait ~0,07 de RMS là où
 * une bande étroite de bruit en fait ~0,5. Au même réglage, le piano sortait
 * quatre fois **sous** le bruit du monde. Son gain ne se règle donc pas à la
 * main, il se déduit de sa mesure (spec §7, piège 1).
 */
describe('le gain d’un fichier vient de sa mesure', () => {
  test('un morceau masterisé à 0,07 de RMS remonte à 7', () => {
    expect(gainDuFichier(new Float32Array(4096).fill(0.07))).toBeCloseTo(7, 1)
  })

  test('le silence est borné à 20, pas à l’infini', () => {
    expect(gainDuFichier(new Float32Array(4096))).toBe(20)
  })

  test('un signal déjà fort est borné à 0,5', () => {
    expect(gainDuFichier(new Float32Array(4096).fill(1))).toBe(0.5)
  })

  test('un tampon vide ne fait pas diviser par zéro', () => {
    expect(Number.isFinite(gainDuFichier(new Float32Array(0)))).toBe(true)
  })
})
