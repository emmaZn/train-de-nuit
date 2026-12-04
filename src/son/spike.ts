/**
 * JETABLE — le spike du son, 25 novembre 2026, branche `spike-son`.
 *
 * Ne s'allume que derrière `?son`. Rien ici n'est du code de production : pas
 * de test, pas d'i18n, pas d'accessibilité, le panneau est en DOM brut et les
 * nombres sont des premières valeurs posées à l'aveugle — je n'entends pas ce
 * que je fabrique.
 *
 * Il sert à une seule chose : **entendre**, sur la vraie scène et sur la vraie
 * courbe de freinage, ce que donne une chaîne commune — même bande, même
 * espace, même plancher de bruit — traversée par :
 *
 *   - le roulement et le vent, calculés (du bruit filtré qui suit la vitesse) ;
 *   - les joints de rail, déclenchés **à la distance** et non au temps ;
 *   - le long crissement du freinage, qui sort tout seul de la décélération ;
 *   - une voix : l'oiseau qui tombe, le câble qui vibre.
 *
 * Chaque son a une bascule « synthèse / échantillon » : on dépose un fichier
 * dans le panneau, il passe par la même chaîne, et on compare à l'oreille.
 */
import type { Scene } from '@/scene/Scene'

/* ------------------------------------------------------------------ */
/* La matière : des tampons de bruit                                    */
/* ------------------------------------------------------------------ */

/** Bruit blanc, pour les coups brefs. */
function bruitBlanc(ctx: AudioContext, secondes = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secondes), ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/**
 * Bruit rose (Paul Kellet), pour tout ce qui dure : il a autant d'énergie par
 * octave, donc il ne siffle pas comme le blanc. C'est le plancher de la
 * chaîne, et la matière du roulement.
 */
function bruitRose(ctx: AudioContext, secondes = 6): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secondes), ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  return buf
}

/**
 * L'espace : une réponse impulsionnelle fabriquée, pas une cathédrale. Une
 * vallée de nuit et un quai couvert — court, sombre, avec une amorce de
 * silence pour que le premier reflet arrive après le son.
 */
function espaceDeLaNuit(ctx: AudioContext, duree = 0.55, amorce = 0.012): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * duree)
  const silence = Math.floor(ctx.sampleRate * amorce)
  const buf = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < n; i++) {
      if (i < silence) { d[i] = 0; continue }
      const t = (i - silence) / (n - silence)
      // Décroissance franche, et le grave traîne plus que l'aigu.
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6)
    }
  }
  return buf
}

/* ------------------------------------------------------------------ */
/* Le moteur                                                           */
/* ------------------------------------------------------------------ */

type Source = 'synthese' | 'echantillon'

/**
 * Quatre câbles, parce que le premier était « affreux ».
 *
 * `corde` est celui du 25 novembre : une corde pincée, donc **une note** — et
 * une note, dans un site qui ne veut rien de musical, c'est probablement là
 * que ça casse. Les trois autres enlèvent la hauteur : `frisson` garde la
 * vibration sans la note, `sourd` ne garde que la masse, `rien` ôte le câble.
 */
type Cable = 'corde' | 'frisson' | 'sourd' | 'rien'

/**
 * Quatre musiques, plus un fichier.
 *
 * Le risque d'une musique de fond est connu : elle fait passer un lieu où
 * l'on est à un film qu'on nous montre. Les trois premières s'y exposent
 * chacune autrement ; `grain` est mon pari, parce qu'elle ne pose pas une
 * couche étrangère : son accord n'est joué par aucun instrument, il est
 * **filtré dans le bruit du site** — la même matière que la poussière et le
 * massif, pliée en accord.
 *
 * Et `fichier` est là pour la seule chose que je ne peux pas fabriquer : une
 * vraie musique, écrite par quelqu'un. Elle passe par la même chaîne.
 */
type Musique = 'rien' | 'piano' | 'grain' | 'bourdon' | 'gouttes' | 'fichier'

/** Tout ce que les curseurs règlent. Ce sont ces valeurs-là qu'on se renvoie. */
const REGLAGES = {
  // **Ses valeurs du 4 décembre 2026, réglées à l'oreille.** Elles font foi :
  // je n'entends rien, elle oui. Quatre sons sont à zéro, et c'est un choix,
  // pas un oubli — le crissement du freinage, le bourdon de la lanterne, le
  // câble de l'oiseau et son atterrissage. Ne pas les « réparer ».
  maitre: 0.44,
  bande: 6300,       // le haut de la bande commune, en Hz
  espace: 0.45,      // part d'espace : elle l'a plus que doublée
  plancher: 0.005,   // le bruit de fond, remis après l'avoir retiré
  grave: 0.53,       // le roulement
  sifflement: 0.11,  // le frottement des rails, qui ne vient qu'avec la vitesse
  vent: 0.25,
  joints: 0.46,      // le volume d'un joint
  pas: 0.25,         // la distance entre deux joints (secondes à pleine vitesse)
  ecart: 0.275,      // l'écart des deux essieux d'un bogie
  crissement: 0,     // éteint : le freinage ne s'entend que par le roulement
  voix: 0.5,         // le maître des voix
  cable: 70,         // la hauteur du câble, en Hz (sans effet : volume à zéro)
  declic: 2,         // l'interrupteur du réverbère, poussé au maximum
  bourdon: 0,        // éteint : la lanterne allumée ne s'entend pas
  cableVol: 0,       // éteint : l'oiseau ne fait plus vibrer le fil
  ailes: 0.5,        // il ne reste que les ailes
  chute: 0,          // éteint : il ne s'écrase plus
  musVol: 0.39,      // la musique, montée
  tonique: 110,      // sans effet tant que la musique est un fichier
  densite: 1.5,
  lointain: 1400,    // le passe-bas qui met la musique derrière le monde
}

type Reglages = typeof REGLAGES

