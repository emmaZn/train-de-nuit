import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import type { Ref } from 'vue'
import { useSon } from '@/composables/useSon'
import { ecrireSonDemande, lireSonDemande } from '@/son/memoire'
import type { Scene } from '@/scene/Scene'

/*
 * Le pont entre Vue et le son. Trois choses à tenir, et ce sont ses décisions :
 *
 * — rien ne s'ouvre sans geste (son « non » du 27 novembre) ;
 * — le bouton reste allumé par-dessus le rechargement que provoque le
 *   jour/nuit, et le son reprend au premier geste (sa réponse du 5 décembre) ;
 * — deux clics rapides n'ouvrent pas deux moteurs.
 */

const moteur = {
  suivre: vi.fn(),
  declic: vi.fn(),
  oiseau: vi.fn(),
  regler: vi.fn(),
  niveau: vi.fn(() => 0),
  fermer: vi.fn(() => Promise.resolve()),
}
const ouvrirLeSon = vi.fn(() => Promise.resolve(moteur))

vi.mock('@/son', () => ({ ouvrirLeSon: (...a: unknown[]) => ouvrirLeSon(...(a as [])) }))

/** Une scène de façade : elle ne sait qu'émettre, c'est tout ce qu'on lui demande. */
function fausseScene() {
  const abonnes = new Map<string, Set<(...a: never[]) => void>>()
  return {
    on(evt: string, cb: (...a: never[]) => void) {
      if (!abonnes.has(evt)) abonnes.set(evt, new Set())
      abonnes.get(evt)!.add(cb)
      return () => abonnes.get(evt)!.delete(cb)
    },
    emettre(evt: string, ...args: unknown[]) {
      for (const cb of abonnes.get(evt) ?? []) (cb as (...a: unknown[]) => void)(...args)
    },
    abonnes,
  }
}

