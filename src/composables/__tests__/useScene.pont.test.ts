import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { useScene } from '@/composables/useScene'
import { createAppRouter } from '@/router'
import { cadrageScene } from '@/scene/layout'
import { HORLOGE } from '@/scene/quai'
import { useTraces } from '@/stores/traces'
import { useVoyage } from '@/stores/voyage'
import { COULEURS } from '@/scene/palette'
import type { Trace } from '@/scene/types'

/**
 * Le pont entre le store et le ciel. La vraie scène a besoin de WebGL : on la
 * remplace par une doublure qui note ce qu'on lui dit.
 */
const double = vi.hoisted(() => ({
  instance: null as null | Record<string, ReturnType<typeof vi.fn>>,
  /** Toutes les scènes bâties, dans l'ordre : la bascule de mode en bâtit une. */
  toutes: [] as Array<Record<string, ReturnType<typeof vi.fn>>>,
}))

vi.mock('@/scene/Scene', () => ({
  Scene: class {
    setStars = vi.fn()
    setPointerPx = vi.fn()
    clicPx = vi.fn(() => false)
    setPointer = vi.fn()
    setMode = vi.fn()
    setVoyage = vi.fn()
    setGare = vi.fn()
    setLegs = vi.fn()
    dispose = vi.fn()
    on = vi.fn(() => () => {})
    init = vi.fn(async () => {})
    pret = Promise.resolve()
    constructor() {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      double.instance = this as unknown as Record<string, ReturnType<typeof vi.fn>>
      double.toutes.push(double.instance)
    }
  },
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('@/firebase', () => ({ db: {}, nouvelId: () => 'id' }))

const trace = (id: string): Trace => ({ id, phrase: 'une phrase', creeLe: 1, x: 0.5, y: 0.5 })

/**
 * Tous les montages du fichier, pour les démonter entre les tests.
 *
 * Sans cela, chaque `monter()` laissait un pont vivant sur le `window`
 * partagé, avec son routeur et sa pinia morts : à la fin du fichier, un seul
 * appui réveillait une trentaine de ponts fantômes. C'était sans conséquence
 * tant que ce fichier ne dispatchait presque rien — mais la flèche, elle,
 * appelle `preventDefault()`, et un fantôme dont la route n'est pas celle du
 * test consommait l'événement à sa place.
 */
const montes: Array<{ unmount: () => void }> = []

function monter(charger: () => Promise<void> = async () => {}) {
  setActivePinia(createPinia())
  const traces = useTraces()
  const spy = vi.spyOn(traces, 'charger').mockImplementation(charger)
  let rideau: ReturnType<typeof useScene>['rideau']
  const Hote = defineComponent({
    setup() {
      const canvas = ref(document.createElement('canvas'))
      rideau = useScene(canvas).rideau
      return () => h('div')
    },
  })
  // Le routeur, comme `App.vue` le pose : `useScene` demande la route pour
  // savoir si le CV est ouvert, et sans routeur `useRoute()` ne rend rien.
  const router = createAppRouter(createMemoryHistory())
  const wrapper = mount(Hote, { global: { plugins: [router] } })
  montes.push(wrapper)
  return { traces, spy, wrapper, router, rideau: rideau! }
}

/** Le cas d'un navigateur qui ne pose pas de canevas : il n'y aura pas de scène. */
function monterSansCanevas() {
  setActivePinia(createPinia())
  vi.spyOn(useTraces(), 'charger').mockImplementation(async () => {})
  const Hote = defineComponent({
    setup() {
      useScene(ref(null))
      return () => h('div')
    },
  })
  const router = createAppRouter(createMemoryHistory())
  const wrapper = mount(Hote, { global: { plugins: [router] } })
  montes.push(wrapper)
  return wrapper
}

afterEach(() => {
  // Chaque pont monté écoute `window` : laissé en vie, il répondrait aux
  // événements des tests suivants. Démonté deux fois, c'est sans effet.
  for (const w of montes.splice(0)) {
    try {
      w.unmount()
    } catch {
      /* déjà démonté par son test */
    }
  }
  // Un test de cette suite remplace `Storage.prototype.setItem` : sans cette
  // ligne, la doublure survivait aux suivants et leur rendait un stockage mort.
  vi.restoreAllMocks()
  double.instance = null
  // `remettreEcran` repose un écran : sans ce nettoyage il survit au test
  // suivant, dont le `retirerEcran` le retrouve.
  document.querySelector('#chargement')?.remove()
  const racine = document.documentElement
  delete racine.dataset.mode
  for (const token of ['--fond', '--texte', '--trait']) racine.style.removeProperty(token)
  try {
    localStorage.clear()
  } catch {
    /* indisponible : rien à nettoyer */
  }
})

test('useScene charge les traces au montage et les descend par setStars', async () => {
  const { traces, spy } = monter(async () => {
    traces.etoiles = [trace('a')]
  })
  await flushPromises()
  expect(spy).toHaveBeenCalledTimes(1)
  expect(double.instance!.setStars).toHaveBeenLastCalledWith([trace('a')])
})

test('une étoile ajoutée au store après coup redescend par setStars', async () => {
  const { traces } = monter()
  await flushPromises()
  traces.confirmer(trace('tardive'))
  await nextTick()
  expect(double.instance!.setStars).toHaveBeenLastCalledWith([trace('tardive')])
})

test('pointermove transmet les coordonnées en pixels à la scène', async () => {
  monter()
  await flushPromises()
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 80 }))
  expect(double.instance!.setPointerPx).toHaveBeenCalledWith(120, 80)
  expect(double.instance!.setPointer).toHaveBeenCalled()
})