class Son {
  readonly ctx: AudioContext
  readonly reg: Reglages = { ...REGLAGES }
  readonly source: Record<'joint' | 'voix', Source> = { joint: 'synthese', voix: 'synthese' }
  /** Son choix du 4 décembre — sans effet tant que `cableVol` est à zéro. */
  variante: Cable = 'corde'
  /** La musique en essai. `piano` est le morceau qu'elle a apporté le 4 décembre. */
  musique: Musique = 'piano'
  /**
   * La musique respire avec le train au lieu de couler à débit constant.
   * C'est ce qui la rattache au monde : elle enfle quand on roule, elle se
   * retire à quai. Une bande-son, elle, ne saurait pas que le train freine.
   */
  suitLeTrain = true
  readonly echantillons: Partial<Record<'joint' | 'voix', AudioBuffer>> = {}

  private readonly blanc: AudioBuffer
  private readonly rose: AudioBuffer

  /** La chaîne commune : tout passe par là, quelle que soit la provenance. */
  private readonly entree: GainNode
  private readonly passeHaut: BiquadFilterNode
  private readonly passeBas: BiquadFilterNode
  private readonly sec: GainNode
  private readonly mouille: GainNode
  private readonly maitre: GainNode

  private readonly gPlancher: GainNode
  private readonly fGrave: BiquadFilterNode
  private readonly gGrave: GainNode
  private readonly gSifflement: GainNode
  private readonly gVent: GainNode
  private readonly fCrissement: BiquadFilterNode
  private readonly gCrissement: GainNode
  private readonly gBourdon: GainNode
  /** La musique : son volume, et le passe-bas qui la tient derrière le monde. */
  private readonly gMusique: GainNode
  private readonly fMusique: BiquadFilterNode
  /** Ce que la musique courante a posé, à défaire quand on en change. */
  private vivants: { arreter: () => void }[] = []
  private minuterie: number | null = null
  private fichier: AudioBuffer | null = null
  /**
   * De combien il faut relever le morceau pour qu'il pèse comme mes musiques
   * calculées. Mesuré sur le fichier, pas réglé à la main : un morceau
   * masterisé sort à ~0,07 de RMS, là où une bande étroite de bruit sort à
   * ~0,5 pour le même gain. Sans ça, `musVol` ne veut pas dire la même chose
   * selon le caractère choisi — et le piano passait quatre fois **sous** le
   * bruit du monde.
   */
  private gainFichier = 1
  /** JETABLE : la mesure, parce que je n'entends rien. */
  private readonly analyseur: AnalyserNode
  coups = 0
  /** JETABLE : la dernière force du crissement, pour la mesurer. */
  dernierCrissement = 0

  /** La distance parcourue, intégrée ici : les joints sont à la distance. */
  private distance = 0
  private dernierJoint = 0
  private derniereVitesse = 0
  private dernierInstant = 0

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.blanc = bruitBlanc(ctx)
    this.rose = bruitRose(ctx)

    // --- la chaîne ---
    this.entree = ctx.createGain()
    this.passeHaut = ctx.createBiquadFilter()
    this.passeHaut.type = 'highpass'
    this.passeHaut.frequency.value = 55
    this.passeBas = ctx.createBiquadFilter()
    this.passeBas.type = 'lowpass'
    this.passeBas.frequency.value = this.reg.bande
    this.sec = ctx.createGain()
    this.mouille = ctx.createGain()
    this.maitre = ctx.createGain()
    this.maitre.gain.value = this.reg.maitre
    const conv = ctx.createConvolver()
    conv.buffer = espaceDeLaNuit(ctx)
    this.sec.gain.value = 1 - this.reg.espace
    this.mouille.gain.value = this.reg.espace

    this.entree.connect(this.passeHaut)
    this.passeHaut.connect(this.passeBas)
    this.passeBas.connect(this.sec)
    this.passeBas.connect(this.mouille)
    this.mouille.connect(conv)
    conv.connect(this.maitre)
    this.sec.connect(this.maitre)
    // Un limiteur en bout de chaîne. Il ne fait rien tant que rien ne déborde,
    // et il existe parce que je règle à l'aveugle : une boucle qui s'emballe
    // ne doit pas arriver jusqu'à ses oreilles. À rediscuter pour de vrai.
    const limiteur = ctx.createDynamicsCompressor()
    limiteur.threshold.value = -6
    limiteur.knee.value = 0
    limiteur.ratio.value = 20
    limiteur.attack.value = 0.002
    limiteur.release.value = 0.2
    this.maitre.connect(limiteur)
    limiteur.connect(ctx.destination)
    this.analyseur = ctx.createAnalyser()
    this.analyseur.fftSize = 2048
    // Mesuré **après** le limiteur : ce que le haut-parleur reçoit vraiment.
    limiteur.connect(this.analyseur)

    // --- le plancher : rien n'est jamais dans le silence absolu ---
    this.gPlancher = ctx.createGain()
    this.gPlancher.gain.value = this.reg.plancher
    this.boucle(this.rose).connect(this.gPlancher)
    this.gPlancher.connect(this.entree)

    // --- le roulement : deux bandes, une grave et une qui siffle ---
    this.fGrave = ctx.createBiquadFilter()
    this.fGrave.type = 'bandpass'
    this.fGrave.frequency.value = 95
    this.fGrave.Q.value = 0.7
    this.gGrave = ctx.createGain()
    this.gGrave.gain.value = 0
    this.boucle(this.rose).connect(this.fGrave)
    this.fGrave.connect(this.gGrave)
    this.gGrave.connect(this.entree)

    const fSiff = ctx.createBiquadFilter()
    fSiff.type = 'bandpass'
    fSiff.frequency.value = 2600
    fSiff.Q.value = 0.6
    this.gSifflement = ctx.createGain()
    this.gSifflement.gain.value = 0
    this.boucle(this.rose).connect(fSiff)
    fSiff.connect(this.gSifflement)
    this.gSifflement.connect(this.entree)

    // --- le vent sur la crête : là même quand le train dort ---
    const fVent = ctx.createBiquadFilter()
    fVent.type = 'bandpass'
    fVent.frequency.value = 420
    fVent.Q.value = 0.8
    this.gVent = ctx.createGain()
    this.gVent.gain.value = this.reg.vent
    this.boucle(this.rose).connect(fVent)
    fVent.connect(this.gVent)
    this.gVent.connect(this.entree)
    // Il respire : un balancement lent, jamais le même deux fois de suite.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const prof = ctx.createGain()
    prof.gain.value = 160
    lfo.connect(prof)
    prof.connect(fVent.frequency)
    lfo.start()

