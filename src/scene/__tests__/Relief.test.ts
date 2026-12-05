import { readFileSync } from 'node:fs'

import { describe, expect, test } from 'vitest'

import { GRAIN_ECRAN } from '@/scene/Massif'
import { RESOLUTION_MAX, tailleDuRendu } from '@/scene/Relief'
import { cadrageScene, fenetreVisible } from '@/scene/layout'

/**
 * **« La texture horrible de la montagne. »**
 *
 * Emmanuelle, le 24 novembre 2026, sur son téléphone — et « ok » sur
 * l'ordinateur. Les deux moitiés de la phrase comptent autant l'une que
 * l'autre : ce fichier tient le téléphone **et** garde l'ordinateur tel quel.
 *
 * Le grain du massif se compte en texels du rendu. Sa taille à l'écran est
 * donc l'inverse de la densité à laquelle on rend.
 *
 * **Le plafond est passé de 2 à 3 le 5 décembre 2026** — « plus de définition
 * à la montagne », sur les écrans denses. Ce fichier disait l'inverse la
 * veille, et ce qu'il dit maintenant est le prix de ce choix.
 */

describe('la densité à laquelle le massif se rend', () => {
  test('un écran ordinaire et un écran Retina ne bougent pas', () => {
    // La condition de tout le reste : elle a jugé le grain sur un Mac à 2.
    for (const resolution of [1, 2]) {
      expect(tailleDuRendu(4000, 0.5, resolution, 8192)).toBe(2000 * resolution)
    }
  })

  test('la densité suit l’écran jusqu’à trois, et s’arrête là', () => {
    expect(tailleDuRendu(4000, 0.5, 2.625, 8192)).toBe(Math.round(2000 * 2.625))
    expect(tailleDuRendu(4000, 0.5, 3, 8192)).toBe(6000)
    // Au-delà, plus rien ne bouge : un dpr 4 rend comme un dpr 3.
    const a3 = tailleDuRendu(4000, 0.5, 3, 8192)
    for (const resolution of [3.5, 4, 5]) {
      expect(tailleDuRendu(4000, 0.5, resolution, 8192), `dpr ${resolution}`).toBe(a3)
    }
  })

  test('le plafond du GPU s’applique encore, et celui de sécurité aussi', () => {
    expect(tailleDuRendu(4000, 2, 2, 4096)).toBe(4096)
    expect(tailleDuRendu(40000, 2, 2, 1e9)).toBe(8192)
  })

  /**
   * ⚠️ **Ce test disait le contraire jusqu'au 5 décembre 2026**, et son
   * ancien nom était « sur un téléphone, le grain fait la même taille que sur
   * son Mac ». C'était le correctif du 25 novembre, posé après « la texture
   * horrible de la montagne » — sur son téléphone seulement, « ok » sur
   * l'ordinateur.
   *
   * Le plafond à 3 rend donc le grain **plus fin** sur un écran dense : 0,5
   * pixel de CSS au lieu de 0,75. C'est la définition demandée, et c'est
   * aussi l'image qu'elle avait rejetée. Ce qui a changé entre-temps : la
   * rotation est bien plus lente (`DUREE_ETAPE` 9 contre 6), et la vitesse
   * est le levier le plus fort sur le scintillement. À juger sur un vrai
   * téléphone.
   */
  test('sur un écran dense, le grain est plus fin que sur son Mac', () => {
    const { frame } = cadrageScene(412, 915)
    const cadre = fenetreVisible(frame, 412, 915)

    /** La cellule de grain, en pixels de CSS, telle qu'on la voit. */
    const grainVu = (dpr: number) => {
      const rendue = tailleDuRendu(cadre.width, frame.scale, dpr, 4096)
      // Un texel du rendu, ramené aux pixels de CSS qu'il occupe à l'écran.
      return (GRAIN_ECRAN * cadre.width * frame.scale) / rendue
    }

    // Son Mac est à 2, et il ne bouge pas d'un pixel.
    expect(grainVu(2)).toBeCloseTo(GRAIN_ECRAN / 2, 6)
    // Un écran dense descend jusqu'à un tiers, et s'arrête là.
    for (const dpr of [3, 3.5, 4]) {
      expect(grainVu(dpr), `dpr ${dpr}`).toBeCloseTo(GRAIN_ECRAN / 3, 6)
    }
    expect(GRAIN_ECRAN / 3).toBeLessThan(GRAIN_ECRAN / 2)
  })

  test('même à cette densité, aucun GPU mobile n’est mis en difficulté', () => {
    // Le rendu ne couvre que la fenêtre visible, pas tout le massif : ce qu'on
    // demande sur un téléphone reste très loin des 4096 d'un GPU d'entrée.
    const { frame } = cadrageScene(412, 915)
    const cadre = fenetreVisible(frame, 412, 915)
    expect(tailleDuRendu(cadre.width, frame.scale, 3, 4096)).toBeLessThan(2048)
  })

  test('trois, parce qu’elle a demandé plus de définition le 5 décembre', () => {
    expect(RESOLUTION_MAX).toBe(3)
  })

  test('le massif reste une image, pas une page : rien ne l’agrandit en douce', () => {
    // `appliquer` ne peut pas tourner sans WebGL : on tient le texte qui dit
    // comment la texture est filtrée, faute de pouvoir la regarder.
    expect(readFileSync('src/scene/Relief.ts', 'utf8')).toMatch(/scaleMode:\s*'nearest'/)
  })
})
