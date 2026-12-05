import { Chaine } from './chaine'
import { DT_MAX } from './distance'
import { Monde } from './monde'
import { Musique } from './musique'
import { REGLAGES } from './reglages'
import type { Reglages } from './reglages'

/**
 * Le son, assemblé — et la seule porte que Vue pousse.
 *
 * Rien de ce dossier ne connaît Vue, et Vue ne connaît de lui que ce fichier.
 * La scène, elle, ne connaît rien du son : elle émet déjà `roulement(vitesse)`
 * à chaque image, et c'est tout ce dont le son a besoin.
 *
 * **L'interrupteur silencieux d'iOS coupe Web Audio** — contrairement à un
 * élément `<audio>`. On ne le dit pas au visiteur : il n'y a rien à faire, et
 * une page qui explique le réglage d'un téléphone a déjà perdu. C'est écrit
 * ici pour le jour où quelqu'un signalera « ça ne marche pas sur mon iPhone »
 * et où il faudra ne pas chercher le bug.
 */

export type Moteur = {
  /** Une image de plus, avec la vitesse du train (0 à 1). */
  suivre(vitesse: number): void
  /** L'interrupteur du réverbère d'« ailleurs ». */
  declic(allume: boolean): void
  /** Un oiseau vient d'être lâché. */
  oiseau(): void
  /** Un curseur du panneau de développement. */
  regler(cle: keyof Reglages, valeur: number): void
  /** Le niveau en sortie, en RMS. Pour le panneau de développement. */
  niveau(): number
  fermer(): Promise<void>
}

type FabriqueDeContexte = () => AudioContext

function contexteDuNavigateur(): AudioContext {
  const F =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!F) throw new Error('Web Audio absent')
  return new F()
}

/**
 * Ouvre le son. Rend `null` si le navigateur n'en veut pas.
 *
 * Appelé seulement après un geste du visiteur : le navigateur l'exige, et la
 * spec le veut (§3, « pas de son sans geste »). Le morceau est chargé **sans
 * être attendu** — le monde sonne tout de suite, la musique arrive quand elle
 * arrive, et si elle n'arrive pas le reste continue.
 */
export async function ouvrirLeSon(
  fabrique: FabriqueDeContexte = contexteDuNavigateur,
): Promise<Moteur | null> {
  let ctx: AudioContext
  try {
    ctx = fabrique()
  } catch {
    // Vieux navigateur, politique de la page, contexte refusé : le son est un
    // supplément, la page ne tombe pas avec lui.
    return null
  }

  try {
    // Un contexte créé avant le geste peut naître suspendu. Le geste est déjà
    // passé quand on arrive ici, donc celui-ci repart.
    if (ctx.state === 'suspended') await ctx.resume()
  } catch {
    // Pas grave : il reprendra au prochain geste, ou pas du tout.
  }

  let chaine: Chaine
  let monde: Monde
  let musique: Musique
  try {
    chaine = new Chaine(ctx, REGLAGES)
    monde = new Monde(chaine, REGLAGES)
    musique = new Musique(chaine, REGLAGES)
  } catch {
    // Un navigateur peut donner un contexte et refuser un nœud — une
    // convolution, un compresseur. La promesse tenue plus haut vaut aussi
    // ici : on rend `null`, et on referme le contexte au lieu d'en laisser un
    // de plus derrière soi (les navigateurs en plafonnent six par page).
    try {
      await ctx.close()
    } catch {
      // Rien à faire de plus : on rendait déjà `null`.
    }
    return null
  }
  void musique.charger()

  let dernierInstant = ctx.currentTime
  let ferme = false

  return {
    suivre(vitesse: number) {
      if (ferme) return
      const t = ctx.currentTime
      // L'horloge du son, et elle seule : celle du mur dérive quand l'onglet
      // passe derrière, et c'est l'écart entre les deux qui ferait une salve.
      const dt = Math.min(DT_MAX, Math.max(0, t - dernierInstant))
      dernierInstant = t
      monde.suivre(vitesse, dt)
      musique.suivre(vitesse)
    },

    declic(allume: boolean) {
      if (!ferme) monde.declic(allume)
    },

    oiseau() {
      if (!ferme) monde.oiseau()
    },

    regler(cle: keyof Reglages, valeur: number) {
      if (ferme) return
      chaine.regler(cle, valeur)
      monde.regler(cle, valeur)
      musique.regler(cle, valeur)
    },

    niveau() {
      return ferme ? 0 : chaine.niveau()
    },

    async fermer() {
      if (ferme) return
      ferme = true
      musique.arreter()
      try {
        await ctx.close()
      } catch {
        // Déjà fermé : fermer deux fois ne doit rien coûter à l'appelant.
      }
    },
  }
}