    // --- le crissement du freinage : il sort de la décélération ---
    this.fCrissement = ctx.createBiquadFilter()
    this.fCrissement.type = 'bandpass'
    this.fCrissement.frequency.value = 3400
    this.fCrissement.Q.value = 9
    this.gCrissement = ctx.createGain()
    this.gCrissement.gain.value = 0
    this.boucle(this.blanc).connect(this.fCrissement)
    this.fCrissement.connect(this.gCrissement)
    this.gCrissement.connect(this.entree)

    // --- le bourdon de la lanterne, à « ailleurs » ---
    this.gBourdon = ctx.createGain()
    this.gBourdon.gain.value = 0
    for (const f of [100, 101.7, 201]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = f > 150 ? 0.12 : 0.5
      o.connect(g)
      g.connect(this.gBourdon)
      o.start()
    }
    this.gBourdon.connect(this.entree)

    // --- la musique : même chaîne que tout le reste, avec un voile de plus ---
    this.gMusique = ctx.createGain()
    this.gMusique.gain.value = 0
    this.fMusique = ctx.createBiquadFilter()
    this.fMusique.type = 'lowpass'
    this.fMusique.frequency.value = this.reg.lointain
    this.fMusique.Q.value = 0.0001
    this.gMusique.connect(this.fMusique)
    this.fMusique.connect(this.entree)