test('pointerdown révèle l’étoile touchée et un appui ailleurs la referme', async () => {
  monter()
  await flushPromises()
  window.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, clientY: 20 }))
  window.dispatchEvent(new MouseEvent('pointerdown', { clientX: 300, clientY: 400 }))
  // Une seule voie : la scène répond par `starHover`, étoile ou `null`.
  expect(double.instance!.setPointerPx.mock.calls).toEqual([
    [10, 20],
    [300, 400],
  ])
})

/**
 * **Le CV ouvert, l'appui ne traverse pas.**
 *
 * `CvLigne` est `position: fixed; inset: 0; z-index: 20` et vit **hors** des
 * deux `.dessous` : tant qu'il est ouvert, chaque `pointerdown` le vise, et le
 * chemin de l'événement ne passe plus par `.panneau` — dont le `stopPropagation`
 * est la seule chose qui ferme encore cette route depuis que `clicPx` a perdu sa
 * garde de couverture. Sans cette garde-ci, un appui au milieu du CV tombait sur
 * l'horloge (que la tâche 1 a mise au centre de la scène, donc de la fenêtre) et
 * baissait le panneau derrière le voile ; un peu à droite, il éteignait la lampe.
 *
 * La garde est ici et non dans `Scene` : la scène ne connaît pas les routes.
 * C'est la forme de `PanneauDeparts.surEchap`.
 */
test('le CV ouvert, un appui ne descend pas jusqu’à la scène', async () => {
  const { router } = monter()
  await flushPromises()
  // L'horloge, en pixels d'écran : le point que le visiteur a sous le pouce.
  const { frame } = cadrageScene(window.innerWidth, window.innerHeight)
  const px = frame.offsetX + HORLOGE.x * frame.scale
  const py = frame.offsetY + HORLOGE.y * frame.scale

  window.dispatchEvent(new MouseEvent('pointerdown', { clientX: px, clientY: py }))
  expect(double.instance!.clicPx).toHaveBeenCalledTimes(1)

  await router.push('/ailleurs/cv')
  await nextTick()
  window.dispatchEvent(new MouseEvent('pointerdown', { clientX: px, clientY: py }))
  expect(double.instance!.clicPx).toHaveBeenCalledTimes(1)
  // Et la bulle d'une étoile ne se ferme pas non plus : rien ne descend.
  expect(double.instance!.setPointerPx).toHaveBeenCalledTimes(1)

  // Le CV refermé, la route reprend.
  await router.push('/ailleurs')
  await nextTick()
  window.dispatchEvent(new MouseEvent('pointerdown', { clientX: px, clientY: py }))
  expect(double.instance!.clicPx).toHaveBeenCalledTimes(2)
})

