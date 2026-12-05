import { boucler, bruitBlanc, bruitRose } from './bruit'
import type { Chaine } from './chaine'
import { HorlogeDistance } from './distance'
import type { Reglages } from './reglages'

/**
 * Le monde qui s'entend.
 *
 * Trois choses durent — le plancher, le roulement, le vent — et se règlent
 * par leur gain à chaque image. Trois choses arrivent — les joints de rail,
 * le déclic du réverbère, les ailes de l'oiseau — et se programment à
 * l'instant près.
 *
 * Rien ici n'a d'horloge à soi. Les joints tombent à la **distance**, que
 * `HorlogeDistance` intègre depuis la vitesse que la scène émet : c'est
 * pourquoi ils s'arrêtent avec le sol sans que personne ne les arrête.
 *
 * Tout entre dans `chaine.entree` et nulle part ailleurs. Une voix branchée
 * en direct sur la sortie sauterait le limiteur, et c'est exactement ce qu'il
 * est là pour empêcher.
 */

/** Constantes de timbre. Trouvées à l'oreille, elles ne sont pas réglables. */
const GRAVE_HZ = 90
const GRAVE_COURSE = 200
const SIFFLEMENT_HZ = 2600
const VENT_HZ = 420
const VENT_RESPIRATION = 0.07
const VENT_AMPLEUR = 160
const CRISSEMENT_HZ = 2600
const DECLIC_HZ = 3000
const BOURDON_HZ = [100, 101.7, 201]

export class Monde {
  private readonly ctx: BaseAudioContext
  private readonly entree: AudioNode
  private readonly reg: Reglages
  private readonly blanc: AudioBuffer
  private readonly horloge: HorlogeDistance

  private readonly gPlancher: GainNode
  private readonly fGrave: BiquadFilterNode
  private readonly gGrave: GainNode
  private readonly gSifflement: GainNode
  private readonly gVent: GainNode
  private readonly fCrissement: BiquadFilterNode
  private readonly gCrissement: GainNode
  private readonly gBourdon: GainNode

  private derniereVitesse = 0