    this.dernierInstant = ctx.currentTime
    this.poserLaMusique()
  }

  /**
   * Une corde pincée, réglable : le modèle du câble, mais utilisable ailleurs.
   * Réinjection à 0,9 et aucune bosse au filtre — la leçon du 26 novembre.
   */
  pincer(freq: number, quand: number, gain: number, sortie: AudioNode): void {
    const d = this.ctx.createDelay(0.05)
    d.delayTime.value = 1 / Math.max(60, freq)
    const fb = this.ctx.createGain()
    fb.gain.value = 0.9
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    // 1800 gardait le claquement de l'attaque : une note qui commence par un
    // coup. À 900 il reste la corde, et la note s'ouvre au lieu de frapper.
    lp.frequency.value = 900
    lp.Q.value = 0.0001
    const out = this.ctx.createGain()
    out.gain.value = gain
    d.connect(lp); lp.connect(fb); fb.connect(d)
    d.connect(out); out.connect(sortie)
    const src = this.ctx.createBufferSource()
    src.buffer = this.blanc
    const env = this.ctx.createGain()
    // Mesuré : l'excitation à pleine échelle, reprise par la boucle, montait à
    // 0,54 — au-dessus du seuil du limiteur. Chaque note écrasait le monde le
    // temps de passer. Et une attaque instantanée s'entend comme un coup : on
    // la monte en 3 ms.
    env.gain.setValueAtTime(0, quand)
    env.gain.linearRampToValueAtTime(0.6, quand + 0.003)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.008)
    src.connect(env); env.connect(d)
    src.start(quand); src.stop(quand + 0.02)
    out.gain.setValueAtTime(gain, quand + 1.2)
    out.gain.exponentialRampToValueAtTime(0.0001, quand + 2.6)
    window.setTimeout(() => { out.disconnect(); fb.disconnect(); lp.disconnect() }, 3200)
  }

  /* ---------------- la musique ---------------- */

  /** Une gamme pentatonique mineure, en demi-tons depuis la tonique. */
  private static readonly GAMME = [0, 3, 5, 7, 10, 12, 15, 19]

  private note(demitons: number): number {
    return this.reg.tonique * Math.pow(2, demitons / 12)
  }

  /** On change de musique : on défait la précédente avant de poser la suivante. */
  poserLaMusique(): void {
    this.taireLaMusique()
    if (this.musique === 'grain') this.musiqueDeGrain()
    if (this.musique === 'bourdon') this.musiqueBourdon()
    if (this.musique === 'gouttes') this.musiqueGouttes()
    if (this.musique === 'fichier' || this.musique === 'piano') this.musiqueFichier()
  }

  taireLaMusique(): void {
    if (this.minuterie !== null) {
      window.clearTimeout(this.minuterie)
      this.minuterie = null
    }
    for (const v of this.vivants) v.arreter()
    this.vivants = []
  }

  /**
   * `grain` — l'accord n'est joué par rien : il est **filtré dans le bruit**.
   * Quatre bandes très étroites sur les notes de l'accord, chacune ouverte et
   * refermée par sa propre horloge lente : les notes se lèvent et se couchent
   * sans jamais tomber ensemble, donc sans mesure. C'est la matière du site,
   * pliée en accord.
   */
  private musiqueDeGrain(): void {
    const voix = [0, 7, 12, 15]
    voix.forEach((demitons, i) => {
      const src = this.ctx.createBufferSource()
      src.buffer = this.rose
      src.loop = true
      const f = this.ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = this.note(demitons)
      f.Q.value = 34
      const g = this.ctx.createGain()
      g.gain.value = 0
      // Chaque voix respire sur sa propre horloge : 17 s, 23 s, 29 s, 37 s.
      const lfo = this.ctx.createOscillator()
      lfo.frequency.value = 1 / [17, 23, 29, 37][i]
      // Mesuré le 27 novembre : à 1,7 ± 1,5 la musique sortait **sept fois**
      // plus fort que le monde entier (0,053 de moyenne contre 0,0075), et ses
      // pointes touchaient le limiteur. Une bande très étroite sur du bruit
      // rose demande beaucoup moins qu'on ne croit.
      const prof = this.ctx.createGain()
      prof.gain.value = 0.17
      const socle = this.ctx.createConstantSource()
      socle.offset.value = 0.19
      lfo.connect(prof)
      prof.connect(g.gain)
      socle.connect(g.gain)
      src.connect(f); f.connect(g); g.connect(this.gMusique)
      src.start(); lfo.start(); socle.start()
      this.vivants.push({ arreter: () => { src.stop(); lfo.stop(); socle.stop(); g.disconnect() } })
    })
  }

  /** `bourdon` — trois notes tenues, très basses, qui battent entre elles. */
  private musiqueBourdon(): void {
    const voix = [0, 7, 12]
    voix.forEach((demitons, i) => {
      const o = this.ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = this.note(demitons) * (1 + (i - 1) * 0.0012)
      const f = this.ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 600
      f.Q.value = 0.0001
      const g = this.ctx.createGain()
      g.gain.value = 0.15 / (i + 1)
      o.connect(f); f.connect(g); g.connect(this.gMusique)
      o.start()
      this.vivants.push({ arreter: () => { o.stop(); g.disconnect() } })
    })
  }

  /**
   * `gouttes` — des notes seules, rares, qui tombent et traînent. Aucune
   * mesure : l'écart entre deux notes est tiré à chaque fois.
   */
  private musiqueGouttes(): void {
    let vivant = true
    const suivante = () => {
      if (!vivant) return
      const demitons = Son.GAMME[Math.floor(Math.random() * Son.GAMME.length)]
      this.pincer(this.note(demitons), this.ctx.currentTime + 0.02, 0.015, this.gMusique)
      const attente = this.reg.densite * (600 + Math.random() * 900)
      this.minuterie = window.setTimeout(suivante, attente)
    }
    this.minuterie = window.setTimeout(suivante, 400)
    this.vivants.push({ arreter: () => { vivant = false } })
  }

  /**
   * `fichier` — une vraie musique, par la même chaîne.
   *
   * **Pas `src.loop = true`.** Un MP3 décodé porte le silence que l'encodeur
   * ajoute au début et à la fin : en boucle sèche, ça fait un trou puis une
   * reprise franche, toutes les deux minutes. On enchaîne donc deux passages
   * qui se croisent sur `FONDU` secondes — la reprise ne s'entend plus, et le
   * raccord musical non plus.
   */
  private static readonly FONDU = 2.5
  /** sin et cos : leur somme des carrés fait 1, donc la puissance ne bouge pas. */
  private static readonly COURBE_MONTEE = new Float32Array(
    Array.from({ length: 64 }, (_, i) => Math.sin((Math.PI / 2) * (i / 63))),
  )
  private static readonly COURBE_DESCENTE = new Float32Array(
    Array.from({ length: 64 }, (_, i) => Math.cos((Math.PI / 2) * (i / 63))),
  )

  private musiqueFichier(): void {
    const buf = this.fichier
    if (!buf) return
    const F = Son.FONDU
    const pas = Math.max(F + 1, buf.duration - F)
    let vivant = true
    let prochain = this.ctx.currentTime + 0.05

    const lancer = (quand: number) => {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const g = this.ctx.createGain()
      // Croisement à **puissance constante**, pas en ligne droite : deux
      // passages d'un même morceau ne sont pas en phase, donc deux rampes
      // droites creusent le raccord au milieu. Mesuré sur une boucle courte :
      // le creux passe de 0,74 à 0,84 du niveau moyen (−2,6 dB → −1,5 dB).
      // Le reste tient dans le tremblement propre du signal, qui va déjà de
      // 0,87 à 1,12 de sa moyenne.
      const plein = this.gainFichier
      g.gain.setValueCurveAtTime(Son.COURBE_MONTEE.map((x) => x * plein), quand, F)
      g.gain.setValueAtTime(plein, quand + F)
      g.gain.setValueCurveAtTime(
        Son.COURBE_DESCENTE.map((x) => x * plein),
        quand + pas - F,
        F,
      )
      src.connect(g); g.connect(this.gMusique)
      src.start(quand)
      src.stop(quand + pas + 0.1)
      this.vivants.push({ arreter: () => { try { src.stop() } catch { /* déjà fini */ } } })
    }

    /**
     * La boucle ne tient pas sur une seule minuterie de deux minutes.
     *
     * Un onglet qui passe derrière voit ses minuteries bridées — jusqu'à une
     * par minute —, et un `setTimeout` de 115 s y arrive en retard, donc après
     * le silence. On regarde donc souvent, et on **programme à l'avance** :
     * l'horloge du son est la seule qui ne dérive pas. Si on arrive quand
     * même en retard, on repart de maintenant plutôt que de programmer dans
     * le passé — ce que l'API jouerait d'un coup, au milieu du fondu.
     */
    const veiller = () => {
      if (!vivant) return
      const t = this.ctx.currentTime
      if (prochain < t) prochain = t + 0.05
      while (prochain < t + 5) {
        lancer(prochain)
        prochain += pas - F
      }
      this.minuterie = window.setTimeout(veiller, 1000)
    }
    veiller()
    this.vivants.push({ arreter: () => { vivant = false } })
  }

  /**
   * Le morceau du site. Chargé seulement quand le son s'ouvre : il ne doit
   * jamais peser sur la première image (le relevé de l'étape 5 : l'écran
   * d'attente n'attend que 120 ko).
   */
  async chargerLePiano(): Promise<boolean> {
    try {
      const rep = await fetch('/assets/son/piano.mp3')
      if (!rep.ok) return false
      this.poserLeFichier(await this.ctx.decodeAudioData(await rep.arrayBuffer()))
      return true
    } catch {
      return false
    }
  }

  async chargerMusique(f: File): Promise<void> {
    this.poserLeFichier(await this.ctx.decodeAudioData(await f.arrayBuffer()))
    this.musique = 'fichier'
    this.poserLaMusique()
  }

  /** Le RMS du morceau, échantillonné : un point sur sept suffit à le dire. */
  private poserLeFichier(buf: AudioBuffer): void {
    const d = buf.getChannelData(0)
    let somme = 0
    let n = 0
    for (let i = 0; i < d.length; i += 7) { somme += d[i] * d[i]; n++ }
    const rms = Math.sqrt(somme / Math.max(1, n))
    this.gainFichier = Math.min(20, Math.max(0.5, 0.49 / Math.max(0.001, rms)))
    this.fichier = buf
  }

  /** Le niveau de sortie, en RMS : la preuve qu'il sort quelque chose. */
  niveau(): number {
    const d = new Float32Array(this.analyseur.fftSize)
    this.analyseur.getFloatTimeDomainData(d)
    let somme = 0
    for (const v of d) somme += v * v
    return Math.sqrt(somme / d.length)
  }

  private boucle(buf: AudioBuffer): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource()
    s.buffer = buf
    s.loop = true
    s.start()
    return s
  }

  /** Un curseur a bougé. */
  appliquer(cle: keyof Reglages, v: number): void {
    this.reg[cle] = v
    const t = this.ctx.currentTime
    if (cle === 'maitre') this.maitre.gain.setTargetAtTime(v, t, 0.05)
    if (cle === 'bande') this.passeBas.frequency.setTargetAtTime(v, t, 0.05)
    if (cle === 'espace') {
      this.sec.gain.setTargetAtTime(1 - v, t, 0.05)
      this.mouille.gain.setTargetAtTime(v, t, 0.05)
    }
    if (cle === 'plancher') this.gPlancher.gain.setTargetAtTime(v, t, 0.1)
    if (cle === 'lointain') this.fMusique.frequency.setTargetAtTime(v, t, 0.1)
    // La tonique change l'accord : il faut le reposer.
    if (cle === 'tonique') this.poserLaMusique()
    if (cle === 'vent') this.gVent.gain.setTargetAtTime(v, t, 0.2)
  }

  /**
   * Appelé à chaque image par la scène, avec la vitesse du train (0 à 1).
   * C'est ici qu'on intègre la distance : les joints n'ont pas d'horloge à
   * eux, ils ont celle du sol — comme les roues et le massif.
   */
  suivre(vitesse: number): void {
    const t = this.ctx.currentTime
    const dt = Math.min(0.1, Math.max(0, t - this.dernierInstant))
    this.dernierInstant = t
    this.distance += vitesse * dt

    const v = Math.max(0, Math.min(1, vitesse))
    this.gGrave.gain.setTargetAtTime(this.reg.grave * Math.pow(v, 0.8), t, 0.08)
    // Le sifflement ne vient qu'avec la vitesse : au ralenti il n'y a qu'un grondement.
    this.gSifflement.gain.setTargetAtTime(this.reg.sifflement * v * v, t, 0.08)
    this.fGrave.frequency.setTargetAtTime(90 + 200 * v, t, 0.1)

    // Le freinage : une décélération, et seulement à basse vitesse.
    const acc = dt > 0 ? (v - this.derniereVitesse) / dt : 0
    this.derniereVitesse = v
    const freine = acc < -0.002 && v > 0.02 && v < 0.6
    const force = freine ? this.reg.crissement * (1 - v / 0.6) * Math.min(1, -acc * 40) : 0
    this.dernierCrissement = force
    this.gCrissement.gain.setTargetAtTime(force, t, freine ? 0.25 : 0.5)
    this.fCrissement.frequency.setTargetAtTime(2600 + 1800 * v, t, 0.3)

    // La musique respire avec le train, ou coule à débit constant.
    const voulu = this.musique === 'rien' ? 0 : this.reg.musVol
    this.gMusique.gain.setTargetAtTime(
      this.suitLeTrain ? voulu * (0.35 + 0.65 * v) : voulu,
      t,
      0.5,
    )

    // Les joints, par paires : deux essieux sous le même bogie.
    const pas = Math.max(0.03, this.reg.pas)
    while (this.distance - this.dernierJoint >= pas) {
      this.dernierJoint += pas
      const quand = t + 0.01
      this.coups += 1
      this.joint(quand, v)
      this.joint(quand + this.reg.ecart, v * 0.8)
    }
  }

  /** Un joint de rail. */
  joint(quand: number, force: number): void {
    const g = this.reg.joints * (0.25 + 0.75 * force)
    if (g <= 0.0001) return
    if (this.source.joint === 'echantillon' && this.echantillons.joint) {
      this.jouerEchantillon(this.echantillons.joint, quand, g)
      return
    }
    // Le claquement : un éclat de bruit dans un résonateur.
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 900 + 500 * force
    f.Q.value = 5
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(g, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.06)
    s.connect(f); f.connect(env); env.connect(this.entree)
    s.start(quand); s.stop(quand + 0.08)
    // Et le coup sourd, sous la caisse.
    const o = this.ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(78, quand)
    o.frequency.exponentialRampToValueAtTime(48, quand + 0.09)
    const go = this.ctx.createGain()
    go.gain.setValueAtTime(g * 0.8, quand)
    go.gain.exponentialRampToValueAtTime(0.0001, quand + 0.1)
    o.connect(go); go.connect(this.entree)
    o.start(quand); o.stop(quand + 0.12)
  }

  /** L'oiseau qu'on fait tomber : le câble, les ailes, l'atterrissage. */
  oiseau(): void {
    const t = this.ctx.currentTime
    if (this.source.voix === 'echantillon' && this.echantillons.voix) {
      this.jouerEchantillon(this.echantillons.voix, t + 0.01, this.reg.voix)
      return
    }
    this.cable(t)
    this.ailes(t + 0.04, 5)
    this.chute(t + 0.42)
    // Il se relève et repart : le câble vibre une seconde fois quand il se pose.
    this.ailes(t + 1.9, 7)
    this.cable(t + 2.5)
  }

  /** Le câble qui vibre, dans la variante en essai. */
  cable(quand: number): void {
    if (this.variante === 'rien') return
    if (this.variante === 'frisson') return this.cableFrisson(quand)
    if (this.variante === 'sourd') return this.cableSourd(quand)
    this.cableCorde(quand)
  }

  /**
   * `frisson` — la vibration sans la note. Du bruit pris dans une bande
   * étroite autour de la hauteur du câble : on entend que quelque chose vibre,
   * sans pouvoir chanter la note. La bande tremble un peu, sinon c'est un
   * sifflet.
   */
  private cableFrisson(quand: number): void {
    const freq = Math.max(60, this.reg.cable)
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = 16
    const tremble = this.ctx.createOscillator()
    tremble.frequency.value = 9
    const prof = this.ctx.createGain()
    prof.gain.value = freq * 0.06
    tremble.connect(prof)
    prof.connect(f.frequency)
    tremble.start(quand)
    tremble.stop(quand + 0.9)
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(0, quand)
    env.gain.linearRampToValueAtTime(this.reg.voix * this.reg.cableVol, quand + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.75)
    s.connect(f); f.connect(env); env.connect(this.entree)
    s.start(quand); s.stop(quand + 0.8)
  }

  /** `sourd` — plus de hauteur du tout : la masse du câble, et c'est fini. */
  private cableSourd(quand: number): void {
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(400, quand)
    f.frequency.exponentialRampToValueAtTime(150, quand + 0.25)
    f.Q.value = 1
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(0, quand)
    env.gain.linearRampToValueAtTime(this.reg.voix * this.reg.cableVol, quand + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.3)
    s.connect(f); f.connect(env); env.connect(this.entree)
    s.start(quand); s.stop(quand + 0.35)
  }

  /** `corde` — celui du 25 novembre : Karplus-Strong, donc une note. */
  private cableCorde(quand: number): void {
    const freq = Math.max(60, this.reg.cable)
    const d = this.ctx.createDelay(0.05)
    d.delayTime.value = 1 / freq
    const fb = this.ctx.createGain()
    // 0,965 **divergeait**. Un passe-bas biquad de Q = 1 relève d'environ
    // +1,3 dB autour de sa coupure : le gain de boucle valait donc ~1,12, et
    // la corde montait de 12 % par aller-retour — 36 000 fois le signal en une
    // seconde, puis au-delà. C'est ça que l'oreille a appelé « affreux » :
    // pas un son mal dessiné, une boucle qui s'emballe.
    fb.gain.value = 0.88
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2200
    // Pas de bosse à la coupure : c'est elle qui faisait passer la boucle au-dessus de 1.
    lp.Q.value = 0.0001
    const out = this.ctx.createGain()
    out.gain.value = this.reg.voix * this.reg.cableVol
    d.connect(lp); lp.connect(fb); fb.connect(d)
    d.connect(out); out.connect(this.entree)
    // L'excitation : quelques millisecondes de bruit, et c'est tout.
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(1, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.006)
    s.connect(env); env.connect(d)
    s.start(quand); s.stop(quand + 0.02)
    // Garde-fou : la corde s'éteint d'office, même si la boucle se tenait mal.
    out.gain.setValueAtTime(out.gain.value, quand + 0.6)
    out.gain.exponentialRampToValueAtTime(0.0001, quand + 1.4)
    window.setTimeout(() => { out.disconnect(); fb.disconnect(); lp.disconnect() }, 1800)
  }

  ailes(quand: number, coups: number): void {
    for (let i = 0; i < coups; i++) {
      const q = quand + i * (0.07 + i * 0.012)
      const s = this.ctx.createBufferSource()
      s.buffer = this.blanc
      s.loop = true
      const f = this.ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 2400 - i * 90
      f.Q.value = 1.6
      const env = this.ctx.createGain()
      env.gain.setValueAtTime(0, q)
      env.gain.linearRampToValueAtTime(this.reg.voix * this.reg.ailes * (1 - i / (coups + 2)), q + 0.012)
      env.gain.exponentialRampToValueAtTime(0.0001, q + 0.07)
      s.connect(f); f.connect(env); env.connect(this.entree)
      s.start(q); s.stop(q + 0.09)
    }
  }

  /**
   * L'atterrissage. C'était un balayage de sinusoïde — une hauteur qui
   * descend, donc un bruitage de dessin animé. C'est maintenant du bruit
   * étouffé : un corps qui tombe sur le dos, pas un ressort.
   */
  chute(quand: number): void {
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(260, quand)
    f.frequency.exponentialRampToValueAtTime(110, quand + 0.1)
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(this.reg.voix * this.reg.chute, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.13)
    s.connect(f); f.connect(env); env.connect(this.entree)
    s.start(quand); s.stop(quand + 0.16)
  }

  /** Le réverbère : un déclic, et le bourdon qui s'en va ou revient. */
  reverbere(allume: boolean): void {
    const t = this.ctx.currentTime
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    const f = this.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 3000
    f.Q.value = 7
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(this.reg.voix * this.reg.declic, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.02)
    s.connect(f); f.connect(env); env.connect(this.entree)
    s.start(t); s.stop(t + 0.03)
    this.gBourdon.gain.setTargetAtTime(allume ? this.reg.voix * this.reg.bourdon : 0, t, allume ? 0.4 : 0.8)
  }

  private jouerEchantillon(buf: AudioBuffer, quand: number, gain: number): void {
    const s = this.ctx.createBufferSource()
    s.buffer = buf
    const g = this.ctx.createGain()
    g.gain.value = gain
    s.connect(g); g.connect(this.entree)
    s.start(quand)
  }

  async charger(cle: 'joint' | 'voix', fichier: File): Promise<void> {
    const brut = await fichier.arrayBuffer()
    this.echantillons[cle] = await this.ctx.decodeAudioData(brut)
    this.source[cle] = 'echantillon'
  }
}

