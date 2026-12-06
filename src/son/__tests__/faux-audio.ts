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
  /** Les courbes posées, à l'instant où le fil audio les a vraiment prises. */
  courbes: Array<{ debut: number; fin: number }>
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
  /**
   * De combien le fil audio est **en avance** sur le `currentTime` que lit le
   * fil principal, en secondes.
   *
   * Ce n'est pas un détail d'implémentation : `currentTime` est publié à la
   * fin de chaque tranche de rendu, et le fil audio a déjà commencé la
   * suivante. Programmer quelque chose pile sur `currentTime`, c'est donc le
   * programmer **dans le passé** — mesuré dans Chrome 158 le 6 décembre 2026,
   * une tranche de 128 échantillons à 48 kHz, soit 2,7 ms.
   *
   * Zéro par défaut : les tests qui ne regardent pas le temps ne doivent pas
   * payer pour celui-ci.
   */
  avanceDuFilAudio: number

  /** Fait avancer l'horloge du son, la seule que le moteur regarde. */
  avancer(secondes: number): void
  /** Déclaré explicitement : les tests s'en servent pour fabriquer un morceau. */
  createBuffer(canaux: number, longueur: number, taux: number): AudioBuffer
  [cle: string]: unknown
}

/**
 * Un paramètre, avec les deux règles que Chrome applique vraiment.
 *
 * **Le calage.** Une courbe programmée dans le passé ne part pas dans le
 * passé : son début est ramené à l'instant du fil audio, et elle finit donc
 * d'autant plus tard.
 *
 * **Le recouvrement.** Poser une valeur à l'intérieur de l'intervalle d'une
 * courbe lève `NotSupportedError`. Les deux ensemble font le défaut du
 * 6 décembre 2026 : un passage programmé pile sur `currentTime` est calé un
 * poil plus loin, la valeur posée juste après la fin du fondu tombe alors
 * *dans* la courbe, et toute la musique meurt dans un `catch`.
 */
function param(valeur = 0, maintenant: () => number = () => 0): FauxParam {
  function cale(quand: number): number {
    return Math.max(quand, maintenant())
  }
  function refuserDansUneCourbe(quand: number, quoi: string): void {
    for (const c of p.courbes) {
      if (quand >= c.debut && quand <= c.fin) {
        const e = new Error(
          `Failed to execute '${quoi}' on 'AudioParam': ${quoi}(..., ${quand}) ` +
            `overlaps setValueCurveAtTime(..., ${c.debut}, ${c.fin - c.debut})`,
        )
        e.name = 'NotSupportedError'
        throw e
      }
    }
  }
  const p: FauxParam = {
    value: valeur,
    programme: [],
    courbes: [],
    setValueAtTime(v, quand) {
      refuserDansUneCourbe(cale(quand), 'setValueAtTime')
      p.programme.push({ quoi: 'valeur', quand, valeur: v })
      p.value = v
      return p
    },
    linearRampToValueAtTime(v, quand) {
      refuserDansUneCourbe(cale(quand), 'linearRampToValueAtTime')
      p.programme.push({ quoi: 'rampe', quand, valeur: v })
      p.value = v
      return p
    },
    exponentialRampToValueAtTime(v, quand) {
      refuserDansUneCourbe(cale(quand), 'exponentialRampToValueAtTime')
      p.programme.push({ quoi: 'rampe-exp', quand, valeur: v })
      p.value = v
      return p
    },
    setTargetAtTime(v, quand) {
      p.programme.push({ quoi: 'cible', quand, valeur: v })
      p.value = v
      return p
    },
    setValueCurveAtTime(courbe, quand, duree) {
      const debut = cale(quand)
      refuserDansUneCourbe(debut, 'setValueCurveAtTime')
      p.courbes.push({ debut, fin: debut + duree })
      p.programme.push({ quoi: 'courbe', quand, valeur: courbe[courbe.length - 1] })
      return p
    },
    cancelScheduledValues(quand) {
      p.courbes = p.courbes.filter((c) => c.fin < quand)
      p.programme.push({ quoi: 'annule', quand })
      return p
    },
  }
  return p
}

export function creerFauxContexte(sampleRate = 44_100): FauxContexte {
  /** L'instant du **fil audio**, celui qui décide, et non celui qu'on lit. */
  const maintenant = () => ctx.currentTime + ctx.avanceDuFilAudio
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
    avanceDuFilAudio: 0,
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

    createGain: () => noeud('gain', { gain: param(1, maintenant) }),

    createBiquadFilter: () =>
      noeud('biquad', {
        type: 'lowpass',
        frequency: param(350, maintenant),
        Q: param(1, maintenant),
        gain: param(0, maintenant),
      }),

    createConvolver: () => noeud('convolution', { buffer: null, normalize: true }),

    createDynamicsCompressor: () =>
      noeud('limiteur', {
        threshold: param(-24, maintenant),
        knee: param(30, maintenant),
        ratio: param(12, maintenant),
        attack: param(0.003, maintenant),
        release: param(0.25, maintenant),
      }),

    createAnalyser: () =>
      noeud('analyseur', {
        fftSize: 2048,
        getFloatTimeDomainData: (d: Float32Array) => d.fill(0),
      }),

    createDelay: (max = 1) => noeud('retard', { delayTime: param(0, maintenant), maxDelayTime: max }),

    createOscillator: () => {
      const o = noeud('oscillateur', {
        type: 'sine',
        frequency: param(440, maintenant),
        detune: param(0, maintenant),
      })
      o.start = (quand = ctx.currentTime) => demarrages.push({ noeud: o, quand })
      o.stop = () => {}
      return o
    },

    createBufferSource: () => {
      const s = noeud('source', {
        buffer: null,
        loop: false,
        playbackRate: param(1, maintenant),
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
