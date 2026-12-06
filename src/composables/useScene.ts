import { markRaw, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { remettreEcran, retirerEcran } from '@/chargement'
import { Scene } from '@/scene/Scene'
import { HORIZON } from '@/scene/layout'
import type { Frame } from '@/scene/layout'
import { COULEURS, loadMode, saveMode } from '@/scene/palette'
import type { Mode } from '@/scene/palette'
import { estUnGlissement, surUnElementInteractif } from '@/scene/glissement'
import { estUnDepart, surUneSaisie } from '@/scene/clavier'
import { gareSuivante } from '@/scene/types'
import type { Gare } from '@/scene/types'
import { useTraces } from '@/stores/traces'
import { useVoyage } from '@/stores/voyage'

/**
 * How a component reaches the scene: `App.vue` provides it, a station injects
 * it. `null` until the canvas is mounted — a component asks for the scene, it
 * never builds one.
 */
export const SCENE_KEY: InjectionKey<Ref<Scene | null>> = Symbol('scene')

/**
 * Le cadre de la scène (échelle et décalage du `fitStage`), tel que Vue le
 * connaît : `null` tant que la scène n'a pas cadré. Ce qui se pose en DOM sur
 * un point de la scène en tire sa place.
 */
export const FRAME_KEY: InjectionKey<Ref<Frame | null>> = Symbol('frame')

/**
 * Où est le rideau des départs, tel que la scène l'a dit : `y` est le bord haut
 * de la plaque en pixels de cadre (le repère de `FRAME_KEY`), `baisse` l'état
 * visé. `null` tant que la scène n'a rien émis — jamais un `y` qui ne soit pas
 * un nombre : elle ne dit rien plutôt que cela (`SceneEvents['rideau']`).
 */
export type EtatRideau = { y: number; baisse: boolean }
export const RIDEAU_KEY: InjectionKey<Ref<EtatRideau | null>> = Symbol('rideau')

/** Le réglage système « réduire les animations ». Lu à chaque fois, pas figé. */
function mouvementReduit(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * The one bridge between Vue and the scene. The scene knows nothing of Vue:
 * it is told what the store holds, and it reports back through events.
 */
export function useScene(canvas: Ref<HTMLCanvasElement | null>) {
  // `shallowRef` : la scène est déjà `markRaw`, et c'est elle qu'on partage —
  // une référence profonde en rendrait un type que `SCENE_KEY` ne reconnaît pas.
  const scene = shallowRef<Scene | null>(null)
  const mode = ref<Mode>(loadMode())
  const frame = shallowRef<Frame | null>(null)
  const rideau = shallowRef<EtatRideau | null>(null)
  const voyage = useVoyage()
  // La route, pour une seule question : le CV est-il ouvert ? La scène, elle,
  // n'en saura jamais rien — c'est le pont qui connaît les deux mondes.
  const route = useRoute()
  const router = useRouter()
  /**
   * Le geste en cours, s'il peut encore devenir un glissement.
   *
   * `consomme` est la règle déjà écrite dans `clicPx` — « un clic ne fait
   * qu'une chose » — portée au geste entier : si l'appui a touché l'horloge,
   * le réverbère, un oiseau ou un carreau, le doigt a déjà dit ce qu'il
   * voulait, et le faire aussi changer de gare en ferait deux.
   */
  let geste: { id: number; x: number; y: number; temps: number; consomme: boolean } | null = null
  /** Une bascule de mode est-elle déjà partie ? Elle rebâtit la scène. */
  let bascule = false
  /**
   * Combien de fois la scène a été bâtie. `App.vue` en fait la clé du canevas.
   *
   * Pixi rend son contexte WebGL quand il part, et un contexte rendu ne se
   * reprend pas : il faut un élément neuf. Le demander par une clé, c'est
   * laisser Vue poser et retirer l'élément — ce composable ne touche jamais au
   * DOM de la page, et le canevas reste là où le gabarit le met.
   */
  const generation = ref(0)
  /** L'écran d'attente de la scène courante, une fois qu'il sera parti. */
  let ecranRetire: Promise<void> = Promise.resolve()
  const { cible, enRoute, etapesRestantes, gare, legs } = storeToRefs(voyage)
  const traces = useTraces()
  const { etoiles } = storeToRefs(traces)

  /** Ce qu'on a branché sur la scène **courante**, et elle seule. */
  let detacher: Array<() => void> = []

  /**
   * La scène s'en va : on se débranche avant de la détruire.
   *
   * L'ordre compte. `dispose` vide l'émetteur ; se débrancher après, ce serait
   * retirer des écoutes d'un émetteur qui n'en a déjà plus, et garder dans ce
   * tableau des fermetures qui tiennent l'ancienne scène en mémoire.
   */
  function demonterLaScene(): void {
    for (const off of detacher) off()
    detacher = []
    scene.value?.dispose()
    scene.value = null
    frame.value = null
    rideau.value = null
  }

  /**
   * Les couleurs du mode sur la racine, et le mode lui-même.
   *
   * `data-mode` est ce que lit `base.css` — et la feuille du CV, qui s'efface
   * de jour. Les trois tokens sont écrits en ligne par-dessus : le script de
   * tête d'`index.html` fait déjà le premier geste, celui-ci le refait quand
   * le mode change, et surtout **même quand il n'y a pas de scène** — pas de
   * canevas, pas de WebGL : la page a quand même ses couleurs.
   */
  function poserMode(valeur: Mode) {
    const racine = document.documentElement
    racine.dataset.mode = valeur
    const couleurs = COULEURS[valeur]
    racine.style.setProperty('--fond', couleurs.fond)
    racine.style.setProperty('--texte', couleurs.texte)
    racine.style.setProperty('--trait', couleurs.trait)
    // La barre d'adresse du téléphone, comme le script de tête d'`index.html`
    // la pose au premier pixel. Tant que la bascule rechargeait, il la reposait
    // à chaque fois ; depuis qu'elle ne recharge plus, c'est ici et nulle part
    // ailleurs — sans quoi le téléphone garde l'encre autour d'une page de
    // papier, et c'est la seule chose du site qui resterait dans l'autre mode.
    const teinte = document.querySelector('meta[name="theme-color"]')
    teinte?.setAttribute('content', couleurs.fond)
  }

  /**
   * Où tombe la ligne de voie à l'écran, en pixels, pour le CSS.
   *
   * Le pied de page en a besoin : il se tient dans la bande sombre **sous la
   * voie**, et cette bande n'a pas la même hauteur selon le format — la voie
   * descend avec la scène depuis que le cadrage suit le viewport. Une valeur
   * en dur l'aurait collée au bord ici et noyée dans le reflet là.
   *
   * `frame.offsetY` porte déjà le décalage vertical du cadrage : c'est la
   * même chaîne que celle qui pose le décor, et non une seconde façon de
   * calculer la même chose.
   */
  function poserVoie(f: Frame) {
    const y = HORIZON * f.scale + f.offsetY
    document.documentElement.style.setProperty('--y-voie', `${Math.round(y)}px`)
  }

  /**
   * La bascule : on écrit le choix, l'écran d'attente remonte, la scène est
   * **rebâtie** dessous, et le site réarrive dans l'autre mode.
   *
   * **Pourquoi ne plus recharger.** Un fondu d'une seconde entre la nuit et
   * le papier passerait par un gris plat plein écran, et les deux modes n'ont
   * pas le même jeu d'images du train : il faut donc bien reprendre la scène
   * au début, le mode connu avant le premier dessin. Mais la reprendre au
   * début, ce n'est pas reprendre *la page* au début.
   *
   * La page, elle, recharge**ait**, et un rechargement détruit le contexte
   * audio au milieu de la visite : la musique s'arrêtait net, et ne revenait
   * qu'au geste suivant, parce qu'aucun navigateur ne laisse le son repartir
   * sans geste. C'est ce qu'elle a demandé de retirer le 6 décembre 2026, et
   * ça amende le CONCEPT §6 (« la bascule recharge le site »).
   *
   * Ce qui rend la chose possible sans rien réécrire de la scène : elle sait
   * déjà naître et mourir (`dispose`), et **tout ce qui l'écoute passe par
   * `watch(scene)`** — le son, le réverbère, les répliques d'oiseaux, la bulle
   * d'une étoile. Une scène qui s'en va et une autre qui paraît, c'est le cas
   * qu'ils traitaient déjà. Le canevas, lui, ne se recycle pas : Pixi rend son
   * contexte WebGL en partant, et un contexte rendu ne revient pas. C'est
   * `generation` qui en demande un neuf à Vue, et c'est Vue qui le pose —
   * personne ici ne touche au DOM de la page.
   *
   * Ce qui survit, et qui mourait avant : le son, le voyage en cours, le ciel
   * déjà descendu du réseau, et les images de l'autre mode une fois revenues.
   */
  async function basculerMode(valeur: Mode) {
    // Une seule bascule à la fois : l'écran d'attente ne couvre le bouton
    // qu'une image après le clic, et Entrée maintenue en tire plusieurs.
    if (bascule) return
    bascule = true
    try {
      mode.value = valeur
      saveMode(valeur)
      // L'écran remonte dans la couleur **où l'on va** : sinon la bascule
      // couperait d'un fond à l'autre au moment où la scène revient.
      document.documentElement.style.setProperty('--nuit-attente', COULEURS[valeur].fond)
      await remettreEcran(mouvementReduit())

      // Les couleurs tout de suite, sous l'écran qui couvre : sans canevas il
      // n'y a pas de scène pour les poser, et la page doit changer de mode
      // quand même.
      poserMode(valeur)
      demonterLaScene()
      // Un canevas neuf, demandé à Vue, et attendu : `canvas.value` ne désigne
      // le nouveau qu'une fois le patch passé.
      generation.value += 1
      await nextTick()
      await monterLaScene()
      // L'écran ne se relève qu'une fois la scène posée, et la bascule n'est
      // finie qu'une fois l'écran parti : sans ça un second clic pendant le
      // fondu poserait un deuxième écran d'attente par-dessus le premier.
      await ecranRetire
    } finally {
      // Dans un `finally` : si `init` lève — WebGL refusé, manifeste perdu —,
      // le bouton du jour doit rester vivant pour le reste de la visite.
      bascule = false
    }
  }

  function surPointeur(event: PointerEvent) {
    const x = (event.clientX / window.innerWidth) * 2 - 1
    const y = (event.clientY / window.innerHeight) * 2 - 1
    scene.value?.setPointer(x, y)
    scene.value?.setPointerPx(event.clientX, event.clientY)
  }

  /**
   * A finger never moves over a star before it lands: the touch is the whole
   * gesture. The scene answers with `starHover`, a star or `null`, so a tap
   * that hits nothing closes the bubble by the same road.
   *
   * **Rien ne descend tant que le CV est ouvert.** Il est `position: fixed;
   * inset: 0; z-index: 20` et vit hors des deux `.dessous` : chaque appui le
   * vise, et le chemin de l'événement ne passe donc **pas** par `.panneau`,
   * dont le `stopPropagation` est la seule chose qui ferme encore cette route.
   * Sans cette garde, un appui au milieu du CV tombait sur l'horloge — que la
   * tâche 1 a posée au milieu de la scène, donc au milieu de la fenêtre — et
   * baissait le panneau derrière le voile ; un peu à droite, il éteignait la
   * lampe. La garde est ici et non dans `Scene`, qui ne connaît pas les routes :
   * c'est la forme de `PanneauDeparts.surEchap`.
   */
  function surAppui(event: PointerEvent) {
    if (route.name === 'cv') return
    // Faire tomber un oiseau ne doit pas aussi ouvrir la bulle d'une étoile :
    // un clic ne fait qu'une chose.
    const pris = scene.value?.clicPx(event.clientX, event.clientY) ?? false
    geste = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      temps: event.timeStamp,
      consomme: pris || surUnElementInteractif(event.target),
    }
    if (pris) return
    scene.value?.setPointerPx(event.clientX, event.clientY)
  }

  /**
   * Le doigt se lève : si sa course était un glissement, on change de gare.
   *
   * **Pourquoi ici et non dans un composant à lui** : c'est le seul endroit
   * qui sache si l'appui a déjà servi à quelque chose. Un composant posé
   * par-dessus ne verrait que des coordonnées, et rallumerait une fenêtre tout
   * en faisant partir le train.
   *
   * Le CV est exclu comme il l'est des appuis : il défile, et sur toute la
   * fenêtre.
   */
  function surRelache(event: PointerEvent) {
    const depart = geste
    geste = null
    if (!depart || depart.id !== event.pointerId || depart.consomme) return
    if (route.name === 'cv') return
    const glisse = estUnGlissement(
      event.clientX - depart.x,
      event.clientY - depart.y,
      event.timeStamp - depart.temps,
      depart.x,
      window.innerWidth,
    )
    if (glisse) partirVersLaCible()
  }

  /**
   * **La règle, et il n'y en a qu'une** : la flèche et le pouce la lisent tous
   * les deux, ici et nulle part ailleurs. Elle rend la gare visée, ou `null`
   * quand il ne faut pas partir.
   *
   * On part pour la gare **suivante**, comptée depuis celle qu'on a quittée,
   * et **jamais pendant que le train roule**.
   *
   * ⚠️ Ces deux phrases renversent deux décisions du 24 novembre 2026, et
   * c'est voulu — « A uniquement », « non on allonge pas le voyage », le
   * 5 décembre. Ce qui était écrit ici disait de compter depuis la gare
   * *visée* quand le train roulait, précisément pour qu'on puisse enchaîner
   * deux glissements et traverser deux gares. C'est cela qui est retiré :
   * aujourd'hui le second geste ne fait rien. Ne pas le « réparer ».
   *
   * Et ce n'est pas qu'allonger qui est interdit : à trois étapes de là,
   * repartir « d'une gare » **tronquerait** le voyage, puisque `partirVers`
   * redirige un trajet en vol au lieu de le refuser. C'est donc à l'appelant
   * de s'abstenir, jamais au magasin.
   *
   * **Une seule copie de la règle, et c'est le point.** Elle a d'abord été
   * écrite deux fois — ici et dans `surTouche` —, et aucune des deux n'était
   * alors tenable par un test : retirer l'une laissait l'autre répondre, la
   * suite restait verte, et la garde du pouce s'est trouvée ainsi n'être
   * tenue par rien du tout.
   */
  function gareACibler(): Gare | null {
    if (route.name === 'cv') return null
    if (enRoute.value) return null
    return gareSuivante(gare.value)
  }

  /** Le routeur mène, ici comme pour la frise : les trois chemins n'en font qu'un. */
  function partirVersLaCible(): void {
    const but = gareACibler()
    if (but) void router.push(`/${but}`)
  }

  /**
   * La flèche droite.
   *
   * `preventDefault` **seulement si l'on part**, et c'est pour cela que la
   * cible est demandée avant : une flèche qu'on laisse passer doit rester
   * entière pour celui à qui elle appartenait. Sur la page du CV, c'est le
   * conteneur qui défile.
   *
   * La garde de saisie est plus étroite que celle du pouce, et `clavier.ts`
   * dit pourquoi : un lien au focus ne garde pas sa flèche, un formulaire si.
   */
  function surTouche(event: KeyboardEvent): void {
    if (!estUnDepart(event)) return
    if (surUneSaisie(event.target)) return
    const but = gareACibler()
    if (!but) return
    event.preventDefault()
    void router.push(`/${but}`)
  }

  /** Le doigt sort de l'écran, ou le système reprend la main : ce n'était rien. */
  function surAnnulation() {
    geste = null
  }

  /**
   * Bâtit une scène sur le canevas courant, et la branche.
   *
   * Appelée deux fois dans la vie de la page au plus tôt : au montage, et à
   * chaque bascule de mode. Tout ce qui n'appartient qu'à **une** scène est
   * ici ; ce qui appartient à la page — les écoutes de fenêtre, le ciel qu'on
   * descend du réseau — reste dans `onMounted`, et ne se refait donc pas.
   */
  async function monterLaScene(): Promise<void> {
    const element = canvas.value
    if (!element) {
      // Pas de canevas, donc pas de scène, donc rien à attendre : l'écran
      // d'attente n'a personne pour le relever.
      ecranRetire = retirerEcran(Promise.resolve())
      return
    }

    const reducedMotion = mouvementReduit()
    // markRaw : Pixi tient ses propres références, le rendre réactif le casserait.
    const instance = markRaw(new Scene(element, { reducedMotion, mode: mode.value }))
    scene.value = instance

    // L'écran d'attente s'efface quand le train et le massif sont posés — ni
    // avant, ni au gré d'un délai inventé. On ne l'attend pas ici : le reste
    // du montage n'a pas à en dépendre. `basculerMode`, lui, l'attend, parce
    // qu'une bascule n'est finie que quand on revoit le site.
    ecranRetire = retirerEcran(instance.pret)

    detacher.push(instance.on('progress', (p) => voyage.setProgression(p)))
    detacher.push(instance.on('arrived', () => voyage.finirEtape()))
    detacher.push(instance.on('mode', poserMode))
    detacher.push(instance.on('frame', (f) => { frame.value = f; poserVoie(f) }))
    // Un objet neuf à chaque émission : `shallowRef` ne réagit qu'à un changement de référence.
    detacher.push(instance.on('rideau', (y, baisse) => { rideau.value = { y, baisse } }))

    await instance.init()
    // Après `init` : c'est ce geste qui descend le mode dans les couches que
    // l'init vient de construire — la gare, les vitres, les étoiles.
    instance.setMode(mode.value)
    // Et tout ce que le site sait déjà, redit à la scène neuve. C'est ce qui
    // fait qu'une bascule de mode ne coûte plus le voyage en cours : avant, le
    // rechargement emportait le store avec la page.
    instance.setGare(gare.value)
    instance.setVoyage(enRoute.value, etapesRestantes.value, cible.value)
    instance.setLegs(legs.value)
    instance.setStars(etoiles.value)
  }

  onMounted(async () => {
    poserMode(mode.value)

    /*
     * La touche se pose **avant la garde du canevas**, et les écouteurs de
     * pointeur après. Ce n'est pas une inattention : sans canevas il n'y a pas
     * de scène, donc pas de `clicPx`, donc le pouce n'a rien à consulter pour
     * savoir si l'appui a déjà servi. La flèche, elle, n'a besoin de rien de
     * tout cela — et la navigation ne doit pas dépendre de WebGL.
     *
     * Pas `passive` : `surTouche` appelle `preventDefault` quand il part.
     */
    window.addEventListener('keydown', surTouche)

    if (!canvas.value) {
      await monterLaScene()
      return
    }

    // Registered before the first await: an unmount during `init` runs
    // `onBeforeUnmount` at once, and would find nothing to remove.
    window.addEventListener('pointermove', surPointeur, { passive: true })
    window.addEventListener('pointerdown', surAppui, { passive: true })
    window.addEventListener('pointerup', surRelache, { passive: true })
    window.addEventListener('pointercancel', surAnnulation, { passive: true })

    await monterLaScene()

    // The sky is decoration: it must never hold the scene back. `charger`
    // already swallows a read that fails; the catch is for what it might not.
    //
    // Une seule fois par page, et non par scène : une bascule de mode ne doit
    // pas redemander le ciel à Firestore. Le store l'a gardé, et la scène
    // neuve le reçoit par `setStars`.
    traces.charger(window.innerWidth).catch(() => {})

    // Pas d'écouteur `resize` ici : le renderer Pixi recadre lui-même, à la
    // frame où il connaît vraiment ses nouvelles dimensions.
  })

  watch([enRoute, etapesRestantes, cible], ([route, restantes, but]) => {
    scene.value?.setVoyage(route, restantes, but)
  })

  watch(legs, (valeur) => {
    scene.value?.setLegs(valeur)
  })

  // La scène a besoin de savoir où est « plus loin » sur la ligne, pour y
  // poser ses câbles. Elle ne connaît que le nom de la gare quittée.
  watch(gare, (valeur) => {
    scene.value?.setGare(valeur)
  })

  // The only road by which a star confirmed late joins the sky: its handle
  // has long since gone to `revert`, the store is what remains.
  watch(etoiles, (valeur) => {
    scene.value?.setStars(valeur)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', surTouche)
    window.removeEventListener('pointermove', surPointeur)
    window.removeEventListener('pointerdown', surAppui)
    window.removeEventListener('pointerup', surRelache)
    window.removeEventListener('pointercancel', surAnnulation)
    demonterLaScene()
  })

  return { scene, mode, frame, rideau, generation, basculerMode }
}