/* ------------------------------------------------------------------ */
/* Le panneau : des curseurs qu'elle bouge, parce que je n'entends rien */
/* ------------------------------------------------------------------ */

const CURSEURS: { cle: keyof Reglages; nom: string; min: number; max: number; pas: number }[] = [
  { cle: 'maitre', nom: 'volume', min: 0, max: 1, pas: 0.01 },
  { cle: 'bande', nom: 'bande (Hz)', min: 1500, max: 16000, pas: 100 },
  { cle: 'espace', nom: 'espace', min: 0, max: 0.6, pas: 0.01 },
  { cle: 'plancher', nom: 'plancher', min: 0, max: 0.02, pas: 0.001 },
  { cle: 'grave', nom: 'roulement', min: 0, max: 1.2, pas: 0.01 },
  { cle: 'sifflement', nom: 'sifflement', min: 0, max: 1, pas: 0.01 },
  { cle: 'vent', nom: 'vent', min: 0, max: 0.6, pas: 0.01 },
  { cle: 'crissement', nom: 'crissement', min: 0, max: 1, pas: 0.01 },
  { cle: 'joints', nom: 'joints', min: 0, max: 1.2, pas: 0.01 },
  { cle: 'pas', nom: 'pas des joints', min: 0.08, max: 1.6, pas: 0.01 },
  { cle: 'ecart', nom: 'écart du bogie', min: 0.03, max: 0.4, pas: 0.005 },
  { cle: 'voix', nom: 'voix (oiseau…)', min: 0, max: 1.2, pas: 0.01 },
  { cle: 'cable', nom: 'câble (Hz)', min: 70, max: 400, pas: 1 },
  { cle: 'cableVol', nom: 'câble (volume)', min: 0, max: 1.6, pas: 0.02 },
  { cle: 'ailes', nom: 'ailes', min: 0, max: 1.6, pas: 0.02 },
  { cle: 'chute', nom: 'atterrissage', min: 0, max: 1.6, pas: 0.02 },
  { cle: 'musVol', nom: 'musique', min: 0, max: 0.8, pas: 0.01 },
  { cle: 'tonique', nom: 'tonique (Hz)', min: 55, max: 330, pas: 1 },
  { cle: 'densite', nom: 'gouttes : écart (s)', min: 0.5, max: 12, pas: 0.5 },
  { cle: 'lointain', nom: 'musique au loin (Hz)', min: 300, max: 12000, pas: 100 },
  { cle: 'declic', nom: 'déclic du réverbère', min: 0, max: 2, pas: 0.02 },
  { cle: 'bourdon', nom: 'bourdon de la lanterne', min: 0, max: 0.4, pas: 0.005 },
]