test('un échec de chargement laisse la scène démarrer quand même', async () => {
  monter(async () => {
    throw new Error('hors ligne')
  })
  await flushPromises()
  expect(double.instance!.init).toHaveBeenCalled()
  expect(double.instance!.setVoyage).toHaveBeenCalled()
})

test('le mode se pose sur la racine quand la scène le dit', async () => {
  // Les trois tokens, et `data-mode` que lit le CSS : c'est le pont qui les
  // écrit, parce que la scène ne connaît pas le DOM.
  monter()
  await flushPromises()
  const scene = double.instance!
  const abonnement = scene.on.mock.calls.find((c) => c[0] === 'mode')
  expect(abonnement, 'useScene doit suivre le mode de la scène').toBeDefined()
  ;(abonnement![1] as (mode: string) => void)('jour')
  const racine = document.documentElement
  expect(racine.dataset.mode).toBe('jour')
  expect(racine.style.getPropertyValue('--fond')).toBe(COULEURS.jour.fond)
  expect(racine.style.getPropertyValue('--texte')).toBe(COULEURS.jour.texte)
  expect(racine.style.getPropertyValue('--trait')).toBe(COULEURS.jour.trait)
})

// Review Focus #3 : sans canevas il n'y a jamais de scène, et pourtant la page
// doit porter les couleurs du mode retenu.
test('pose les couleurs du mode même sans canevas', async () => {
  localStorage.setItem('train-de-nuit:mode', 'jour')
  monterSansCanevas()
  await flushPromises()
  const racine = document.documentElement
  expect(racine.dataset.mode).toBe('jour')
  expect(racine.style.getPropertyValue('--fond')).toBe(COULEURS.jour.fond)
  expect(racine.style.getPropertyValue('--trait')).toBe(COULEURS.jour.trait)
})

test('un clic qui touche un oiseau n’ouvre pas aussi la bulle d’une étoile', async () => {
  await monter()
  const scene = double.instance!
  scene.clicPx.mockReturnValue(true)
  window.dispatchEvent(new PointerEvent('pointerdown', { clientX: 12, clientY: 34 }))
  await nextTick()
  expect(scene.clicPx).toHaveBeenCalledWith(12, 34)
  expect(scene.setPointerPx).not.toHaveBeenCalled()
})

test('dit à la scène quelle gare le train vient de quitter', async () => {
  await monter()
  const scene = double.instance!
  expect(scene.setGare).toHaveBeenCalledWith('ici')
  useVoyage().gare = 'plus-loin'
  await nextTick()
  expect(scene.setGare).toHaveBeenLastCalledWith('plus-loin')
})

test('le rideau est inconnu tant que la scène n’a rien émis, puis suit ce qu’elle émet', async () => {
  const { rideau } = monter()
  await flushPromises()
  expect(rideau.value).toBeNull()

  const abonnement = double.instance!.on.mock.calls.find((c) => c[0] === 'rideau')
  expect(abonnement, 'useScene doit suivre le rideau de la scène').toBeDefined()
  const emettre = abonnement![1] as (y: number, baisse: boolean) => void
  emettre(-120, false)
  expect(rideau.value).toEqual({ y: -120, baisse: false })
  emettre(340, true)
  expect(rideau.value).toEqual({ y: 340, baisse: true })
})

/**
 * La bascule de mode : on écrit le choix, l'écran d'attente remonte, et la
 * scène est **rebâtie dessous** — la page, elle, ne recharge plus.
 *
 * Elle recharge**ait**, parce que les deux modes n'ont pas le même jeu
 * d'images du train et qu'il faut connaître le mode avant le premier dessin.
 * Mais un rechargement détruit le contexte audio au milieu de la visite : la
 * musique s'arrêtait net. Reprendre la scène au début ne demande pas de
 * reprendre la page au début — c'est ce qu'elle a tranché le 6 décembre 2026,
 * et ça amende le CONCEPT §6.
 */
