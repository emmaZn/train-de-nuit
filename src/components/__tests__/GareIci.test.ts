import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

/**
 * La composition de « ici », lue dans la source du SFC : Vitest ne charge pas
 * le CSS scopé d'un composant. Ça ne dit rien du rendu — l'épreuve est à
 * l'œil, dans la scène en mouvement — mais ça épingle ce qu'Emmanuelle a
 * tranché le 23 novembre 2026 : la signature en bas au centre, et la phrase
 * mise en avant.
 */
function source(): string {
  return readFileSync('src/components/gares/GareIci.vue', 'utf8')
}

function regle(src: string, selecteur: string): string {
  return new RegExp(`${selecteur}\\s*\\{([^}]*)\\}`).exec(src)?.[1] ?? ''
}

test('la plaque reste à gauche, sur la marge du site', () => {
  // Emmanuelle, le 24/11 : « sur "ici" laisse le texte à gauche stp », puis
  // « ok nice pour ici » devant la plaque. Le nom, lui, est le pied de page.
  const m = regle(source(), '\\.mot')
  expect(m).toMatch(/left:\s*var\(--marge-ecran\)/)
  expect(m).not.toMatch(/translateX/)
  expect(source()).not.toMatch(/Emmanuelle Zenou/)
})

test('la phrase et la mention sont en mono', () => {
  // Sa décision du 24 : « on utilise la font mono partout ». Une plaque est un
  // objet de la gare, pas une parole de voyageur.
  const src = source()
  expect(regle(src, '\\.phrase')).toMatch(/font-family:\s*var\(--police-mono\)/)
  expect(regle(src, '\\.mention')).toMatch(/font-family:\s*var\(--police-mono\)/)
})

test('la tache de nuit est partie : c’est la plaque qui rend lisible', () => {
  // Le dégradé du 23 novembre n'a plus lieu d'être — le fond opaque de la
  // plaque éteint le massif, et sans laisser d'arête sur le grain.
  expect(source()).not.toMatch(/radial-gradient/)
  expect(source()).toMatch(/PlaqueGrainee/)
})

test('la mention ouvre la gare, sans prendre la voix', () => {
  // « Bienvenue » est parti avec la plaque : c'est la mention qui ouvre
  // maintenant, et elle reste sous la phrase en corps comme en intensité.
  const m = regle(source(), '\\.mention')
  const phrase = regle(source(), '\\.phrase')
  const taille = (r: string): number => Number(/font-size:\s*([\d.]+)px/.exec(r)?.[1] ?? 0)
  expect(taille(m)).toBeLessThan(taille(phrase))
  expect(m).toMatch(/opacity:\s*var\(--faible\)/)
})

/*
 * Il y avait ici trois tests du pied de page — dont deux identiques, même nom
 * et même corps. Ils comparaient la phrase de « ici » à la signature, et la
 * tache de la signature à celle de la bulle.
 *
 * « Enlève la signature je pense », le 5 décembre 2026 : il n'y a plus de pied
 * de page, donc plus rien à comparer. Ce qui survit de leur motif, c'est la
 * règle elle-même — « pas d'égotrip » (CONCEPT §2) — et elle est désormais
 * tenue par le site entier : le nom ne paraît plus nulle part à l'écran
 * (`smoke.test.ts`). Reste à dire que la phrase est bien ce qu'il y a de plus
 * fort sur « ici », et ça ne demande personne d'autre.
 */
test('la phrase est ce qu’il y a de plus fort sur « ici »', () => {
  const src = source()
  const phrase = regle(src, '\\.phrase')
  const taille = (r: string): number => Number(/font-size:\s*([\d.]+)px/.exec(r)?.[1] ?? 0)
  expect(phrase).toMatch(/opacity:\s*var\(--fort\)/)
  // Plus grande que la mention, le seul autre texte de la plaque.
  expect(taille(phrase)).toBeGreaterThan(taille(regle(src, '\\.mention')))
})