const CSS = `
.spike-son{position:fixed;left:12px;bottom:12px;z-index:9999;width:268px;
  font:11px/1.5 ui-monospace,"JetBrains Mono",monospace;color:#ececf0;
  background:rgba(10,10,12,.92);border:1px solid rgba(236,236,240,.25);
  padding:10px 12px 12px;backdrop-filter:blur(6px);user-select:none}
.spike-son h4{margin:0 0 8px;font:inherit;letter-spacing:.14em;text-transform:uppercase;
  opacity:.6;cursor:pointer;display:flex;justify-content:space-between}
.spike-son[data-plie="oui"] .spike-corps{display:none}
.spike-son button{font:inherit;color:inherit;background:transparent;
  border:1px solid rgba(236,236,240,.35);padding:4px 8px;cursor:pointer;margin:0 4px 4px 0}
.spike-son button:hover{background:rgba(236,236,240,.12)}
.spike-son button[aria-pressed="true"]{background:#ececf0;color:#0b0b0c}
.spike-son label{display:block;margin:6px 0 0;opacity:.75}
.spike-son label span{float:right;opacity:.6}
.spike-son input[type=range]{width:100%;height:14px;accent-color:#ececf0;margin:1px 0 0}
.spike-son .ouvrir{width:100%;padding:8px;margin:4px 0 2px;letter-spacing:.1em}
.spike-son .note{opacity:.45;margin:8px 0 0;line-height:1.45}
.spike-son .ligne{display:flex;align-items:center;gap:6px;margin-top:8px}
.spike-son .ligne > b{font-weight:400;opacity:.75;flex:1}
`

