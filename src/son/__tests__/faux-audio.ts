/**
 * Le contexte audio que jsdom n'a pas.
 *
 * Les tests tournent en jsdom, qui n'implémente ni `AudioContext` ni
 * `OfflineAudioContext` : sans ce faux, rien du son ne serait vérifiable
 * autrement qu'à l'oreille, et une recette réglée à l'oreille ne se garde
 * pas toute seule.
 *
 * Il ne simule **aucun signal** — il n'y a pas un échantillon de traité ici.
 * Il enregistre la forme du graphe (qui est branché sur qui) et les valeurs
 * posées sur les paramètres. C'est exactement ce qu'on veut tenir : l'ordre
 * de la chaîne, les fréquences de coupure, les réglages du limiteur, et le
 * fait qu'un joint de rail est programmé quand le train roule et jamais quand
 * il dort.
 *
 * Rien de ce fichier n'entre en production : il vit dans `__tests__`.
 */

export type FauxParam = {
  value: number
  /** Tout ce qui a été programmé sur ce paramètre, dans l'ordre. */
  programme: Array<{ quoi: string; quand: number; valeur?: number }>
  setValueAtTime(valeur: number, quand: number): FauxParam
  linearRampToValueAtTime(valeur: number, quand: number): FauxParam
  exponentialRampToValueAtTime(valeur: number, quand: number): FauxParam
  setTargetAtTime(valeur: number, quand: number, constante: number): FauxParam
  setValueCurveAtTime(courbe: Float32Array, quand: number, duree: number): FauxParam
  cancelScheduledValues(quand: number): FauxParam
}

export type FauxNoeud = {
  /** Ce qui l'a créé : 'gain', 'biquad', 'convolution', 'limiteur'… */
  genre: string
  /** Pour un biquad ou un oscillateur : 'lowpass', 'sine'… */
  type?: string
  [cle: string]: unknown
  connect(cible: FauxNoeud | FauxParam): FauxNoeud | FauxParam
  disconnect(cible?: FauxNoeud | FauxParam): void
}

export type FauxContexte = {
  currentTime: number
  sampleRate: number
  state: string
  destination: FauxNoeud
  /** Toutes les liaisons posées, par référence d'objet. */
  liaisons: Array<{ de: FauxNoeud; vers: FauxNoeud | FauxParam }>
  /** Tous les nœuds créés, dans l'ordre. */
  noeuds: FauxNoeud[]
  /** Chaque `start()` d'une source : c'est là qu'on compte les joints. */
  demarrages: Array<{ noeud: FauxNoeud; quand: number }>
  /** Ce que `decodeAudioData` rendra. Posé par le test. */
  tamponDecode: AudioBuffer | null
  /** Fait avancer l'horloge du son, la seule que le moteur regarde. */
  avancer(secondes: number): void
  /** Déclaré explicitement : les tests s'en servent pour fabriquer un morceau. */
  createBuffer(canaux: number, longueur: number, taux: number): AudioBuffer
  [cle: string]: unknown
}

function param(valeur = 0): FauxParam {
  const p: FauxParam = {
    value: valeur,
    programme: [],
    setValueAtTime(v, quand) {
      p.programme.push({ quoi: 'valeur', quand, valeur: v })
      p.value = v
      return p
    },
    linearRampToValueAtTime(v, quand) {
      p.programme.push({ quoi: 'rampe', quand, valeur: v })
      p.value = v
      return p
    },
    exponentialRampToValueAtTime(v, quand) {
      p.programme.push({ quoi: 'rampe-exp', quand, valeur: v })
      p.value = v
      return p
    },
    setTargetAtTime(v, quand) {
      p.programme.push({ quoi: 'cible', quand, valeur: v })
      p.value = v
      return p
    },
    setValueCurveAtTime(courbe, quand) {
      p.programme.push({ quoi: 'courbe', quand, valeur: courbe[courbe.length - 1] })
      return p
    },
    cancelScheduledValues(quand) {
      p.programme.push({ quoi: 'annule', quand })
      return p
    },
  }
  return p
}

