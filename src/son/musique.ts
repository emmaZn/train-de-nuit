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
  /**
   * Arrêtée pour de bon. Sans ce drapeau, un `charger()` qui revenait **après**
   * `arreter()` reposait la veille que celui-ci venait de couper : une
   * minuterie qui se reprogramme chaque seconde, pour toute la visite. En
   * production elle mourait par accident — Chrome lève sur un contexte fermé —
   * et un garde vaut mieux qu'une exception non documentée.
   */
  private arrete = false
  /** De quoi couper le téléchargement du morceau : 3,8 Mo refusés, 3,8 Mo en moins. */
  private abandon: AbortController | null = null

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
    this.abandon = new AbortController()
    let tampon: AudioBuffer
    // Le `try` ne couvre **que** le trajet du fichier, et c'est le fond de
    // l'affaire du 6 décembre 2026 : il enveloppait aussi la mise en marche,
    // si bien qu'une erreur de programmation — un passage refusé par Web
    // Audio — se rendait sous le nom d'un 404. On se taisait, on rendait
    // `false`, et il n'y avait plus de musique de toute la visite. Ce que
    // cette valeur dit maintenant, c'est une seule chose : le morceau est là.
    try {
      const reponse = await fetch(url, { signal: this.abandon.signal })
      if (!reponse.ok) return false
      tampon = await this.ctx.decodeAudioData(await reponse.arrayBuffer())
    } catch {
      // Hors ligne, fichier absent, décodeur qui refuse : on se tait et le
      // reste du monde continue.
      return false
    }
    // Coupé pendant qu'il descendait : on garde le tampon — il resservira
    // si elle rouvre le son — mais on ne lance rien.
    if (this.arrete) return false
    this.gainMesure = gainDuFichier(tampon.getChannelData(0))
    this.tampon = tampon
    // Le niveau de quai, tout de suite. Le gain n'était écrit que par
    // `suivre`, c'est-à-dire par une image de la scène : sans WebGL il n'y
    // a pas de ticker, pas d'image, pas d'événement — et la visiteuse
    // téléchargeait 3,8 Mo de piano pour n'entendre que le vent.
    this.suivre(0)
    this.veiller()
    return true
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

  /** Coupe la veille, le téléchargement, et tout ce qui joue. */
  arreter(): void {
    this.arrete = true
    this.abandon?.abort()
    this.abandon = null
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
    if (!tampon || this.arrete) return

    const { departs, suivant } = prochainsDeparts(
      this.ctx.currentTime,
      this.prochain || this.ctx.currentTime,
      tampon.duration,
    )
    this.prochain = suivant
    for (const quand of departs) {
      try {
        this.lancer(tampon, quand)
      } catch {
        // Un passage refusé ne doit pas emporter le morceau avec lui.
        //
        // Avant, il le faisait : l'exception traversait `veiller`, la veille
        // n'était pas reposée, et le `catch` de `charger` l'avalait — un seul
        // instant mal choisi coûtait toute la musique de la visite. La cause
        // est réparée dans `ordonnanceur.ts` (le souffle devant chaque
        // départ) ; ceci est la ceinture.
        //
        // On **réessaie** plutôt que de passer au suivant : remettre
        // `prochain` à zéro fait repartir la veille de maintenant, donc dans
        // une seconde au plus. Le sauter coûterait les deux minutes du
        // morceau, et deux minutes de silence au début, elle les appellerait
        // « la musique ne se lance pas » — ce serait le défaut d'origine, en
        // plus lent. Si quelque chose refusait tous les passages, on
        // réessaierait chaque seconde : deux nœuds jetés par tentative, et
        // c'est le bon prix pour que ça reparte dès que ça peut.
        this.prochain = 0
      }
    }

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
    // Une milliseconde après la fin de la courbe, et non pile dessus : la
    // spec Web Audio interdit d'insérer un événement dans l'intervalle d'un
    // `setValueCurveAtTime`, et rien ne dit que la borne finale en est exclue.
    // Chrome l'accepte — le spike l'a joué des heures —, mais une exception
    // chez Safari partirait dans le `catch` de `charger`, qui l'avalerait : la
    // musique ne jouerait aucun passage, silencieusement. L'assurance est
    // gratuite, le pari ne l'est pas.
    enveloppe.gain.setValueAtTime(plein, quand + FONDU + 0.001)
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
