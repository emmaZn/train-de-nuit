import { beforeEach, describe, expect, test } from 'vitest'
import { Chaine } from '@/son/chaine'
import { REGLAGES } from '@/son/reglages'
import { espaceDeLaNuit } from '@/son/bruit'
import { cheminDe, creerFauxContexte, genres } from './faux-audio'
import type { FauxContexte, FauxNoeud } from './faux-audio'

/*
 * « Une seule recette passée sur toutes les sources » (spec §1) : c'est la
 * transposition exacte du grain. Le roulement, le vent, les joints et le
 * morceau de piano passent tous par cette chaîne-ci, et c'est elle qui fait
 * qu'ils appartiennent au même monde.
 *
 * On ne vérifie pas le son — jsdom n'en produit pas. On vérifie la forme du
 * graphe et les nombres posés dessus, c'est-à-dire la recette.
 */
describe('la chaîne commune', () => {
  let ctx: FauxContexte
  let chaine: Chaine

  beforeEach(() => {
    ctx = creerFauxContexte()
    chaine = new Chaine(ctx as unknown as BaseAudioContext, REGLAGES)
  })

  const noeudsDe = (genre: string) => ctx.noeuds.filter((n) => n.genre === genre)
  const biquad = (type: string) =>
    noeudsDe('biquad').filter((n) => n.type === type) as FauxNoeud[]

  test('elle va de l’entrée à la destination, dans l’ordre du §6', () => {
    const chemin = cheminDe(ctx, chaine.entree as unknown as FauxNoeud, ctx.destination)
    expect(genres(chemin)).toEqual([
      'gain', // l'entrée
      'biquad', // le passe-haut
      'biquad', // le passe-bas
      'gain', // le sec
      'gain', // le maître
      'limiteur',
      'destination',
    ])
  })

  test('le mouillé passe par la convolution et rejoint le maître', () => {
    const chemin = cheminDe(ctx, chaine.entree as unknown as FauxNoeud, ctx.destination)
    // Le chemin court passe par le sec ; le mouillé est l'autre branche.
    expect(genres(chemin)).not.toContain('convolution')
    const conv = noeudsDe('convolution')
    expect(conv).toHaveLength(1)
    expect(ctx.liaisons.some((l) => l.de === conv[0] && (l.vers as FauxNoeud).genre === 'gain'))
      .toBe(true)
  })

  test('le passe-haut coupe à 55 Hz', () => {
    expect(biquad('highpass')).toHaveLength(1)
    expect((biquad('highpass')[0].frequency as { value: number }).value).toBe(55)
  })

  test('le passe-bas coupe à `bande`', () => {
    expect((biquad('lowpass')[0].frequency as { value: number }).value).toBe(6300)
  })

  test('la part d’espace suit `espace`, et le sec est son complément', () => {
    const gains = noeudsDe('gain').map((n) => (n.gain as { value: number }).value)
    expect(gains).toContain(0.45)
    expect(gains.some((v) => Math.abs(v - 0.55) < 1e-9)).toBe(true)
  })

  test('le maître est à `maitre`', () => {
    const gains = noeudsDe('gain').map((n) => (n.gain as { value: number }).value)
    expect(gains).toContain(0.44)
  })

  /*
   * Il ne travaille jamais à ces valeurs — les pointes mesurées sont à 0,065
   * pour un seuil à 0,5. Il est là parce que le réglage se fait à l'aveugle du
   * côté du code, et qu'une boucle qui s'emballe ne doit pas arriver aux
   * oreilles : deux divergences ont déjà été mesurées pendant le spike.
   */
  test('le limiteur a les réglages du §6', () => {
    const l = noeudsDe('limiteur')[0] as Record<string, { value: number }>
    expect([
      l.threshold.value,
      l.knee.value,
      l.ratio.value,
      l.attack.value,
      l.release.value,
    ]).toEqual([-6, 0, 20, 0.002, 0.2])
  })

  test('l’analyseur est branché après le limiteur : ce que le haut-parleur reçoit', () => {
    const limiteur = noeudsDe('limiteur')[0]
    const analyseur = noeudsDe('analyseur')[0]
    expect(ctx.liaisons.some((l) => l.de === limiteur && l.vers === analyseur)).toBe(true)
    expect(ctx.liaisons.some((l) => (l.vers as FauxNoeud) === analyseur && l.de !== limiteur))
      .toBe(false)
  })

  test('régler le maître, la bande et l’espace déplace les bons nœuds', () => {
    chaine.regler('maitre', 0.1)
    chaine.regler('bande', 900)
    chaine.regler('espace', 0.2)
    const gains = noeudsDe('gain').map((n) => (n.gain as { value: number }).value)
    expect(gains).toContain(0.1)
    expect((biquad('lowpass')[0].frequency as { value: number }).value).toBe(900)
    expect(gains).toContain(0.2)
    expect(gains.some((v) => Math.abs(v - 0.8) < 1e-9)).toBe(true)
  })

  test('une clé qui ne la concerne pas ne lève pas et ne touche à rien', () => {
    const avant = ctx.noeuds.length
    expect(() => chaine.regler('vent', 0.9)).not.toThrow()
    expect(ctx.noeuds).toHaveLength(avant)
  })

  test('elle sait dire son niveau', () => {
    expect(chaine.niveau()).toBe(0)
  })
})

describe('l’espace est fabriqué, pas enregistré', () => {
  // Une vallée de nuit et un quai couvert, pas une cathédrale : court, sombre,
  // avec une amorce de silence pour que le premier reflet arrive après le son.
  test('il dure 0,55 s, sur deux canaux', () => {
    const ctx = creerFauxContexte()
    const buf = espaceDeLaNuit(ctx as unknown as BaseAudioContext)
    expect(buf.duration).toBeCloseTo(0.55, 2)
    expect(buf.numberOfChannels).toBe(2)
  })

  test('il commence par douze millisecondes de silence', () => {
    const ctx = creerFauxContexte()
    const d = espaceDeLaNuit(ctx as unknown as BaseAudioContext).getChannelData(0)
    const amorce = Math.floor(44_100 * 0.012)
    for (let i = 0; i < amorce; i++) expect(d[i]).toBe(0)
    expect(d.slice(amorce, amorce + 200).some((v) => v !== 0)).toBe(true)
  })

  test('il décroît : la fin est plus calme que le début', () => {
    const ctx = creerFauxContexte()
    const d = espaceDeLaNuit(ctx as unknown as BaseAudioContext).getChannelData(0)
    const energie = (depuis: number, jusqu: number) => {
      let s = 0
      for (let i = depuis; i < jusqu; i++) s += d[i] * d[i]
      return s / (jusqu - depuis)
    }
    expect(energie(d.length - 2000, d.length)).toBeLessThan(energie(1000, 3000))
  })
})