describe('la bascule de mode', () => {
  function monterAvecRecharge() {
    const reload = vi.fn()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload },
    })
    // Mouvement réduit : l'écran d'attente arrive d'un coup, et le test ne
    // paie pas six cents millisecondes de fondu pour une vérité qui n'en
    // dépend pas.
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    double.toutes.length = 0
    setActivePinia(createPinia())
    vi.spyOn(useTraces(), 'charger').mockImplementation(async () => {})
    let basculer: (m: 'nuit' | 'jour') => Promise<void>
    const Hote = defineComponent({
      setup() {
        basculer = useScene(ref(document.createElement('canvas'))).basculerMode
        return () => h('div')
      },
    })
    const router = createAppRouter(createMemoryHistory())
    montes.push(mount(Hote, { global: { plugins: [router] } }))
    return { reload, basculer: basculer! }
  }

  test('écrit le mode, et ne recharge plus la page', async () => {
    const { reload, basculer } = monterAvecRecharge()
    await flushPromises()
    await basculer('jour')
    expect(localStorage.getItem('train-de-nuit:mode')).toBe('jour')
    expect(reload).not.toHaveBeenCalled()
  })

  /*
   * Le cœur de l'affaire : une scène s'en va, une autre paraît. Tout ce qui
   * écoute la scène passe par `watch(scene)` et se rebranche ; ce qui ne la
   * connaît pas — le son, le voyage, le ciel — ne s'aperçoit de rien.
   */
  test('démonte l’ancienne scène et en bâtit une neuve dans le mode visé', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    const premiere = double.instance!
    await basculer('jour')
    expect(double.toutes).toHaveLength(2)
    expect(premiere.dispose).toHaveBeenCalledOnce()
    const seconde = double.instance!
    expect(seconde).not.toBe(premiere)
    expect(seconde.setMode).toHaveBeenCalledWith('jour')
  })

  /*
   * Ce que le rechargement emportait avec lui : le voyage en cours vivait dans
   * un store, et un store ne survit pas à une page. Changer la lumière à
   * mi-chemin ramenait donc à quai.
   */
  test('la scène neuve reçoit tout ce que le site sait déjà', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    const voyage = useVoyage()
    voyage.partirVers('plus-loin')
    await nextTick()
    await basculer('jour')
    const seconde = double.instance!
    expect(seconde.setVoyage).toHaveBeenCalled()
    expect(seconde.setGare).toHaveBeenCalled()
    expect(seconde.setStars).toHaveBeenCalled()
  })

  /* Aller et retour : le second retour à la nuit rebâtit encore. */
  test('on peut revenir : nuit, jour, nuit', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    await basculer('jour')
    await basculer('nuit')
    expect(double.toutes).toHaveLength(3)
    expect(double.instance!.setMode).toHaveBeenCalledWith('nuit')
    expect(localStorage.getItem('train-de-nuit:mode')).toBe('nuit')
  })

  // Review Focus #1 : stockage bloqué. Le mode n'est pas retenu, mais la scène
  // change quand même — sinon le clic ne fait rien du tout.
  test('bascule même si le stockage lève', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceeded')
    })
    await basculer('jour')
    expect(double.toutes).toHaveLength(2)
    expect(double.instance!.setMode).toHaveBeenCalledWith('jour')
  })

  // Entrée maintenue sur l'astre : le clic part plusieurs fois avant que
  // l'écran d'attente ne couvre le bouton. Une seule bascule doit aboutir.
  test('ne bascule qu’une fois même si on bascule deux fois de suite', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    await Promise.all([basculer('jour'), basculer('nuit')])
    expect(double.toutes).toHaveLength(2)
    expect(localStorage.getItem('train-de-nuit:mode')).toBe('jour')
  })

  /*
   * Et le verrou se rouvre. Il ne l'avait jamais fait : la bascule finissait
   * par un rechargement, donc par la mort de la page. Maintenant elle finit,
   * et un `init` qui lève ne doit pas condamner le bouton du jour pour le
   * reste de la visite.
   */
  test('le verrou se rouvre, même si la scène neuve lève en s’initialisant', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    await basculer('jour')
    double.instance!.init.mockRejectedValueOnce(new Error('WebGL refusé'))
    await basculer('nuit').catch(() => {})
    // Le verrou rendu : une troisième bascule part encore.
    await basculer('jour')
    expect(localStorage.getItem('train-de-nuit:mode')).toBe('jour')
    expect(double.toutes.length).toBeGreaterThanOrEqual(4)
  })

  /*
   * La barre d'adresse du téléphone. Le script de tête d'`index.html` la pose
   * au premier pixel, et le rechargement la reposait à chaque bascule. Sans
   * rechargement, c'est `poserMode` qui s'en charge — sinon le téléphone garde
   * l'encre autour d'une page de papier, seule chose du site restée dans
   * l'autre mode, et invisible pour qui développe sur un bureau.
   */
  test('la teinte de la barre d’adresse suit le mode', async () => {
    const balise = document.createElement('meta')
    balise.setAttribute('name', 'theme-color')
    balise.setAttribute('content', COULEURS.nuit.fond)
    document.head.appendChild(balise)
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    await basculer('jour')
    expect(balise.getAttribute('content')).toBe(COULEURS.jour.fond)
    balise.remove()
  })

  test('remonte l’écran dans la couleur du mode visé', async () => {
    const { basculer } = monterAvecRecharge()
    await flushPromises()
    await basculer('jour')
    expect(document.documentElement.style.getPropertyValue('--nuit-attente')).toBe(
      COULEURS.jour.fond,
    )
  })
})

