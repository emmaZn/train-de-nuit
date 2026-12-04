/**
 * Mesurer un fichier pour savoir de combien le remonter.
 *
 * Le piège, mesuré le 4 décembre 2026 : un morceau masterisé fait environ
 * 0,07 de RMS là où une bande étroite de bruit synthétisé en fait environ 0,5.
 * Au même réglage de volume, le piano sortait **quatre fois sous** le bruit du
 * monde. Le niveau d'un fichier ne se règle donc pas à la main : il se déduit
 * de ce que le fichier contient (spec §7, piège 1).
 */

/** Le RMS visé, celui d'une bande de bruit du monde. */
const CIBLE = 0.49

/** Un échantillon sur sept suffit : deux minutes de stéréo, c'est 5,3 millions
    de valeurs, et le RMS d'un morceau ne change pas au septième près. */
const ECHANTILLONNAGE = 7

/** En dessous, c'est du silence : on ne divise pas par là. */
const PLANCHER = 0.001

/** Bornes du gain. Sans elles, un fichier presque muet partirait à l'infini. */
const MINIMUM = 0.5
const MAXIMUM = 20

/**
 * De combien multiplier ce fichier pour qu'il pèse ce que pèse le monde.
 *
 * Pour `piano.mp3` ça donne 7,26, et le morceau est alors mesuré à 0,0146 à
 * quai contre 0,0075 pour le monde seul.
 */
export function gainDuFichier(echantillons: Float32Array): number {
  let somme = 0
  let compte = 0
  for (let i = 0; i < echantillons.length; i += ECHANTILLONNAGE) {
    somme += echantillons[i] * echantillons[i]
    compte++
  }
  const rms = Math.sqrt(somme / Math.max(1, compte))
  return Math.min(MAXIMUM, Math.max(MINIMUM, CIBLE / Math.max(PLANCHER, rms)))
}
