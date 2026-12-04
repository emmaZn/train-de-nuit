import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ouvrirLeSon } from '@/son'
import { creerFauxContexte } from './faux-audio'
import type { FauxContexte } from './faux-audio'

/*
 * Le moteur assemblé : la chaîne, le monde, la musique, et une seule poignée
 * pour Vue. C'est aussi le seul endroit qui connaisse une horloge — il calcule
 * le `dt` que le monde intègre, à partir de `currentTime`, parce que c'est la
 * seule horloge qui ne dérive pas quand l'onglet passe derrière.
 */
describe('le moteur', () => {
  let ctx: FauxContexte

  beforeEach(() => {
    ctx = creerFauxContexte()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 404 })),
    )
  })

  afterEach(() => vi.unstubAllGlobals())

  const ouvrir = () => ouvrirLeSon(() => ctx as unknown as AudioContext)

  test('ouvrir rend un moteur qui suit et qui se ferme', async () => {
    const moteur = await ouvrir()
    expect(moteur).not.toBeNull()
    moteur!.suivre(0.5)
    await expect(moteur!.fermer()).resolves.toBeUndefined()
  })

  /*
   * Review Focus 2 : le navigateur refuse l'audio. Vieux navigateur, politique
   * de la page, iOS en mode silencieux — `new AudioContext()` lève. La page ne
   * doit pas tomber avec lui : le son est un supplément.
   */
  test('un AudioContext qui lève rend null, sans remonter d’erreur', async () => {
    await expect(
      ouvrirLeSon(() => {
        throw new Error('refusé')
      }),
    ).resolves.toBeNull()
  })

  test('le dt vient de l’horloge du son, pas de celle du mur', async () => {
    const moteur = await ouvrir()
    // Trente secondes d'onglet en arrière-plan, puis la première image au retour.
    ctx.avancer(30)
    expect(() => moteur!.suivre(1)).not.toThrow()
    // La borne de l'horloge de la distance tient : pas une salve de joints.
    const programmes = ctx.demarrages.filter((d) => d.quand > ctx.currentTime).length
    expect(programmes).toBeLessThan(10)
  })

  test('fermer deux fois de suite ne lève pas', async () => {
    const moteur = await ouvrir()
    await moteur!.fermer()
    await expect(moteur!.fermer()).resolves.toBeUndefined()
  })

  test('suivre après fermeture ne lève pas', async () => {
    const moteur = await ouvrir()
    await moteur!.fermer()
    expect(() => moteur!.suivre(1)).not.toThrow()
  })

  test('le monde sonne même quand le morceau n’arrive pas', async () => {
    // `fetch` rend 404 : le chargement échoue, et le monde continue.
    const moteur = await ouvrir()
    expect(moteur).not.toBeNull()
    moteur!.suivre(1)
    expect(ctx.noeuds.some((n) => n.genre === 'limiteur')).toBe(true)
  })

  test('le réverbère et l’oiseau passent par le moteur', async () => {
    const moteur = await ouvrir()
    const avant = ctx.demarrages.length
    moteur!.declic(true)
    moteur!.oiseau()
    expect(ctx.demarrages.length).toBeGreaterThan(avant)
  })

  test('régler aiguille vers le bon propriétaire', async () => {
    const moteur = await ouvrir()
    moteur!.regler('maitre', 0.1)
    moteur!.regler('vent', 0.9)
    moteur!.regler('musVol', 0.2)
    const gains = ctx.noeuds
      .filter((n) => n.genre === 'gain')
      .map((n) => (n.gain as { value: number }).value)
    expect(gains).toContain(0.1)
    expect(gains).toContain(0.9)
  })

  test('il sait dire son niveau, pour le panneau de développement', async () => {
    const moteur = await ouvrir()
    expect(moteur!.niveau()).toBe(0)
  })
})
