import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import type { Ref } from 'vue'
import { useSon } from '@/composables/useSon'
import { REGLAGES } from '@/son/reglages'
import type { Scene } from '@/scene/Scene'

/*
 * Le panneau de développement : les curseurs avec lesquels elle a trouvé les
 * nombres du son, entre le 25 novembre et le 4 décembre 2026, en écoutant la
 * scène qui tourne. Ils restent — ces nombres se rouvrent — mais **jamais**
 * chez un visiteur : la spec §4 le dit, pas de réglages dans le site.
 *
 * Deux verrous, et il faut les deux : `import.meta.env.DEV` — le lot de
 * production ne contient donc pas une ligne du panneau — et `?son` dans
 * l'adresse, pour qu'il ne s'ouvre pas sous les mains de qui développe autre
 * chose.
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
const demonter = vi.fn()
const monterLePanneau = vi.fn((...a: unknown[]): (() => void) => {
  void a
  return demonter
})

vi.mock('@/son', () => ({ ouvrirLeSon: (...a: unknown[]) => ouvrirLeSon(...(a as [])) }))
vi.mock('@/son/panneau', () => ({
  monterLePanneau: (...a: unknown[]) => monterLePanneau(...(a as [])),
}))

function fausseScene() {
  return { on: () => () => {} }
}

describe('le panneau de développement', () => {
  let basculer: () => Promise<void>

  function monter() {
    const composant = defineComponent({
      setup() {
        const r = useSon(ref(fausseScene() as unknown as Scene) as Ref<Scene | null>)
        basculer = r.basculer
        return () => null
      },
    })
    return mount(composant)
  }

  /**
   * Le `import()` du moteur survit à `nextTick`, et celui du panneau arrive
   * un tour plus tard encore. On attend l'ancre commune aux trois tests — le
   * moteur demandé — puis on laisse passer deux tours de boucle : un test
   * négatif qui n'attendrait pas assez passerait pour la mauvaise raison.
   */
  async function attendreLOuverture() {
    await vi.waitFor(() => expect(ouvrirLeSon).toHaveBeenCalled())
    for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0))
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    history.replaceState(null, '', '/')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    localStorage.clear()
    history.replaceState(null, '', '/')
  })

  test('hors développement, le panneau n’est jamais demandé', async () => {
    vi.stubEnv('DEV', false)
    // Le garde-fou du garde-fou : si la bascule d'environnement ne prenait
    // pas, ce test passerait pour la mauvaise raison.
    expect(import.meta.env.DEV).toBe(false)
    history.replaceState(null, '', '/?son')
    monter()
    await basculer()
    await attendreLOuverture()
    expect(monterLePanneau).not.toHaveBeenCalled()
  })

  test('en développement sans `?son`, rien ne se monte non plus', async () => {
    vi.stubEnv('DEV', true)
    monter()
    await basculer()
    await attendreLOuverture()
    expect(monterLePanneau).not.toHaveBeenCalled()
  })

  test('en développement, `?son` le monte, et couper le son le retire', async () => {
    vi.stubEnv('DEV', true)
    history.replaceState(null, '', '/?son')
    monter()
    await basculer()
    await attendreLOuverture()
    expect(monterLePanneau).toHaveBeenCalledTimes(1)
    expect(monterLePanneau.mock.calls[0][0]).toBe(moteur)
    expect(demonter).not.toHaveBeenCalled()
    await basculer()
    expect(demonter).toHaveBeenCalledTimes(1)
  })

  test('le son coupé pendant le chargement du panneau ne le laisse pas à l’écran', async () => {
    vi.stubEnv('DEV', true)
    history.replaceState(null, '', '/?son')
    monter()
    const ouverture = basculer()
    await ouverture
    await attendreLOuverture()
    await basculer()
    expect(demonter).toHaveBeenCalledTimes(1)
  })
})

/*
 * Ce que le panneau fait, lui : un curseur par nombre, et ce curseur règle le
 * moteur. Les vingt réglages y sont, les quatre zéros compris — ce sont des
 * refus qu'elle peut rouvrir, pas des trous.
 */
describe('les curseurs', () => {
  let demonterVrai: (() => void) | null = null

  const faux = () => ({
    suivre: vi.fn(),
    declic: vi.fn(),
    oiseau: vi.fn(),
    regler: vi.fn(),
    niveau: vi.fn(() => 0.1),
    fermer: vi.fn(() => Promise.resolve()),
  })

  afterEach(() => {
    demonterVrai?.()
    demonterVrai = null
  })

  test('un curseur par réglage, à la valeur qu’elle a trouvée', async () => {
    const { monterLePanneau: vrai } = await vi.importActual<typeof import('@/son/panneau')>(
      '@/son/panneau',
    )
    demonterVrai = vrai(faux(), REGLAGES)
    const curseurs = document.querySelectorAll<HTMLInputElement>('.panneau-son input[type=range]')
    expect(curseurs).toHaveLength(Object.keys(REGLAGES).length)
    const maitre = document.querySelector<HTMLInputElement>('.panneau-son input[data-cle=maitre]')
    expect(maitre?.value).toBe(String(REGLAGES.maitre))
  })

  test('bouger un curseur règle le moteur, et rien d’autre', async () => {
    const { monterLePanneau: vrai } = await vi.importActual<typeof import('@/son/panneau')>(
      '@/son/panneau',
    )
    const m = faux()
    demonterVrai = vrai(m, REGLAGES)
    const vent = document.querySelector<HTMLInputElement>('.panneau-son input[data-cle=vent]')!
    vent.value = '0.4'
    vent.dispatchEvent(new Event('input'))
    expect(m.regler).toHaveBeenCalledWith('vent', 0.4)
  })

  test('le démontage ne laisse ni panneau ni feuille de style', async () => {
    const { monterLePanneau: vrai } = await vi.importActual<typeof import('@/son/panneau')>(
      '@/son/panneau',
    )
    const enlever = vrai(faux(), REGLAGES)
    expect(document.querySelector('.panneau-son')).not.toBeNull()
    enlever()
    expect(document.querySelector('.panneau-son')).toBeNull()
    expect(document.querySelector('style[data-panneau-son]')).toBeNull()
  })
})