export function monterSpikeSon(scene: Scene): void {
  // JETABLE : les trois places possibles pour les commandes (`?barre=a|b|c`).
  const barre = new URLSearchParams(location.search).get('barre')
  if (barre === 'a' || barre === 'b' || barre === 'c') {
    void import('./barre').then((m) => m.monterLaBarre(barre))
  }

  const style = document.createElement('style')
  style.textContent = CSS
  document.head.append(style)

  const boite = document.createElement('div')
  boite.className = 'spike-son'
  boite.dataset.plie = 'non'
  boite.innerHTML = `
    <h4>son · spike jetable <em style="font-style:normal;opacity:.5">▾</em></h4>
    <div class="spike-corps">
      <button class="ouvrir" type="button">ouvrir le son</button>
      <div class="reglages" hidden></div>
      <p class="note">
        Sur iPhone, l'interrupteur silencieux coupe tout : c'est le premier
        endroit à regarder s'il n'y a rien.
      </p>
    </div>`
  document.body.append(boite)

  const titre = boite.querySelector('h4') as HTMLElement
  titre.onclick = () => {
    boite.dataset.plie = boite.dataset.plie === 'oui' ? 'non' : 'oui'
  }

  const bouton = boite.querySelector('.ouvrir') as HTMLButtonElement
  const reglages = boite.querySelector('.reglages') as HTMLElement

  let son: Son | null = null

  bouton.onclick = async () => {
    if (son) {
      // Deuxième clic : on coupe.
      await son.ctx.close()
      son = null
      bouton.textContent = 'ouvrir le son'
      reglages.hidden = true
      return
    }
    const ctx = new AudioContext()
    await ctx.resume()
    son = new Son(ctx)
    // JETABLE : pour mesurer depuis la console ce que l'oreille juge.
    ;(window as unknown as { son: Son }).son = son
    // Le morceau arrive après coup : le reste du son joue déjà pendant ce temps.
    void son.chargerLePiano().then((bon) => {
      if (bon && son?.musique === 'piano') son.poserLaMusique()
    })
    bouton.textContent = 'couper le son'
    reglages.hidden = false
    if (!reglages.childElementCount) peupler(reglages, () => son)
  }

  // La scène parle, le son écoute. Rien dans l'autre sens.
  scene.on('roulement', (vitesse: number) => son?.suivre(vitesse))
  scene.on('birdFell', () => son?.oiseau())
  scene.on('reverbere', (allume: boolean) => son?.reverbere(allume))
}