  constructor(chaine: Chaine, reglages: Reglages) {
    this.ctx = chaine.ctx
    this.entree = chaine.entree
    this.reg = { ...reglages }
    this.horloge = new HorlogeDistance(reglages)

    const ctx = this.ctx
    this.blanc = bruitBlanc(ctx)
    const rose = bruitRose(ctx)

    // --- le plancher : rien n'est jamais dans le silence absolu ---
    this.gPlancher = ctx.createGain()
    this.gPlancher.gain.value = this.reg.plancher
    boucler(ctx, rose).connect(this.gPlancher)
    this.gPlancher.connect(this.entree)

    // --- le roulement : deux bandes, une grave et une qui siffle ---
    this.fGrave = ctx.createBiquadFilter()
    this.fGrave.type = 'bandpass'
    this.fGrave.frequency.value = GRAVE_HZ + 5
    this.fGrave.Q.value = 0.7
    this.gGrave = ctx.createGain()
    this.gGrave.gain.value = 0
    boucler(ctx, rose).connect(this.fGrave)
    this.fGrave.connect(this.gGrave)
    this.gGrave.connect(this.entree)

    const fSifflement = ctx.createBiquadFilter()
    fSifflement.type = 'bandpass'
    fSifflement.frequency.value = SIFFLEMENT_HZ
    fSifflement.Q.value = 0.6
    this.gSifflement = ctx.createGain()
    this.gSifflement.gain.value = 0
    boucler(ctx, rose).connect(fSifflement)
    fSifflement.connect(this.gSifflement)
    this.gSifflement.connect(this.entree)

    // --- le vent sur la crête : là même quand le train dort ---
    const fVent = ctx.createBiquadFilter()
    fVent.type = 'bandpass'
    fVent.frequency.value = VENT_HZ
    fVent.Q.value = 0.8
    this.gVent = ctx.createGain()
    this.gVent.gain.value = this.reg.vent
    boucler(ctx, rose).connect(fVent)
    fVent.connect(this.gVent)
    this.gVent.connect(this.entree)
    // Il respire : un balancement lent, jamais le même deux fois de suite.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = VENT_RESPIRATION
    const ampleur = ctx.createGain()
    ampleur.gain.value = VENT_AMPLEUR
    lfo.connect(ampleur)
    ampleur.connect(fVent.frequency)
    lfo.start()

    /*
     * --- le crissement du freinage, à zéro ---
     * Entendu et refusé : le freinage ne s'entend plus que par le roulement
     * qui descend, ce qui est plus juste et moins appuyé. La voix reste
     * montée, et `crissement` la tient à zéro — si on la supprimait, le jour
     * où quelqu'un remettrait le réglage il n'y aurait rien derrière.
     */
    this.fCrissement = ctx.createBiquadFilter()
    this.fCrissement.type = 'bandpass'
    this.fCrissement.frequency.value = 3400
    this.fCrissement.Q.value = 9
    this.gCrissement = ctx.createGain()
    this.gCrissement.gain.value = 0
    boucler(ctx, this.blanc).connect(this.fCrissement)
    this.fCrissement.connect(this.gCrissement)
    this.gCrissement.connect(this.entree)

    /*
     * --- le bourdon de la lanterne, à zéro ---
     * Même histoire : une lampe à huile ne bourdonne pas. Seul le déclic de
     * l'interrupteur est resté.
     */
    this.gBourdon = ctx.createGain()
    this.gBourdon.gain.value = 0
    for (const f of BOURDON_HZ) {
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
  }

  /* Ce que le panneau de développement lit, et ce que les tests regardent. */
  get gainDuPlancher(): number {
    return this.gPlancher.gain.value
  }
  get gainDuRoulement(): number {
    return this.gGrave.gain.value
  }
  get gainDuSifflement(): number {
    return this.gSifflement.gain.value
  }
  get gainDuVent(): number {
    return this.gVent.gain.value
  }
  get gainDuCrissement(): number {
    return this.gCrissement.gain.value
  }
  get gainDuBourdon(): number {
    return this.gBourdon.gain.value
  }

  /**
   * Une image de plus. `vitesse` va de 0 à 1 ; `dt` est le temps écoulé sur
   * l'horloge du son, déjà borné par l'appelant.
   */
  suivre(vitesse: number, dt: number): void {
    const t = this.ctx.currentTime
    const v = Math.max(0, Math.min(1, vitesse))

    this.gGrave.gain.setTargetAtTime(this.reg.grave * Math.pow(v, 0.8), t, 0.08)
    // Le sifflement ne vient qu'avec la vitesse : au ralenti il n'y a qu'un
    // grondement, et c'est ce qui fait la différence entre rouler et démarrer.
    this.gSifflement.gain.setTargetAtTime(this.reg.sifflement * v * v, t, 0.08)
    this.fGrave.frequency.setTargetAtTime(GRAVE_HZ + GRAVE_COURSE * v, t, 0.1)

    // Le freinage : une décélération, et seulement à basse vitesse. `crissement`
    // valant zéro, `force` vaut zéro — le calcul reste pour que le réglage ait
    // encore un sens le jour où on le rouvrirait.
    const acceleration = dt > 0 ? (v - this.derniereVitesse) / dt : 0
    this.derniereVitesse = v
    const freine = acceleration < -0.002 && v > 0.02 && v < 0.6
    const force = freine
      ? this.reg.crissement * (1 - v / 0.6) * Math.min(1, -acceleration * 40)
      : 0
    this.gCrissement.gain.setTargetAtTime(force, t, freine ? 0.25 : 0.5)
    this.fCrissement.frequency.setTargetAtTime(CRISSEMENT_HZ + 1800 * v, t, 0.3)

    // Les joints, par paires : deux essieux sous le même bogie.
    for (const decalage of this.horloge.avancer(v, dt)) {
      // Le second essieu frappe un peu moins fort que le premier.
      const premier = decalage < this.reg.ecart
      this.joint(t + decalage, premier ? v : v * 0.8)
    }
  }

  /** Le réverbère d'« ailleurs » : un déclic, et le bourdon qui s'en va. */
  declic(allume: boolean): void {
    const t = this.ctx.currentTime
    this.eclat(t, this.reg.voix * this.reg.declic, DECLIC_HZ, 7, 0.02, 0.03)
    this.gBourdon.gain.setTargetAtTime(
      allume ? this.reg.voix * this.reg.bourdon : 0,
      t,
      allume ? 0.4 : 0.8,
    )
  }

  /**
   * L'oiseau qu'on fait tomber. Depuis le soir du 5 décembre 2026, il ne
   * reste **que le fil et l'atterrissage** : le fil vibre à l'envol comme à
   * la pose (`cableVol`), il s'écrase pour de bon (`chute`), et ce sont les
   * **ailes** qui sont passées à zéro. L'inverse exact de ce qui était écrit
   * ici le matin même.
   */
  oiseau(): void {
    const t = this.ctx.currentTime
    this.cable(t)
    this.ailes(t + 0.04, 5)
    this.chute(t + 0.42)
    // Il se relève et repart : le fil vibre une seconde fois quand il se pose.
    this.ailes(t + 1.9, 7)
    this.cable(t + 2.5)
  }

  /** Un curseur du panneau de développement a bougé. */
  regler(cle: keyof Reglages, valeur: number): void {
    if (!(cle in this.reg)) return
    this.reg[cle] = valeur
    const t = this.ctx.currentTime
    if (cle === 'plancher') this.gPlancher.gain.setTargetAtTime(valeur, t, 0.1)
    else if (cle === 'vent') this.gVent.gain.setTargetAtTime(valeur, t, 0.2)
    // L'horloge garde sa propre copie des deux : sans ce renvoi, les curseurs
    // du pas et de l'écart ne changeraient rien à ce qu'on entend. Elle sait
    // elle-même ne rien bousculer quand le pas n'a pas bougé.
    else if (cle === 'pas' || cle === 'ecart') this.horloge.regler(this.reg.pas, this.reg.ecart)
  }

  /* ------------------------------------------------------------------ */

  /** Un joint de rail : un claquement, et le coup sourd sous la caisse. */
  private joint(quand: number, force: number): void {
    const gain = this.reg.joints * (0.25 + 0.75 * force)
    if (gain <= 0.0001) return

    this.eclat(quand, gain, 900 + 500 * force, 5, 0.06, 0.08)

    const o = this.ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(78, quand)
    o.frequency.exponentialRampToValueAtTime(48, quand + 0.09)
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(gain * 0.8, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.1)
    o.connect(env)
    env.connect(this.entree)
    o.start(quand)
    o.stop(quand + 0.12)
  }

  /** Les battements d'ailes : des éclats de bruit qui s'espacent. */
  private ailes(quand: number, coups: number): void {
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
      env.gain.linearRampToValueAtTime(
        this.reg.voix * this.reg.ailes * (1 - i / (coups + 2)),
        q + 0.012,
      )
      env.gain.exponentialRampToValueAtTime(0.0001, q + 0.07)
      s.connect(f)
      f.connect(env)
      env.connect(this.entree)
      s.start(q)
      s.stop(q + 0.09)
    }
  }

