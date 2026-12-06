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
    // Avec de quoi l'interrompre : couper le son pendant qu'il descend doit
    // arrêter les 3,8 Mo, pas seulement les ignorer à l'arrivée.
    expect(fetch).toHaveBeenCalledWith(URL_MORCEAU, { signal: expect.any(AbortSignal) })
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

  /*
   * Le défaut du 6 décembre 2026, mesuré dans Chrome 158 avant d'être écrit
   * ici : `currentTime` est publié à la fin d'une tranche de rendu, et le fil
   * audio a déjà entamé la suivante. Un premier passage programmé **pile** sur
   * `currentTime` est donc déjà passé quand il arrive ; Chrome cale le début
   * de la courbe de montée sur son propre instant, la valeur posée une
   * milliseconde après la fin du fondu tombe alors *dans* la courbe, et
   * `setValueAtTime` lève `NotSupportedError`.
   *
   * L'exception remontait dans le `catch` de `charger`, qui l'avalait : plus
   * un seul passage de toute la visite, aucune trace, et le monde qui continue
   * de sonner comme si de rien n'était. C'est exactement ce qu'elle décrivait
   * — « des fois la musique ne se lance pas, alors que le bruit de fond, lui,
   * fonctionne bien ».
   */
  test('le fil audio a toujours un temps d’avance : la musique part quand même', async () => {
    // 128 échantillons à 48 kHz : une tranche de rendu.
    ctx.avanceDuFilAudio = 128 / 48_000
    ctx.avancer(12)
    ctx.tamponDecode = morceau(0.07, 120)
    await expect(musique.charger()).resolves.toBe(true)
    expect(sources()).toHaveLength(1)
  })

  test('et la veille survit : le passage suivant est programmé lui aussi', async () => {
    ctx.avanceDuFilAudio = 128 / 48_000
    ctx.avancer(12)
    ctx.tamponDecode = morceau(0.07, 10)
    await musique.charger()
    ctx.avancer(9)
    vi.advanceTimersByTime(1100)
    expect(sources().length).toBeGreaterThan(1)
  })

  /*
   * La ceinture, et non la cause : la cause est le souffle devant chaque
   * départ (`ordonnanceur.ts`). Si malgré lui un passage se faisait refuser —
   * un navigateur plus strict, une tranche de rendu plus longue —, il ne doit
   * coûter que lui-même. Avant, il emportait toute la musique de la visite.
   */
  test('un passage refusé ne coûte que lui : la veille repose le suivant', async () => {
    ctx.tamponDecode = morceau(0.07, 10)
    await musique.charger()
    const avant = sources().length
    // Le prochain `createGain` rend un nœud dont le gain refuse tout.
    const vrai = ctx.createGain as () => FauxNoeud
    ctx.createGain = () => {
      ctx.createGain = vrai
      const n = vrai()
      ;(n.gain as { setValueCurveAtTime: unknown }).setValueCurveAtTime = () => {
        const e = new Error('refusé')
        e.name = 'NotSupportedError'
        throw e
      }
      return n
    }
    ctx.avancer(9)
    expect(() => vi.advanceTimersByTime(1100)).not.toThrow()
    expect(sources()).toHaveLength(avant)
    // Et la veille **réessaie** dans la seconde, au lieu d'attendre le passage
    // suivant : sauter celui-ci coûterait les deux minutes du morceau.
    vi.advanceTimersByTime(1100)
    expect(sources().length).toBeGreaterThan(avant)
  })

  /*
   * Ce que `charger` rend veut dire « le morceau est là », et rien d'autre.
   * Mélangé au reste, un refus de programmation se rendait sous le nom d'un
   * 404 — on cherchait un problème de réseau là où il n'y en avait pas.
   */
  test('`charger` rend `true` dès que le morceau est arrivé', async () => {
    ctx.tamponDecode = morceau(0.07, 120)
    await expect(musique.charger()).resolves.toBe(true)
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

/*
 * Trois trous trouvés par la revue du 5 décembre 2026, et qui ne coûtaient
 * rien tant que tout allait bien — c'est ce qui les rendait invisibles.
 */
describe('la musique quand les choses se croisent', () => {
  let ctx: FauxContexte
  let musique: Musique
  let dernierSignal: AbortSignal | null

  beforeEach(() => {
    vi.useFakeTimers()
    ctx = creerFauxContexte()
    musique = new Musique(new Chaine(ctx as unknown as BaseAudioContext, REGLAGES), REGLAGES)
    // Sans ça le faux décodeur refuse, `charger` rend `false`, et les trois
    // tests ci-dessous passeraient sans rien prouver.
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 120), ctx.sampleRate)
    buf.getChannelData(0).fill(0.07)
    ctx.tamponDecode = buf
    dernierSignal = null
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: { signal?: AbortSignal }) => {
        dernierSignal = init?.signal ?? null
        return Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
        })
      }),
    )
  })

  afterEach(() => {
    musique.arreter()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /*
   * Review Focus 1, la moitié que le test de `monde.test.ts` ne pouvait pas
   * voir : sans WebGL, la scène n'a pas de ticker, elle n'émet jamais sa
   * vitesse, et `suivre` n'est **jamais** appelé. Le gain naissait à zéro et
   * n'était écrit que là : la visiteuse téléchargeait 3,8 Mo de piano pour
   * n'entendre que le vent. Pour toujours.
   */
  test('sans une seule image, la musique s’entend quand même — à son niveau de quai', async () => {
    expect(await musique.charger('/piano.mp3')).toBe(true)
    expect(musique.gain).toBeCloseTo(REGLAGES.musVol * 0.35, 5)
  })

  /*
   * Couper le son pendant que le morceau descend : `charger` revenait après
   * `arreter` et reposait la veille que `arreter` venait de couper — une
   * minuterie qui se reprogramme chaque seconde, pour toujours. En production
   * elle mourait par accident, parce que Chrome lève sur un contexte fermé :
   * un garde vaut mieux qu'une exception non documentée.
   */
  test('arrêtée pendant le chargement, elle ne repart pas toute seule', async () => {
    const enVol = musique.charger('/piano.mp3')
    musique.arreter()
    await enVol
    // Rien ne doit avoir démarré : `veiller` lance le premier passage tout de
    // suite, donc compter après coup laisserait passer le défaut.
    expect(ctx.demarrages).toHaveLength(0)
    vi.advanceTimersByTime(5000)
    expect(ctx.demarrages).toHaveLength(0)
  })

  /*
   * Et le téléchargement lui-même s'arrête : 3,8 Mo qui continuent de
   * descendre après qu'on a refusé le son, c'est du vrai coût sur un forfait.
   */
  test('arrêter coupe le téléchargement en cours', async () => {
    const enVol = musique.charger('/piano.mp3')
    musique.arreter()
    await enVol
    expect(dernierSignal?.aborted).toBe(true)
  })
})