function peupler(hote: HTMLElement, obtenir: () => Son | null): void {
  for (const c of CURSEURS) {
    const label = document.createElement('label')
    const valeur = document.createElement('span')
    const input = document.createElement('input')
    input.type = 'range'
    input.min = String(c.min)
    input.max = String(c.max)
    input.step = String(c.pas)
    input.value = String(REGLAGES[c.cle])
    valeur.textContent = String(REGLAGES[c.cle])
    input.oninput = () => {
      const v = Number(input.value)
      valeur.textContent = String(v)
      obtenir()?.appliquer(c.cle, v)
    }
    label.append(c.nom, valeur, input)
    hote.append(label)
  }

  // Les deux bascules synthèse / échantillon, avec leur dépôt de fichier.
  for (const [cle, nom] of [['joint', 'joints'], ['voix', 'oiseau']] as const) {
    const ligne = document.createElement('div')
    ligne.className = 'ligne'
    const titre = document.createElement('b')
    titre.textContent = nom
    const bSynth = document.createElement('button')
    bSynth.type = 'button'
    bSynth.textContent = 'synthèse'
    bSynth.setAttribute('aria-pressed', 'true')
    const bEch = document.createElement('button')
    bEch.type = 'button'
    bEch.textContent = 'fichier…'
    const choix = document.createElement('input')
    choix.type = 'file'
    choix.accept = 'audio/*'
    choix.hidden = true
    const poser = (s: Source) => {
      const son = obtenir()
      if (!son) return
      if (s === 'echantillon' && !son.echantillons[cle]) { choix.click(); return }
      son.source[cle] = s
      bSynth.setAttribute('aria-pressed', String(s === 'synthese'))
      bEch.setAttribute('aria-pressed', String(s === 'echantillon'))
    }
    bSynth.onclick = () => poser('synthese')
    bEch.onclick = () => poser('echantillon')
    choix.onchange = async () => {
      const f = choix.files?.[0]
      const son = obtenir()
      if (!f || !son) return
      await son.charger(cle, f)
      bEch.textContent = f.name.slice(0, 12)
      poser('echantillon')
    }
    ligne.append(titre, bSynth, bEch, choix)
    hote.append(ligne)
  }

  // --- l'oiseau, démonté : chaque morceau se joue seul, et le câble a quatre
  //     façons d'être. C'est le seul endroit où elle a dit « affreux ». ---
  const cables: { cle: Cable; nom: string }[] = [
    { cle: 'frisson', nom: 'frisson' },
    { cle: 'sourd', nom: 'sourd' },
    { cle: 'corde', nom: 'corde' },
    { cle: 'rien', nom: 'rien' },
  ]
  const ligneCable = document.createElement('div')
  ligneCable.className = 'ligne'
  const titreCable = document.createElement('b')
  titreCable.textContent = 'câble'
  ligneCable.append(titreCable)
  const boutonsCable: HTMLButtonElement[] = []
  for (const c of cables) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = c.nom
    b.setAttribute('aria-pressed', String(c.cle === 'frisson'))
    b.onclick = () => {
      const son = obtenir()
      if (!son) return
      son.variante = c.cle
      for (const autre of boutonsCable) autre.setAttribute('aria-pressed', String(autre === b))
      if (c.cle !== 'rien') son.cable(son.ctx.currentTime + 0.02)
    }
    boutonsCable.push(b)
    ligneCable.append(b)
  }
  hote.append(ligneCable)

  const ligneEssai = document.createElement('div')
  ligneEssai.className = 'ligne'
  const titreEssai = document.createElement('b')
  titreEssai.textContent = 'écouter'
  ligneEssai.append(titreEssai)
  const essais: [string, (son: Son) => void][] = [
    ['câble', (son) => son.cable(son.ctx.currentTime + 0.02)],
    ['ailes', (son) => son.ailes(son.ctx.currentTime + 0.02, 5)],
    ['chute', (son) => son.chute(son.ctx.currentTime + 0.02)],
    ['tout', (son) => son.oiseau()],
  ]
  for (const [nom, jouer] of essais) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = nom
    b.onclick = () => {
      const son = obtenir()
      if (son) jouer(son)
    }
    ligneEssai.append(b)
  }
  hote.append(ligneEssai)

  // --- la musique : quatre caractères, un fichier, et sa respiration ---
  const musiques: { cle: Musique; nom: string }[] = [
    { cle: 'piano', nom: 'piano' },
    { cle: 'grain', nom: 'grain' },
    { cle: 'bourdon', nom: 'bourdon' },
    { cle: 'gouttes', nom: 'gouttes' },
    { cle: 'rien', nom: 'rien' },
  ]
  const ligneMusique = document.createElement('div')
  ligneMusique.className = 'ligne'
  const titreMusique = document.createElement('b')
  titreMusique.textContent = 'musique'
  ligneMusique.append(titreMusique)
  const boutonsMusique: HTMLButtonElement[] = []
  const marquer = (cle: Musique) => {
    for (const b of boutonsMusique) b.setAttribute('aria-pressed', String(b.dataset.cle === cle))
  }
  for (const m of musiques) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = m.nom
    b.dataset.cle = m.cle
    b.setAttribute('aria-pressed', String(m.cle === 'piano'))
    b.onclick = () => {
      const son = obtenir()
      if (!son) return
      son.musique = m.cle
      son.poserLaMusique()
      marquer(m.cle)
    }
    boutonsMusique.push(b)
    ligneMusique.append(b)
  }
  hote.append(ligneMusique)

  const ligneAir = document.createElement('div')
  ligneAir.className = 'ligne'
  const titreAir = document.createElement('b')
  titreAir.textContent = 'un vrai morceau'
  const bFichier = document.createElement('button')
  bFichier.type = 'button'
  bFichier.textContent = 'fichier…'
  const choixMusique = document.createElement('input')
  choixMusique.type = 'file'
  choixMusique.accept = 'audio/*'
  choixMusique.hidden = true
  bFichier.onclick = () => choixMusique.click()
  choixMusique.onchange = async () => {
    const f = choixMusique.files?.[0]
    const son = obtenir()
    if (!f || !son) return
    await son.chargerMusique(f)
    bFichier.textContent = f.name.slice(0, 12)
    bFichier.setAttribute('aria-pressed', 'true')
    marquer('fichier')
  }
  const bSuit = document.createElement('button')
  bSuit.type = 'button'
  bSuit.textContent = 'suit le train'
  bSuit.setAttribute('aria-pressed', 'true')
  bSuit.onclick = () => {
    const son = obtenir()
    if (!son) return
    son.suitLeTrain = !son.suitLeTrain
    bSuit.setAttribute('aria-pressed', String(son.suitLeTrain))
  }
  ligneAir.append(titreAir, bFichier, choixMusique, bSuit)
  hote.append(ligneAir)

  // Ce qu'elle me renvoie : ses valeurs, pas ses mots.
  const copier = document.createElement('button')
  copier.type = 'button'
  copier.textContent = 'copier les réglages'
  copier.style.marginTop = '10px'
  copier.onclick = async () => {
    const son = obtenir()
    if (!son) return
    await navigator.clipboard.writeText(
      JSON.stringify(
        { ...son.reg, _cable: son.variante, _musique: son.musique, _suitLeTrain: son.suitLeTrain },
        null,
        2,
      ),
    )
    copier.textContent = 'copié ✓'
    window.setTimeout(() => { copier.textContent = 'copier les réglages' }, 1500)
  }
  hote.append(copier)
}