export function creerFauxContexte(sampleRate = 44_100): FauxContexte {
  const liaisons: FauxContexte['liaisons'] = []
  const noeuds: FauxNoeud[] = []
  const demarrages: FauxContexte['demarrages'] = []

  function noeud(genre: string, champs: Record<string, unknown> = {}): FauxNoeud {
    const n = {
      genre,
      ...champs,
      connect(cible: FauxNoeud | FauxParam) {
        liaisons.push({ de: n, vers: cible })
        return cible
      },
      disconnect(cible?: FauxNoeud | FauxParam) {
        for (let i = liaisons.length - 1; i >= 0; i--) {
          if (liaisons[i].de === n && (cible === undefined || liaisons[i].vers === cible)) {
            liaisons.splice(i, 1)
          }
        }
      },
    } as FauxNoeud
    noeuds.push(n)
    return n
  }

  const ctx: FauxContexte = {
    currentTime: 0,
    sampleRate,
    state: 'running',
    destination: noeud('destination'),
    liaisons,
    noeuds,
    demarrages,
    tamponDecode: null,

    avancer(secondes: number) {
      ctx.currentTime += secondes
    },

    createGain: () => noeud('gain', { gain: param(1) }),

    createBiquadFilter: () =>
      noeud('biquad', { type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) }),

    createConvolver: () => noeud('convolution', { buffer: null, normalize: true }),

    createDynamicsCompressor: () =>
      noeud('limiteur', {
        threshold: param(-24),
        knee: param(30),
        ratio: param(12),
        attack: param(0.003),
        release: param(0.25),
      }),

    createAnalyser: () =>
      noeud('analyseur', {
        fftSize: 2048,
        getFloatTimeDomainData: (d: Float32Array) => d.fill(0),
      }),

    createDelay: (max = 1) => noeud('retard', { delayTime: param(0), maxDelayTime: max }),

    createOscillator: () => {
      const o = noeud('oscillateur', {
        type: 'sine',
        frequency: param(440),
        detune: param(0),
      })
      o.start = (quand = ctx.currentTime) => demarrages.push({ noeud: o, quand })
      o.stop = () => {}
      return o
    },

    createBufferSource: () => {
      const s = noeud('source', {
        buffer: null,
        loop: false,
        playbackRate: param(1),
        onended: null,
      })
      s.start = (quand = ctx.currentTime) => demarrages.push({ noeud: s, quand })
      s.stop = () => {}
      return s
    },

    createBuffer(canaux: number, longueur: number, taux: number) {
      const donnees = Array.from({ length: canaux }, () => new Float32Array(longueur))
      return {
        numberOfChannels: canaux,
        length: longueur,
        sampleRate: taux,
        duration: longueur / taux,
        getChannelData: (c: number) => donnees[c],
      } as unknown as AudioBuffer
    },

    decodeAudioData(_octets: ArrayBuffer) {
      return ctx.tamponDecode
        ? Promise.resolve(ctx.tamponDecode)
        : Promise.reject(new Error('rien à décoder'))
    },

    resume: () => Promise.resolve(),
    close: () => {
      ctx.state = 'closed'
      return Promise.resolve()
    },
  }

  return ctx
}

/**
 * Le chemin le plus court d'un nœud à un autre, en genres, liaisons à l'appui.
 * Rend `null` si les deux ne sont pas reliés — c'est ce qu'on veut lire quand
 * un test échoue : « ils ne se parlent pas », pas une longueur de tableau.
 */
export function cheminDe(
  ctx: FauxContexte,
  depuis: FauxNoeud,
  vers: FauxNoeud,
): FauxNoeud[] | null {
  const file: FauxNoeud[][] = [[depuis]]
  const vus = new Set<FauxNoeud>([depuis])
  while (file.length) {
    const chemin = file.shift()!
    const dernier = chemin[chemin.length - 1]
    if (dernier === vers) return chemin
    for (const l of ctx.liaisons) {
      const suite = l.vers as FauxNoeud
      if (l.de === dernier && suite && 'genre' in suite && !vus.has(suite)) {
        vus.add(suite)
        file.push([...chemin, suite])
      }
    }
  }
  return null
}

/** Les genres d'un chemin, pour une assertion qui se lit. */
export function genres(chemin: FauxNoeud[] | null): string[] {
  return (chemin ?? []).map((n) => n.genre)
}