  /**
   * L'atterrissage. C'était un balayage de sinusoïde — une hauteur qui
   * descend, donc un bruitage de dessin animé. Réécrit en bruit étouffé, il a
   * été éteint un temps, puis rallumé le 5 décembre 2026 au soir, et fort :
   * c'est cette version-là, un coup sourd de 130 ms, qu'elle a gardée.
   */
  private chute(quand: number): void {
    const gain = this.reg.voix * this.reg.chute
    if (gain <= 0) return
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(260, quand)
    f.frequency.exponentialRampToValueAtTime(110, quand + 0.1)
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(gain, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.13)
    s.connect(f)
    f.connect(env)
    env.connect(this.entree)
    s.start(quand)
    s.stop(quand + 0.16)
  }

  /**
   * Le fil télégraphique. Une corde de Karplus-Strong : une ligne à
   * retard rebouclée sur elle-même.
   *
   * Le nombre qui compte est `0.88`. À `0.965`, ça **divergeait** : un
   * passe-bas biquad de Q = 1 relève d'environ +1,3 dB autour de sa coupure,
   * le gain de boucle valait donc ~1,12, et la corde montait de 12 % par
   * aller-retour — 36 000 fois le signal en une seconde, puis au-delà. C'est
   * ça qu'elle a entendu et appelé « affreux » : pas un son mal dessiné, une
   * boucle qui s'emballe. Le `Q` à 0,0001 enlève la bosse, et l'extinction
   * forcée à 1,4 s est un garde-fou de plus.
   */
  private cable(quand: number): void {
    const gain = this.reg.voix * this.reg.cableVol
    if (gain <= 0) return
    const freq = Math.max(60, this.reg.cable)
    const retard = this.ctx.createDelay(0.05)
    retard.delayTime.value = 1 / freq
    const reinjection = this.ctx.createGain()
    reinjection.gain.value = 0.88
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2200
    lp.Q.value = 0.0001
    const sortie = this.ctx.createGain()
    sortie.gain.value = gain
    retard.connect(lp)
    lp.connect(reinjection)
    reinjection.connect(retard)
    retard.connect(sortie)
    sortie.connect(this.entree)

    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(1, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + 0.006)
    s.connect(env)
    env.connect(retard)
    s.start(quand)
    s.stop(quand + 0.02)

    sortie.gain.setValueAtTime(gain, quand + 0.6)
    sortie.gain.exponentialRampToValueAtTime(0.0001, quand + 1.4)
  }

  /** Un éclat de bruit dans un résonateur : le motif de tous les coups brefs. */
  private eclat(
    quand: number,
    gain: number,
    frequence: number,
    q: number,
    extinction: number,
    fin: number,
  ): void {
    if (gain <= 0) return
    const s = this.ctx.createBufferSource()
    s.buffer = this.blanc
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = frequence
    f.Q.value = q
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(gain, quand)
    env.gain.exponentialRampToValueAtTime(0.0001, quand + extinction)
    s.connect(f)
    f.connect(env)
    env.connect(this.entree)
    s.start(quand)
    s.stop(quand + fin)
  }
}
