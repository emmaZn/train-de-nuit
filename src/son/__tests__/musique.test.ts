import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Chaine } from '@/son/chaine'
import { Musique, URL_MORCEAU } from '@/son/musique'
import { REGLAGES } from '@/son/reglages'
import { creerFauxContexte } from './faux-audio'
import type { FauxContexte, FauxNoeud } from './faux-audio'

/*
 * « Une musique qui appartient au voyage » (spec §2) : elle enfle en roulant,
 * se retire à quai. Une bande-son ne saurait pas que le train freine — c'est
 * tout l'enjeu, et c'est l'anti-but du §4.
 *
 * Le morceau est le sien : `piano.mp3`, apporté le 4 décembre. Il passe par la
 * même chaîne que le reste, avec un voile de plus qui le met derrière le monde.
 */
describe('la musique', () => {
  let ctx: FauxContexte
  let chaine: Chaine
  let musique: Musique

  /** Un morceau de deux minutes, masterisé à 0,07 de RMS : le vrai cas. */
  function morceau(rms = 0.07, secondes = 120): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secondes), ctx.sampleRate)
    buf.getChannelData(0).fill(rms)
    return buf
  }

  beforeEach(() => {
    vi.useFakeTimers()
    ctx = creerFauxContexte()
    chaine = new Chaine(ctx as unknown as BaseAudioContext, REGLAGES)
    musique = new Musique(chaine, REGLAGES)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })),
    )
  })

  afterEach(() => {
    musique.arreter()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const sources = () => ctx.demarrages.filter((d) => (d.noeud as FauxNoeud).genre === 'source')

  // Spec §2, but 4 : le relevé de l'étape 5 a ramené l'attente à 1298 ms et
  // l'écran d'attente à 120 ko. Un morceau de 3,7 Mo ne doit pas en reprendre
  // un octet avant qu'on ait demandé le son.
  test('rien n’est demandé au réseau avant `charger`', () => {
    expect(fetch).not.toHaveBeenCalled()
  })

  test('`charger` va chercher le morceau, et lui seul', async () => {
    ctx.tamponDecode = morceau()
    await musique.charger()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(URL_MORCEAU)
  })

  test('elle respire avec le train : 0,35 à quai, 1 en roulant', async () => {
    ctx.tamponDecode = morceau()
    await musique.charger()
    musique.suivre(0)
    const quai = musique.gain
    musique.suivre(1)
    expect(musique.gain / quai).toBeCloseTo(1 / 0.35, 1)
  })

  /*
   * Le piège du 4 décembre : un morceau masterisé fait ~0,07 de RMS là où une
   * bande de bruit en fait ~0,5. Au même réglage, le piano sortait quatre fois
   * sous le monde. Son gain vient donc de sa mesure, pas du curseur.
   */
  test('le gain du fichier vient de sa mesure, pas du réglage', async () => {
    ctx.tamponDecode = morceau(0.07)
    await musique.charger()
    expect(musique.gainDuFichier).toBeCloseTo(7, 0)
  })

  test('un morceau déjà fort n’est pas remonté', async () => {
    ctx.tamponDecode = morceau(1)
    await musique.charger()
    expect(musique.gainDuFichier).toBe(0.5)
  })

  test('elle passe par le passe-bas du lointain : derrière le monde', async () => {
    const voiles = ctx.noeuds.filter(
      (n) => n.genre === 'biquad' && (n.frequency as { value: number }).value === 1400,
    )
    expect(voiles).toHaveLength(1)
  })

  /*
   * Pas de `loop = true` : un MP3 décodé porte le silence que l'encodeur
   * ajoute, donc un trou puis une reprise franche toutes les deux minutes.
   */
  test('deux passages se croisent au lieu de se succéder', async () => {
    ctx.tamponDecode = morceau(0.07, 10)
    await musique.charger()
    const premier = sources().at(-1)!
    ctx.avancer(9)
    vi.advanceTimersByTime(1100)
    const second = sources().at(-1)!
    expect(second.quand).toBeGreaterThan(premier.quand)
    expect(second.quand).toBeLessThan(premier.quand + 10)
  })

  test('elle ne programme jamais deux fois le même passage', async () => {
    ctx.tamponDecode = morceau(0.07, 10)
    await musique.charger()
    for (let i = 0; i < 10; i++) {
      ctx.avancer(1)
      vi.advanceTimersByTime(1000)
    }
    const instants = sources().map((d) => d.quand)
    expect(new Set(instants).size).toBe(instants.length)
  })

  // Review Focus 3 : le morceau ne vient pas.
  test('un morceau en 404 rend `false` sans lever, et le monde continue', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 404 })))
    await expect(musique.charger()).resolves.toBe(false)
    expect(() => musique.suivre(1)).not.toThrow()
    expect(sources()).toHaveLength(0)
  })

  test('un réseau coupé rend `false` sans lever', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('hors ligne'))))
    await expect(musique.charger()).resolves.toBe(false)
  })

  test('un fichier indécodable rend `false` sans lever', async () => {
    ctx.tamponDecode = null // `decodeAudioData` rejette
    await expect(musique.charger()).resolves.toBe(false)
  })

  test('`arreter` coupe la veille : plus rien ne se programme après', async () => {
    ctx.tamponDecode = morceau(0.07, 10)
    await musique.charger()
    const avant = sources().length
    musique.arreter()
    ctx.avancer(30)
    vi.advanceTimersByTime(5000)
    expect(sources()).toHaveLength(avant)
  })
})
