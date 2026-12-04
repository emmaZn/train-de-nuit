import { espaceDeLaNuit } from './bruit'
import type { Reglages } from './reglages'

/**
 * La chaîne commune — la seule recette, passée sur toutes les sources.
 *
 * C'est la transposition exacte du grain (spec §1) : le site n'est pas fait
 * d'une matière calculée, il est fait de sources diverses qui passent toutes
 * par la même recette. Le roulement, le vent, les joints de rail, les ailes de
 * l'oiseau et le morceau de piano entrent tous ici, et c'est ce passage
 * commun — même bande, même espace, même plancher, même limiteur — qui fait
 * qu'ils appartiennent au même monde.
 *
 * L'ordre, et il n'est pas libre :
 *
 *     entrée → passe-haut 55 → passe-bas `bande` → sec ────────┐
 *                                                 └ mouillé → convolution → maître → limiteur → sortie
 *                                                                                           └→ analyseur
 */

/**
 * Le limiteur, en bout de chaîne.
 *
 * Il ne travaille jamais à ces valeurs : les pointes mesurées sont à 0,065
 * pour un seuil à 0,5. Il est là parce que le réglage se fait à l'aveugle du
 * côté du code — deux divergences ont déjà été mesurées pendant les essais,
 * dont une boucle de corde pincée qui partait à 1e23 en quelques secondes — et
 * qu'une boucle qui s'emballe ne doit pas arriver aux oreilles.
 */
const LIMITEUR = { seuil: -6, genou: 0, rapport: 20, attaque: 0.002, retour: 0.2 }

/** Sous cette fréquence, il n'y a plus de train, il y a du souffle de carton. */
const COUPE_GRAVE = 55

export class Chaine {
  readonly ctx: BaseAudioContext
  /** Là où toutes les voix se branchent. */
  readonly entree: GainNode

  private readonly passeBas: BiquadFilterNode
  private readonly sec: GainNode
  private readonly mouille: GainNode
  private readonly maitre: GainNode
  private readonly analyseur: AnalyserNode

  constructor(ctx: BaseAudioContext, reglages: Reglages) {
    this.ctx = ctx

    this.entree = ctx.createGain()

    const passeHaut = ctx.createBiquadFilter()
    passeHaut.type = 'highpass'
    passeHaut.frequency.value = COUPE_GRAVE

    this.passeBas = ctx.createBiquadFilter()
    this.passeBas.type = 'lowpass'
    this.passeBas.frequency.value = reglages.bande

    this.sec = ctx.createGain()
    this.mouille = ctx.createGain()
    this.sec.gain.value = 1 - reglages.espace
    this.mouille.gain.value = reglages.espace

    const convolution = ctx.createConvolver()
    convolution.buffer = espaceDeLaNuit(ctx)

    this.maitre = ctx.createGain()
    this.maitre.gain.value = reglages.maitre

    const limiteur = ctx.createDynamicsCompressor()
    limiteur.threshold.value = LIMITEUR.seuil
    limiteur.knee.value = LIMITEUR.genou
    limiteur.ratio.value = LIMITEUR.rapport
    limiteur.attack.value = LIMITEUR.attaque
    limiteur.release.value = LIMITEUR.retour

    this.analyseur = ctx.createAnalyser()
    this.analyseur.fftSize = 2048

    this.entree.connect(passeHaut)
    passeHaut.connect(this.passeBas)
    this.passeBas.connect(this.sec)
    this.passeBas.connect(this.mouille)
    this.mouille.connect(convolution)
    convolution.connect(this.maitre)
    this.sec.connect(this.maitre)
    this.maitre.connect(limiteur)
    limiteur.connect(ctx.destination)
    // Mesuré **après** le limiteur : ce que le haut-parleur reçoit vraiment,
    // et non ce qu'on lui a envoyé.
    limiteur.connect(this.analyseur)
  }

  /**
   * Un curseur du panneau de développement a bougé.
   *
   * La chaîne ne possède que trois réglages — le reste appartient au monde et
   * à la musique, et chacun n'écrit que les siens : deux objets qui écriraient
   * le même gain se marcheraient dessus en silence.
   */
  regler(cle: keyof Reglages, valeur: number): void {
    if (cle === 'maitre') this.maitre.gain.value = valeur
    else if (cle === 'bande') this.passeBas.frequency.value = valeur
    else if (cle === 'espace') {
      this.mouille.gain.value = valeur
      this.sec.gain.value = 1 - valeur
    }
  }

  /** Le niveau en sortie, en RMS. Sert au panneau de développement. */
  niveau(): number {
    const d = new Float32Array(this.analyseur.fftSize)
    this.analyseur.getFloatTimeDomainData(d)
    let somme = 0
    for (const v of d) somme += v * v
    return Math.sqrt(somme / d.length)
  }
}
