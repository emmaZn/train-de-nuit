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