describe('useSon', () => {
  let scene: ReturnType<typeof fausseScene>
  let sousLaMain: { ouvert: Ref<boolean>; basculer: () => Promise<void> }

  function monter() {
    scene = fausseScene()
    const composant = defineComponent({
      setup() {
        sousLaMain = useSon(ref(scene as unknown as Scene) as Ref<Scene | null>)
        return () => null
      },
    })
    return mount(composant)
  }

  beforeEach(() => {
    vi.clearAllMocks()
    ouvrirLeSon.mockImplementation(() => Promise.resolve(moteur))
    localStorage.clear()
  })

  afterEach(() => localStorage.clear())

  test('éteint par défaut : aucun moteur, aucun contexte', () => {
    monter()
    expect(sousLaMain.ouvert.value).toBe(false)
    expect(ouvrirLeSon).not.toHaveBeenCalled()
  })

  test('basculer ouvre, rebasculer coupe, et la mémoire suit', async () => {
    monter()
    await sousLaMain.basculer()
    expect(sousLaMain.ouvert.value).toBe(true)
    expect(lireSonDemande()).toBe(true)

    await sousLaMain.basculer()
    expect(sousLaMain.ouvert.value).toBe(false)
    expect(lireSonDemande()).toBe(false)
    expect(moteur.fermer).toHaveBeenCalled()
  })

  /*
   * Le cœur de sa réponse du 5 décembre. Le jour/nuit recharge la page ; le
   * bouton revient allumé, et le son reprend au premier geste — un clic
   * n'importe où, le plus souvent une gare dans la frise.
   */
  test('mémoire allumée : le bouton est allumé, mais rien ne joue avant un geste', async () => {
    ecrireSonDemande(true)
    monter()
    expect(sousLaMain.ouvert.value).toBe(true)
    expect(ouvrirLeSon).not.toHaveBeenCalled()

    document.dispatchEvent(new Event('pointerdown'))
    // Le moteur arrive par `import()` : il faut plus qu'un tour de Vue.
    await vi.waitFor(() => expect(ouvrirLeSon).toHaveBeenCalledTimes(1))
  })

  test('le clavier compte aussi comme un geste', async () => {
    ecrireSonDemande(true)
    monter()
    document.dispatchEvent(new Event('keydown'))
    await vi.waitFor(() => expect(ouvrirLeSon).toHaveBeenCalledTimes(1))
  })

  test('le geste différé ne sert qu’une fois', async () => {
    ecrireSonDemande(true)
    monter()
    document.dispatchEvent(new Event('pointerdown'))
    document.dispatchEvent(new Event('pointerdown'))
    await vi.waitFor(() => expect(ouvrirLeSon).toHaveBeenCalledTimes(1))
    await nextTick()
    expect(ouvrirLeSon).toHaveBeenCalledTimes(1)
  })

  // Review Focus 4 : deux clics pendant le chargement.
  test('deux bascules rapides n’ouvrent qu’un moteur', async () => {
    monter()
    await Promise.all([sousLaMain.basculer(), sousLaMain.basculer()])
    expect(ouvrirLeSon).toHaveBeenCalledTimes(1)
  })

  /*
   * Le test ci-dessus ne dit pas tout, et la revue du 5 décembre 2026 l'a
   * montré : la seconde bascule part en **fermeture**, puisque `ouvert` a
   * déjà changé. Deux *ouvertures* concurrentes, c'est trois clics — ouvre,
   * coupe, rouvre — pendant que le lot du moteur descend. C'est la vraie
   * classe du Review Focus 4, et elle n'était pas couverte.
   *
   * Ce qu'elle coûte quand elle passe : deux chaînes complètes qui sonnent
   * l'une sur l'autre, et le bouton ne ferme que la seconde — un son qu'on ne
   * peut plus arrêter, exactement l'anti-but de la spec §4.
   */
  test('ouvrir, couper, rouvrir pendant le chargement : un seul moteur, et il se ferme', async () => {
    let debloquer = () => {}
    const enAttente = new Promise<void>((r) => {
      debloquer = r
    })
    ouvrirLeSon.mockImplementation(() => enAttente.then(() => moteur))

    monter()
    const un = sousLaMain.basculer()
    const deux = sousLaMain.basculer()
    const trois = sousLaMain.basculer()
    debloquer()
    await Promise.all([un, deux, trois])
    await nextTick()

    // Un seul moteur demandé — celui qui était déjà en vol est **gardé**,
    // puisqu'au bout des trois clics elle veut du son. Deux appels ici
    // voudraient dire deux chaînes qui sonnent l'une sur l'autre.
    expect(ouvrirLeSon).toHaveBeenCalledTimes(1)
    expect(sousLaMain.ouvert.value).toBe(true)
    expect(moteur.fermer).not.toHaveBeenCalled()
    // Et il parle : un moteur adopté mais pas branché serait un bouton qui ment.
    moteur.suivre.mockClear()
    scene.emettre('roulement', 0.4)
    expect(moteur.suivre).toHaveBeenCalledWith(0.4)
  })

  test('démonté pendant le chargement, le moteur ne reste pas ouvert', async () => {
    let debloquer = () => {}
    const enAttente = new Promise<void>((r) => {
      debloquer = r
    })
    ouvrirLeSon.mockImplementation(() => enAttente.then(() => moteur))

    const vue = monter()
    const bascule = sousLaMain.basculer()
    vue.unmount()
    debloquer()
    await bascule
    await vi.waitFor(() => expect(moteur.fermer).toHaveBeenCalled())
  })

  /*
   * Review Focus 2, un cran plus loin que ce que la tâche 7 testait : ce n'est
   * pas la fabrique du contexte qui lève, c'est la construction de la chaîne
   * derrière elle. La promesse de `ouvrirLeSon` — « rend `null` si le
   * navigateur n'en veut pas » — doit tenir pour les deux.
   */
  test('un moteur qui lève ne condamne pas le bouton pour le reste de la visite', async () => {
    ouvrirLeSon.mockRejectedValueOnce(new Error('la chaîne lève'))
    monter()
    await sousLaMain.basculer()
    // Le bouton ne ment pas : rien ne sonne, il est éteint.
    expect(sousLaMain.ouvert.value).toBe(false)
    // Et surtout : un second geste doit encore pouvoir essayer.
    ouvrirLeSon.mockResolvedValueOnce(moteur)
    await sousLaMain.basculer()
    expect(ouvrirLeSon).toHaveBeenCalledTimes(2)
    expect(sousLaMain.ouvert.value).toBe(true)
  })

  test('la vitesse de la scène arrive au moteur', async () => {
    monter()
    await sousLaMain.basculer()
    scene.emettre('roulement', 0.4)
    expect(moteur.suivre).toHaveBeenCalledWith(0.4)
  })

  test('le réverbère et l’oiseau arrivent au moteur', async () => {
    monter()
    await sousLaMain.basculer()
    scene.emettre('reverbere', true)
    scene.emettre('birdFell')
    expect(moteur.declic).toHaveBeenCalledWith(true)
    expect(moteur.oiseau).toHaveBeenCalled()
  })

  test('son éteint, la scène ne parle à personne', async () => {
    monter()
    scene.emettre('roulement', 0.4)
    expect(moteur.suivre).not.toHaveBeenCalled()
  })

  test('après coupure, la scène ne parle plus au moteur', async () => {
    monter()
    await sousLaMain.basculer()
    await sousLaMain.basculer()
    moteur.suivre.mockClear()
    scene.emettre('roulement', 0.4)
    expect(moteur.suivre).not.toHaveBeenCalled()
  })

  test('démonter ferme le moteur et détache tout', async () => {
    const vue = monter()
    await sousLaMain.basculer()
    vue.unmount()
    await nextTick()
    expect(moteur.fermer).toHaveBeenCalled()
    for (const abonnes of scene.abonnes.values()) expect(abonnes.size).toBe(0)
  })

  test('un navigateur qui refuse l’audio rééteint le bouton', async () => {
    ouvrirLeSon.mockResolvedValueOnce(null as unknown as typeof moteur)
    monter()
    await sousLaMain.basculer()
    expect(sousLaMain.ouvert.value).toBe(false)
    expect(lireSonDemande()).toBe(false)
  })
})