/**
 * **Partir à la touche et au pouce.**
 *
 * Le 5 décembre 2026 : « est-ce que tu peux ajouter la navigation avec les
 * touches du clavier entre les gares », puis « A uniquement » et « non on
 * allonge pas le voyage », puis « on fait cette modif aussi pour le swipe
 * tactile déjà implémenté ».
 *
 * Une seule règle pour les deux entrées : un geste de départ fait partir pour
 * la gare suivante ; si le train roule, il ne fait rien. C'est ici qu'elle se
 * vérifie, parce que c'est ici qu'elle vit — les deux lecteurs, eux, sont
 * purs et tenus ailleurs (`scene/glissement.test.ts`, `scene/clavier.test.ts`).
 */
describe('partir à la touche et au pouce', () => {
  /** Un glissement franc vers la gauche, au milieu d'une fenêtre jsdom. */
  function glisserAGauche() {
    const y = 300
    const milieu = window.innerWidth / 2
    window.dispatchEvent(new PointerEvent('pointerdown', { clientX: milieu, clientY: y }))
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: milieu - 120, clientY: y }))
  }

  function appuyerFleche(cible: EventTarget = window) {
    cible.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  }

  const ou = (router: ReturnType<typeof monter>['router']) => router.currentRoute.value.name

  test('la flèche droite part pour la gare suivante', async () => {
    const { router } = monter()
    await flushPromises()
    expect(ou(router)).toBe('ici')
    appuyerFleche()
    await flushPromises()
    expect(ou(router)).toBe('plus-loin')
  })

  test('la flèche gauche ne part pas : la ligne est à sens unique', async () => {
    const { router } = monter()
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await flushPromises()
    expect(ou(router)).toBe('ici')
  })

  /*
   * La règle. `partirVers` redirige un voyage en vol au lieu de le refuser :
   * c'est donc à l'appelant de s'abstenir, et c'est ce que ce test tient.
   */
  test('le train en marche, la flèche ne fait rien', async () => {
    const { router } = monter()
    await flushPromises()
    useVoyage().partirVers('ailleurs')
    appuyerFleche()
    await flushPromises()
    expect(ou(router)).toBe('ici')
  })

  /*
   * Le renversement du 24 novembre, au pouce : deux glissements de suite
   * faisaient deux gares, exprès. « Non on allonge pas le voyage. »
   *
   * **Ce test a été écrit faux une première fois** : il glissait depuis
   * « ici », puis visait « plus-loin » — la gare où l'on venait d'arriver.
   * `monter()` n'installe pas `brancherVoyage`, donc `gare` reste `'ici'` tout
   * du long : sans la garde, le second geste aurait poussé vers `plus-loin`,
   * c'est-à-dire là où la route était déjà. L'assertion était vraie dans les
   * deux mondes.
   *
   * Ici on vise **« ailleurs »**, à trois étapes : sans la garde, le geste
   * pousserait vers `plus-loin` et **tronquerait** le voyage — `partirVers`
   * redirige un trajet en vol. Tronquer viole la règle aussi sûrement
   * qu'allonger.
   */
  test('le train en marche, le pouce ne fait rien non plus', async () => {
    const { router } = monter()
    await flushPromises()
    useVoyage().partirVers('ailleurs')
    glisserAGauche()
    await flushPromises()
    expect(ou(router)).toBe('ici')
  })

  /*
   * La flèche est **consommée** quand elle part, et seulement alors : une
   * flèche qu'on laisse passer doit rester entière pour celui à qui elle
   * appartenait. Sur la page du CV, c'est le conteneur qui défile.
   */
  test('la flèche est consommée quand elle part, et pas autrement', async () => {
    const { router } = monter()
    await flushPromises()

    const envoyer = () => {
      const e = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
      window.dispatchEvent(e)
      return e
    }

    expect(envoyer().defaultPrevented, 'elle part : consommée').toBe(true)
    await flushPromises()

    await router.push('/ailleurs/cv')
    await nextTick()
    expect(envoyer().defaultPrevented, 'le CV défile : rendue').toBe(false)
  })

  /*
   * La différence voulue avec le pouce : glisser sur un lien, c'est viser le
   * lien ; appuyer sur la flèche avec un lien au focus, non.
   */
  test('un champ garde sa flèche, un lien de la frise non', async () => {
    const { router } = monter()
    await flushPromises()

    const champ = document.createElement('input')
    document.body.append(champ)
    appuyerFleche(champ)
    await flushPromises()
    expect(ou(router), 'le champ garde sa flèche').toBe('ici')

    const lien = document.createElement('a')
    lien.href = '/plus-loin'
    document.body.append(lien)
    appuyerFleche(lien)
    await flushPromises()
    expect(ou(router), 'le lien, non').toBe('plus-loin')

    champ.remove()
    lien.remove()
  })

  test('le CV ouvert, la flèche ne part pas', async () => {
    const { router } = monter()
    await flushPromises()
    await router.push('/ailleurs/cv')
    await nextTick()
    appuyerFleche()
    await flushPromises()
    expect(ou(router)).toBe('cv')
  })

  /*
   * Les écouteurs de pointeur sont posés **derrière la garde du canevas** :
   * sans canevas, il n'y a pas de scène, et le pouce ne fait rien. La touche,
   * elle, n'a besoin de rien de tout cela — la navigation ne doit pas dépendre
   * de WebGL.
   */
  test('sans canevas, la flèche part quand même', async () => {
    setActivePinia(createPinia())
    vi.spyOn(useTraces(), 'charger').mockImplementation(async () => {})
    const Hote = defineComponent({
      setup() {
        useScene(ref(null))
        return () => h('div')
      },
    })
    const router = createAppRouter(createMemoryHistory())
    montes.push(mount(Hote, { global: { plugins: [router] } }))
    await flushPromises()
    appuyerFleche()
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('plus-loin')
  })

  /*
   * On espionne `push` plutôt que de lire la route : démonter l'application
   * remet `currentRoute` à la position de départ, dont le nom est `undefined`
   * — on ne saurait plus distinguer « rien n'est parti » de « tout a été
   * remis à zéro ». Le premier appui est le témoin : sans lui, ce test
   * passerait même si l'écouteur n'avait jamais été posé.
   */
  test('démonté, la flèche ne part plus', async () => {
    const { router, wrapper } = monter()
    await flushPromises()
    const espion = vi.spyOn(router, 'push')
    appuyerFleche()
    await flushPromises()
    expect(espion).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    appuyerFleche()
    await flushPromises()
    expect(espion).toHaveBeenCalledTimes(1)
  })
})
