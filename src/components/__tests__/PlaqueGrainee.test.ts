import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import PlaqueGrainee from '@/components/PlaqueGrainee.vue'

function source(): string {
  return readFileSync('src/components/PlaqueGrainee.vue', 'utf8')
}

test('la plaque porte son fond et son cadre, et laisse passer son contenu', () => {
  const w = mount(PlaqueGrainee, { slots: { default: '<p class="dit">une phrase</p>' } })
  expect(w.find('canvas').exists()).toBe(true)
  expect(w.find('.dit').text()).toBe('une phrase')
})

test('le fond suit l’œil, donc il est en CSS et non dans le canevas', () => {
  // L'œil fait défiler les couleurs de nuit : un fond peint dans le canevas
  // retarderait d'une image, ou demanderait de recuire à chaque changement.
  const s = source()
  expect(s).toMatch(/background:\s*var\(--fond\)/)
  expect(s).not.toMatch(/fillRect\(0, 0, w, h\)/)
})

test('le cadre est en cellules de grain, jamais un `border`', () => {
  // Un trait CSS serait la seule chose du site qui ne soit pas du grain (§2).
  const s = source()
  expect(s).toMatch(/CELLULE_CADRE/)
  expect(s).toMatch(/TROUS/)
  expect(s).not.toMatch(/border:\s*1px/)
})

test('le cadre n’a pas de biseau : quatre segments, quatre angles droits', () => {
  // Emmanuelle, le 24/11 : « pas de bizot ». C'est ce qui distingue ces
  // plaques du cartouche du panneau des départs, coupé à 45°.
  const s = source()
  const segments = (s.match(/^\s*segment\(ctx,/gm) ?? []).length
  expect(segments).toBe(4)
})

test('le cadre ne vole le pointeur de rien', () => {
  // Il couvre toute la plaque : sans ça il prendrait les clics du contenu.
  expect(source()).toMatch(/\.cadre\s*\{[^}]*pointer-events:\s*none/)
})

test('les valeurs du grain viennent du projet, elles ne sont pas recopiées', () => {
  const s = source()
  expect(s).toMatch(/from '@\/scene\/grain'/)
  expect(s).not.toMatch(/=\s*0\.02\b/)
  expect(s).not.toMatch(/#EDEDED/)
})

/*
 * Le cadre suit le thème — et il faut le vérifier en le faisant bouger, pas en
 * relisant le source.
 *
 * Tant que l'astre rechargeait la page, « lu au moment du dessin » suffisait :
 * le dessin arrivait toujours après. Depuis que la bascule rebâtit la scène
 * sans recharger (6 décembre 2026), le cadre restait peint dans la couleur du
 * mode d'avant — c'est-à-dire **invisible**, les deux modes étant l'inverse
 * l'un de l'autre. Le site revenait de l'autre mode avec des plaques sans
 * cadre, et pas une erreur nulle part.
 */
const ENCRE = '#151517'
const CRAIE = '#e6e6ea'

/**
 * jsdom n'a ni boîte ni canevas : on lui prête les deux, et on note le trait.
 *
 * Les traits sont notés **par canevas**. Les tests plus haut montent des
 * plaques qu'ils ne démontent pas, et elles regardent le thème comme celle-ci :
 * une liste commune compterait leurs cuissons avec la nôtre.
 */
function monterEnPeignant() {
  const traits: Array<{ cv: HTMLCanvasElement; trait: string }> = []
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(96)
  // `getContext` est surchargé (2d, webgl, webgpu…) : le cast dit laquelle on
  // remplace, sinon TypeScript choisit la dernière et réclame une WebGPU.
  function faireUnContexte(this: HTMLCanvasElement) {
    const cv = this
    return {
      setTransform() {},
      clearRect() {},
      fillRect() {},
      set fillStyle(v: string) {
        traits.push({ cv, trait: v })
      },
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    faireUnContexte as unknown as HTMLCanvasElement['getContext'],
  )
  const w = mount(PlaqueGrainee, {
    attachTo: document.body,
    slots: { default: '<p>une phrase</p>' },
  })
  const toile = w.find('canvas').element as HTMLCanvasElement
  /** Ce que **cette** plaque-ci a peint, et elle seule. */
  const siens = () => traits.filter((t) => t.cv === toile).map((t) => t.trait)
  return { w, siens }
}

/** Le rappel d'un `MutationObserver` arrive en microtâche. */
const microtache = () => new Promise((fin) => setTimeout(fin, 0))

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-mode')
})

test('le cadre est recuit quand le thème change, et dans la couleur neuve', async () => {
  const { w, siens } = monterEnPeignant()
  const plaque = w.element as HTMLElement

  plaque.style.setProperty('--trait', CRAIE)
  document.documentElement.dataset.mode = 'nuit'
  await microtache()
  expect(siens().at(-1), 'de nuit, le trait est de craie').toBe(CRAIE)

  plaque.style.setProperty('--trait', ENCRE)
  document.documentElement.dataset.mode = 'jour'
  await microtache()
  expect(siens().at(-1), 'de jour, le trait est d’encre').toBe(ENCRE)
  w.unmount()
})

test('la plaque démontée ne regarde plus le thème', async () => {
  const { w, siens } = monterEnPeignant()
  w.unmount()
  const avant = siens().length
  document.documentElement.dataset.mode = 'jour'
  await microtache()
  expect(siens()).toHaveLength(avant)
})
