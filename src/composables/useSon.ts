import { onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { Scene } from '@/scene/Scene'
import { ecrireSonDemande, lireSonDemande } from '@/son/memoire'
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
 * **Le bouton reste allumé d'une visite à l'autre.** Qui revient retrouve le
 * bouton allumé, et le son reprend au premier geste du visiteur — un clic
 * n'importe où, le plus souvent une gare dans la frise. Il y a donc une à deux
 * secondes où le bouton est allumé sans rien dire. C'est le prix, et il est
 * accepté.
 *
 * **Le jour/nuit, lui, ne coupe plus rien.** Il rechargeait la page jusqu'au
 * 6 décembre 2026, et un rechargement détruit le contexte audio au milieu de
 * la visite : la musique s'arrêtait net. La bascule rebâtit maintenant la
 * scène sans recharger (`useScene.basculerMode`), et le moteur du son ne s'en
 * aperçoit pas — il ne connaît pas la scène, et `watch(scene)` ci-dessous le
 * rebranche sur celle qui paraît. C'est pour cette raison que `brancher` se
 * débranche d'abord : la scène change désormais plus d'une fois par page.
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
  /**
   * Le verrou : tant qu'une ouverture est en vol, personne n'en lance d'autre.
   *
   * Il est pris **avant le premier `await`**, et c'est tout l'intérêt. Posé
   * après l'`import()`, il ne verrouillait rien : trois clics pendant que le
   * lot descend — ouvre, coupe, rouvre — traversaient tous la garde, deux
   * chaînes complètes naissaient, et le bouton ne fermait que la seconde. Le
   * premier monde sonnait jusqu'au rechargement de la page, sans aucun moyen
   * de l'arrêter : exactement l'anti-but de la spec §4.
   */
  let enVol: Promise<Moteur | null> | null = null
  /** Le composant est parti : ce qui revient après ne doit pas s'installer. */
  let demonte = false
  let detacher: Array<() => void> = []
  let desarmer: (() => void) | null = null
  /** Le démontage du panneau de développement, quand il y en a un. */
  let demonterLePanneau: (() => void) | null = null

  async function ouvrir(): Promise<void> {
    if (moteur || enVol) return
    let obtenu: Moteur | null = null
    try {
      enVol = import('@/son').then(({ ouvrirLeSon }) => ouvrirLeSon())
      obtenu = await enVol
    } catch {
      // Le lot n'arrive pas, ou la chaîne lève en se montant. Le son est un
      // supplément : la page ne tombe pas avec lui, et surtout le bouton
      // n'est pas condamné pour le reste de la visite — sans ce `finally`,
      // `enVol` restait pris et plus aucun geste n'ouvrait quoi que ce soit.
      obtenu = null
    } finally {
      enVol = null
    }

    if (!obtenu) {
      // Le navigateur n'en veut pas. Le bouton ne doit pas mentir.
      ouvert.value = false
      ecrireSonDemande(false)
      return
    }
    // Coupé pendant le chargement, ou le composant parti : on referme au lieu
    // de laisser sonner un moteur que plus personne ne peut atteindre.
    if (!ouvert.value || demonte) {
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
    // `REGLAGES` arrive ici et pas en tête de fichier : importé statiquement,
    // il partait dans le **lot d'entrée** — vingt nombres et leurs raisons
    // dans la première image, pour un panneau qui n'existe pas en ligne.
    // Mesuré sur le lot avant/après (`grep cableVol dist/assets/index-*.js`).
    void Promise.all([import('@/son/panneau'), import('@/son/reglages')]).then(
      ([{ monterLePanneau }, { REGLAGES }]) => {
        // Le son peut avoir été coupé pendant que le lot se chargeait : un
        // panneau posé après coup montrerait des curseurs qui ne règlent rien.
        if (moteur !== obtenu) return
        demonterLePanneau = monterLePanneau(obtenu, REGLAGES)
      },
    )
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

  onBeforeUnmount(() => {
    demonte = true
    fermer()
  })

  return { ouvert, basculer }
}
