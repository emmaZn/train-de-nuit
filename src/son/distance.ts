import type { Reglages } from './reglages'

/**
 * La plus grande avance qu'on accepte d'un seul coup, en secondes.
 *
 * Un onglet laissé en arrière-plan voit ses minuteries bridées, puis revient
 * d'un bond : sans borne, dix minutes d'absence lâcheraient des milliers de
 * coups de joint dans la même image. Un dixième de seconde, c'est six images
 * à soixante par seconde — assez pour encaisser un hoquet, trop peu pour
 * faire une salve.
 */
export const DT_MAX = 0.1

/** En dessous, la boucle de `avancer` tournerait des milliers de fois. */
const PAS_MINIMUM = 0.03

/** Le temps, en secondes, entre l'instant courant et le premier essieu. */
const AMORCE = 0.01

/**
 * L'horloge de la distance.
 *
 * Le son n'a pas d'horloge à lui. Il intègre la vitesse que la scène émet à
 * chaque image, et ses joints de rail tombent **à la distance**, exactement
 * comme les roues avancent et comme le massif tourne (CONCEPT §6). Le train
 * s'arrête, la distance cesse de croître, les joints cessent : il n'y a rien
 * à couper, c'est le sol qui se tait.
 *
 * Rien ici ne connaît Web Audio : c'est de l'arithmétique, et c'est ce qui la
 * rend vérifiable sans oreilles.
 */
export class HorlogeDistance {
  private parcourue = 0
  private dernierJoint = 0
  private pas: number
  private ecart: number

  constructor(reglages: Pick<Reglages, 'pas' | 'ecart'>) {
    this.pas = Math.max(PAS_MINIMUM, reglages.pas)
    this.ecart = reglages.ecart
  }

  /**
   * Deux curseurs du panneau de développement ont bougé.
   *
   * L'écart ne touche pas la cadence : il se pose, et c'est tout. Le pas, lui,
   * demande de regarder ce qui attend derrière. Passer de 0,25 à 0,05 ferait
   * ressortir d'un coup tous les joints que l'ancien pas n'avait pas encore
   * franchis — une salve, exactement ce que `DT_MAX` empêche ailleurs.
   *
   * Mais **jeter** ce surplus était pire, et c'est ce que faisait la première
   * version : un `<input type=range>` émet à chaque pixel de glissement, et
   * chaque appel remettait le compteur à zéro. L'écart n'atteignait jamais le
   * pas : les joints se taisaient tant qu'elle tenait le curseur, c'est-à-dire
   * exactement pendant qu'elle les écoutait. On **borne** donc le surplus au
   * nouveau pas au lieu de le jeter : au plus un joint de retard, jamais de
   * salve, et rien ne change quand le pas ne change pas.
   */
  regler(pas: number, ecart: number): void {
    this.ecart = ecart
    const nouveau = Math.max(PAS_MINIMUM, pas)
    if (nouveau === this.pas) return
    this.pas = nouveau
    const enAttente = this.parcourue - this.dernierJoint
    if (enAttente > nouveau) this.dernierJoint = this.parcourue - nouveau
  }

  /** La distance parcourue depuis le début, dans l'unité de la vitesse. */
  get distance(): number {
    return this.parcourue
  }

  /**
   * Avance de `dt` secondes à `vitesse`, et rend les coups à programmer.
   *
   * Chaque joint franchi donne **deux** décalages, en secondes depuis
   * maintenant : l'essieu avant, puis l'arrière un `ecart` plus loin. Les
   * paires sortent dans l'ordre où les joints sont franchis ; à l'intérieur
   * d'une même image elles partent du même instant, comme dans le spike.
   */
  avancer(vitesse: number, dt: number): number[] {
    this.parcourue += Math.max(0, vitesse) * Math.min(DT_MAX, Math.max(0, dt))

    const coups: number[] = []
    while (this.parcourue - this.dernierJoint >= this.pas) {
      this.dernierJoint += this.pas
      coups.push(AMORCE, AMORCE + this.ecart)
    }
    return coups
  }
}
