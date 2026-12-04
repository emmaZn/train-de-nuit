import type { Chaine } from './chaine'
import { gainDuFichier } from './mesure'
import { FONDU, pasDeBoucle, prochainsDeparts } from './ordonnanceur'
import type { Reglages } from './reglages'

/**
 * Le morceau du site.
 *
 * C'est le seul son qui ne se calcule pas — et c'est la règle, pas l'exception
 * à la règle : le site n'est pas fait d'une matière calculée, il est fait de
 * sources diverses qui passent toutes par la même recette (spec §1). Le piano
 * entre dans la même chaîne que le roulement et les joints, avec un voile de
 * plus qui le met derrière le monde.
 *
 * Elle respire avec le train : `0,35 + 0,65 × vitesse`. C'est ce qui la
 * rattache au voyage, et ce qui l'empêche d'être une bande-son — une
 * bande-son ne saurait pas que le train freine (spec §4).
 */

export const URL_MORCEAU = '/assets/son/piano.mp3'

/** Ce que la musique pèse à quai, en part de son volume en roulant. */
const A_QUAI = 0.35

/** Sinus et cosinus : leur somme des carrés fait 1, donc la puissance ne bouge
    pas pendant le croisement. Deux rampes droites creusaient le raccord de
    2,6 dB, parce que deux passages d'un même morceau ne sont pas en phase. */
const COURBE_MONTEE = new Float32Array(
  Array.from({ length: 64 }, (_, i) => Math.sin((Math.PI / 2) * (i / 63))),
)
const COURBE_DESCENTE = new Float32Array(
  Array.from({ length: 64 }, (_, i) => Math.cos((Math.PI / 2) * (i / 63))),
)

/** On regarde chaque seconde. Voir `ordonnanceur.ts` pour le pourquoi. */
const VEILLE = 1000

export class Musique {
  private readonly ctx: BaseAudioContext
  private readonly reg: Reglages
  private readonly volume: GainNode
  private readonly voile: BiquadFilterNode

  private tampon: AudioBuffer | null = null
  private gainMesure = 1
  private minuterie: ReturnType<typeof setTimeout> | null = null
  private prochain = 0
  private vivantes: AudioBufferSourceNode[] = []

  constructor(chaine: Chaine, reglages: Reglages) {
    this.ctx = chaine.ctx
    this.reg = { ...reglages }

    this.volume = this.ctx.createGain()
    this.volume.gain.value = 0

    // Le voile : la musique est *derrière* le monde, pas devant. Sans lui elle
    // se pose sur la scène au lieu de venir d'ailleurs.
    this.voile = this.ctx.createBiquadFilter()
    this.voile.type = 'lowpass'
    this.voile.frequency.value = this.reg.lointain
    this.voile.Q.value = 0.0001

    this.volume.connect(this.voile)
    this.voile.connect(chaine.entree)
  }

  /** Le volume courant, ce que le panneau de développement affiche. */
  get gain(): number {
    return this.volume.gain.value
  }

  /** De combien le fichier a été remonté, d'après sa propre mesure. */
  get gainDuFichier(): number {
    return this.gainMesure
  }

  /**
   * Va chercher le morceau et lance la boucle.
   *
   * Rien n'est demandé au réseau avant cet appel : le relevé de l'étape 5 a
   * ramené l'attente à 1298 ms et l'écran d'attente à 120 ko, et un morceau de
   * 3,7 Mo ne doit pas en reprendre un octet (spec §2, but 4).
   *
   * Rend `false` si le morceau n'arrive pas — 404, réseau coupé, fichier
   * indécodable. Le monde, lui, continue de sonner : la musique est un
   * supplément, pas la condition du reste.
   */
  async charger(url = URL_MORCEAU): Promise<boolean> {
    try {
      const reponse = await fetch(url)
      if (!reponse.ok) return false
      const tampon = await this.ctx.decodeAudioData(await reponse.arrayBuffer())
      this.gainMesure = gainDuFichier(tampon.getChannelData(0))
      this.tampon = tampon
      this.veiller()
      return true
    } catch {
      // Hors ligne, fichier absent, décodeur qui refuse : on se tait et le
      // reste du monde continue.
      return false
    }
  }

  /** Une image de plus : la musique suit le train. */
  suivre(vitesse: number): void {
    const v = Math.max(0, Math.min(1, vitesse))
    this.volume.gain.setTargetAtTime(
      this.reg.musVol * (A_QUAI + (1 - A_QUAI) * v),
      this.ctx.currentTime,
      0.5,
    )
  }

  /** Un curseur du panneau de développement a bougé. */
  regler(cle: keyof Reglages, valeur: number): void {
    if (cle !== 'musVol' && cle !== 'lointain') return
    this.reg[cle] = valeur
    if (cle === 'lointain') {
      this.voile.frequency.setTargetAtTime(valeur, this.ctx.currentTime, 0.1)
    }
  }

  /** Coupe la veille et tout ce qui joue. */
  arreter(): void {
    if (this.minuterie !== null) {
      clearTimeout(this.minuterie)
      this.minuterie = null
    }
    for (const src of this.vivantes) {
      try {
        src.stop()
      } catch {
        // Déjà fini : `stop` sur une source terminée lève, et ce n'est rien.
      }
    }
    this.vivantes = []
  }

  /* ------------------------------------------------------------------ */

  /**
   * La veille. Elle ne peut pas tenir sur une seule minuterie de deux minutes :
   * un onglet qui passe derrière voit les siennes bridées à une par minute, et
   * le passage suivant arriverait *après* le silence — précisément quand
   * personne ne regarde. On regarde donc chaque seconde, et on programme cinq
   * secondes à l'avance sur l'horloge du son, la seule qui ne dérive pas.
   */
  private veiller(): void {
    const tampon = this.tampon
    if (!tampon) return

    const { departs, suivant } = prochainsDeparts(
      this.ctx.currentTime,
      this.prochain || this.ctx.currentTime,
      tampon.duration,
    )
    this.prochain = suivant
    for (const quand of departs) this.lancer(tampon, quand)

    this.minuterie = setTimeout(() => this.veiller(), VEILLE)
  }

  /** Un passage de plus, qui monte en se croisant avec le précédent. */
  private lancer(tampon: AudioBuffer, quand: number): void {
    const pas = pasDeBoucle(tampon.duration)
    const src = this.ctx.createBufferSource()
    src.buffer = tampon

    const enveloppe = this.ctx.createGain()
    const plein = this.gainMesure
    enveloppe.gain.setValueCurveAtTime(
      COURBE_MONTEE.map((x) => x * plein),
      quand,
      FONDU,
    )
    enveloppe.gain.setValueAtTime(plein, quand + FONDU)
    enveloppe.gain.setValueCurveAtTime(
      COURBE_DESCENTE.map((x) => x * plein),
      quand + pas - FONDU,
      FONDU,
    )

    src.connect(enveloppe)
    enveloppe.connect(this.volume)
    src.start(quand)
    src.stop(quand + pas + 0.1)
    this.vivantes.push(src)
    // On ne garde que ce qui peut encore jouer : sinon la liste enfle d'un
    // objet toutes les deux minutes pendant toute la visite.
    if (this.vivantes.length > 4) this.vivantes.shift()
  }
}
