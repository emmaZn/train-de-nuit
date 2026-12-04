import { afterEach, describe, expect, test, vi } from 'vitest'
import { ecrireSonDemande, lireSonDemande } from '@/son/memoire'

/*
 * Pourquoi le bouton se souvient : le jour/nuit recharge la page — il doit
 * connaître le mode avant le premier pixel —, et un rechargement détruit le
 * contexte audio au milieu de la visite. Sans mémoire, changer la lumière
 * ferait redemander le son. Sa réponse du 5 décembre : « il reste allumé. »
 */
describe('la mémoire du bouton', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  test('ce qu’on écrit se relit', () => {
    ecrireSonDemande(true)
    expect(lireSonDemande()).toBe(true)
    ecrireSonDemande(false)
    expect(lireSonDemande()).toBe(false)
  })

  test('sans rien en mémoire, le son est éteint', () => {
    localStorage.clear()
    expect(lireSonDemande()).toBe(false)
  })

  test('une valeur inconnue en mémoire vaut éteint', () => {
    localStorage.setItem('train-de-nuit:son', 'peut-être')
    expect(lireSonDemande()).toBe(false)
  })

  // Navigation privée, stockage plein, cookies tiers coupés : `localStorage`
  // lève au lieu de rendre `null`. Mémoriser est un confort, pas une fonction.
  test('un localStorage qui lève ne casse pas la lecture', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('stockage refusé')
    })
    expect(lireSonDemande()).toBe(false)
  })

  test('un localStorage qui lève ne casse pas l’écriture', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('stockage plein')
    })
    expect(() => ecrireSonDemande(true)).not.toThrow()
  })
})
