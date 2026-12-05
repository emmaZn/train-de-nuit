import { onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { Scene } from '@/scene/Scene'
import { ecrireSonDemande, lireSonDemande } from '@/son/memoire'
import { REGLAGES } from '@/son/reglages'
import type { Moteur } from '@/son'

/**
 * Le pont entre Vue et le son.
 *
 * Trois choses à tenir, et ce sont ses décisions.
 *
 * **Rien ne s'ouvre sans geste.** La piste « le son arrive au premier départ »
 * a été proposée le 27 novembre 2026 et refusée d'un mot : « non ». Le
 * navigateur l'interdit par ailleurs, mais c'est d'abord un choix.
 *
 * **Le bouton reste allumé par-dessus le rechargement.** Basculer le jour/nuit
 * recharge la page — le mode doit être connu avant le premier pixel — et
 * détruit le contexte audio au milieu de la visite. Sa réponse du 5 décembre :
 * le bouton revient allumé et le son reprend au premier geste du visiteur, un
 * clic n'importe où, le plus souvent une gare dans la frise. Il y a donc une à
 * deux secondes où le bouton est allumé sans rien dire. C'est le prix, et il
 * est accepté.
 *
 * **Un seul moteur.** Deux clics rapides, ou un clic pendant que le geste
 * différé s'arme, ne doivent pas monter deux chaînes : on les entendrait l'une
 * sur l'autre, et seule la seconde se fermerait.
 *
 * Le moteur est chargé par `import()` : rien de Web Audio, ni le morceau, ne
 * pèse sur la première image (spec §2, but 4).
 */
export function useSon(scene: Ref<Scene | null>) {
  const ouvert = ref(lireSonDemande())

  let moteur: Moteur | null = null
  /** Le verrou : tant qu'une ouverture est en vol, personne n'en lance d'autre. */
  let enVol: Promise<Moteur | null> | null = null
  let detacher: Array<() => void> = []
  let desarmer: (() => void) | null = null
  /** Le démontage du panneau de développement, quand il y en a un. */
  let demonterLePanneau: (() => void) | null = null

  async function ouvrir(): Promise<void> {
    if (moteur || enVol) return
    const { ouvrirLeSon } = await import('@/son')
    enVol = ouvrirLeSon()
    const obtenu = await enVol
    enVol = null

    if (!obtenu) {
      // Le navigateur n'en veut pas. Le bouton ne doit pas mentir.
      ouvert.value = false
      ecrireSonDemande(false)
      return
    }
    // Coupé pendant le chargement : on referme au lieu de laisser sonner.
    if (!ouvert.value) {
      void obtenu.fermer()
      return
    }
    moteur = obtenu
    brancher()
    ouvrirLePanneau(obtenu)
  }

  /**
   * Le panneau des curseurs, **en développement seulement**.
   *
   * Les deux verrous sont lus ici et nulle part ailleurs. `import.meta.env.DEV`
   * est une constante au moment du lot : Rollup voit la condition fausse,
   * élague la branche, et le panneau n'existe pas dans ce qui part en ligne.
   * `?son` dans l'adresse évite qu'il s'ouvre sous les mains de qui développe
   * autre chose.
   */
  function ouvrirLePanneau(obtenu: Moteur): void {
    if (!import.meta.env.DEV) return
    if (!new URLSearchParams(location.search).has('son')) return
    void import('@/son/panneau').then(({ monterLePanneau }) => {
      // Le son peut avoir été coupé pendant que le lot se chargeait : un
      // panneau posé après coup montrerait des curseurs qui ne règlent rien.
      if (moteur !== obtenu) return
      demonterLePanneau = monterLePanneau(obtenu, REGLAGES)
    })
  }

  function fermer(): void {
    desarmerLeGeste()
    demonterLePanneau?.()
    demonterLePanneau = null
    for (const d of detacher) d()
    detacher = []
    const parti = moteur
    moteur = null
    void parti?.fermer()
  }

  /** La scène ne connaît pas le son : c'est ici qu'on les met en rapport. */
  function brancher(): void {
    for (const d of detacher) d()
    detacher = []
    const courante = scene.value
    if (!courante || !moteur) return
    const m = moteur
    detacher = [
      courante.on('roulement', (vitesse) => m.suivre(vitesse)),
      courante.on('reverbere', (allume) => m.declic(allume)),
      courante.on('birdFell', () => m.oiseau()),
    ]
  }

  /**
   * Le geste différé : le son a été demandé dans une visite précédente (ou
   * avant le rechargement du jour/nuit), et il repart au premier geste.
   * `capture` pour arriver avant qu'un gestionnaire n'arrête la propagation.
   */
  function armerLeGeste(): void {
    if (desarmer) return
    const reprendre = () => {
      desarmerLeGeste()
      void ouvrir()
    }
    const options = { once: true, capture: true } as const
    document.addEventListener('pointerdown', reprendre, options)
    document.addEventListener('keydown', reprendre, options)
    desarmer = () => {
      document.removeEventListener('pointerdown', reprendre, options)
      document.removeEventListener('keydown', reprendre, options)
      desarmer = null
    }
  }

  function desarmerLeGeste(): void {
    desarmer?.()
  }

  /** Le geste du visiteur sur le bouton : ouvre, ou coupe. */
  async function basculer(): Promise<void> {
    if (ouvert.value) {
      ouvert.value = false
      ecrireSonDemande(false)
      fermer()
      return
    }
    ouvert.value = true
    ecrireSonDemande(true)
    desarmerLeGeste()
    await ouvrir()
  }

  // La scène arrive après le montage, et peut repartir : on se rebranche
  // quand elle paraît, comme `CommandeReverbere`.
  watch(scene, () => brancher())

  if (ouvert.value) armerLeGeste()

  onBeforeUnmount(fermer)

  return { ouvert, basculer }
}
