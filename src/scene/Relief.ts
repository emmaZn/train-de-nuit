/**
 * Le massif dans la scène : Three le calcule dans son propre canvas, Pixi le
 * consomme comme n'importe quelle texture.
 *
 * C'est ce qui permet de ne rien changer d'autre — le reflet le reflète et le
 * filtre de recoloration le recolore, exactement comme du temps de la séquence
 * d'images. La différence est qu'il est calculé à la résolution réelle de
 * l'écran, et qu'il tourne en continu.
 *
 * Le ciel, lui, ne reste plus derrière : il passe **devant** le massif, pour
 * que son grain continue sur le flanc au lieu de s'arrêter sur la silhouette
 * (voir `plansDuDecor` dans Scene.ts).
 */
import { CanvasSource, Container, Sprite, Texture } from 'pixi.js'

import { Massif, decoder } from './Massif'
import {
  ECHELLE_MONTAGNES,
  HORIZON,
  STAGE,
  bornesFenetre,
  facteurCadre,
  fenetreVisible,
  toursMassif,
} from './layout'
import type { Cadre, Frame } from './layout'
import type { Manifest } from './types'

/**
 * Plafond de sécurité, par-dessus celui du GPU. Un écran 5K demanderait plus
 * de 5000 px de large ; au-delà de celui-ci on préfère un léger agrandissement
 * à une texture de plusieurs centaines de mégaoctets.
 */
const TAILLE_MAX = 8192

/**
 * Densité de pixels maximale pour le massif, quoi qu'en dise l'écran.
 *
 * **Le défaut du 25 novembre 2026.** Emmanuelle : « la texture horrible de la
 * montagne » — sur son téléphone seulement, « ok » sur l'ordinateur. Le grain
 * se compte en texels du rendu (`GRAIN_ECRAN` dans `Massif.ts`), et le rendu
 * se faisait à la densité de l'écran : son Mac est à 2, un téléphone est à 3
 * ou plus. Le même 1,5 texel y valait donc 0,75 pixel de CSS d'un côté et 0,5
 * de l'autre — un grain deux fois plus fin que celui qu'elle avait validé, à
 * la limite de ce qu'un écran peut tenir sans scintiller.
 *
 * Ce n'est pas une affaire de plafond de texture : le rendu ne couvre que la
 * fenêtre visible, soit un peu plus de mille pixels de cadre sur un téléphone,
 * et même à trois on reste très loin des 4096 d'un GPU mobile. C'est bien la
 * **densité seule** qui amincit le grain.
 *
 * **Rouvert le 5 décembre 2026** : « plus de définition à la montagne », sur
 * les écrans denses. Le plafond passe donc à trois, et il faut dire ce que
 * cela défait — sur un téléphone à dpr 3, le grain redevient 0,5 pixel de CSS
 * au lieu de 0,75, c'est-à-dire **exactement l'image qu'elle appelait « la
 * texture horrible de la montagne »**. Ce qui a changé entre-temps : la
 * rotation est bien plus lente qu'alors (`DUREE_ETAPE` 9 contre 6), et la
 * vitesse est le levier le plus fort sur le scintillement. À juger sur un
 * vrai téléphone, pas ici.
 *
 * Les écrans à 1 et à 2 ne changent toujours pas d'un pixel : son ordinateur
 * reste ce qu'elle a validé, et elle ne verra donc **rien** de ce changement
 * sur son Mac.
 */
export const RESOLUTION_MAX = 3

/**
 * Largeur du rendu du massif, en pixels, pour ce cadre et cet écran.
 *
 * Trois bornes se croisent ici : ce qu'il faudrait pour un texel par pixel,
 * ce que la densité d'écran mérite (`RESOLUTION_MAX`), et ce que le GPU sait
 * tenir. Fonction à part parce que c'est elle qu'un test peut interroger, là
 * où `appliquer` demande un WebGL.
 */
export function tailleDuRendu(
  largeurCadre: number,
  echelleEcran: number,
  resolution: number,
  plafondTexture: number,
): number {
  const voulue = largeurCadre * echelleEcran * Math.min(resolution, RESOLUTION_MAX)
  return Math.max(1, Math.round(Math.min(voulue, plafondTexture, TAILLE_MAX)))
}

/**
 * La carte de relief, ramenée à des hauteurs 0..1.
 *
 * `colorSpaceConversion: 'none'` est ce qui garantit qu'on relit les octets
 * écrits par le pipeline, et pas une version gérée en couleur : la hauteur
 * voyage sur deux canaux, un octet déplacé ferait un trou de 256 niveaux.
 */
async function chargerCarte(url: string) {
  const reponse = await fetch(url)
  if (!reponse.ok) throw new Error(`carte de relief introuvable : ${url}`)
  const bitmap = await createImageBitmap(await reponse.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  // Les dimensions se lisent avant close() : après, elles valent zéro.
  const largeur = bitmap.width
  const hauteur = bitmap.height
  const c = document.createElement('canvas')
  c.width = largeur
  c.height = hauteur
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('pas de contexte 2d pour lire la carte de relief')
  ctx.drawImage(bitmap, 0, 0)
  const { data } = ctx.getImageData(0, 0, largeur, hauteur)
  bitmap.close()

  const hauteurs = decoder(data, largeur, hauteur)
  let max = 0
  for (const v of hauteurs) if (v > max) max = v
  // Un relief plat ne produit aucun point : autant le dire ici plutôt que de
  // laisser une montagne vide à l'écran.
  if (max < 0.5) throw new Error(`carte de relief plate (max ${max.toFixed(3)}) : ${url}`)
  return { hauteurs, largeur, hauteur }
}

export class Relief {
  private readonly racine = new Container()
  private readonly sprite = new Sprite()
  private canvas: HTMLCanvasElement | null = null
  private source: CanvasSource | null = null
  private massif: Massif | null = null

  private fenetre: Cadre = { x: 0, y: 0, width: STAGE.width, height: HORIZON }
  private echelleEcran = 1
  /** Ouverture de la caméra : elle change à chaque pixel de hauteur, sans rien recharger. */
  private echelleMassif = ECHELLE_MONTAGNES
  private resolution = 1
  private legs = 0
  private dernierRendu = Number.NaN

  constructor(parent: Container) {
    this.racine.addChild(this.sprite)
    parent.addChild(this.racine)
  }

  /** Peut échouer : sans WebGL 2 pour Three, la scène garde son train. */
  async charger(manifest: Manifest): Promise<void> {
    if (!manifest.carte) return
    const carte = await chargerCarte(manifest.carte.path)
    const canvas = document.createElement('canvas')
    const massif = new Massif(canvas, carte.hauteurs, carte.largeur, carte.hauteur)
    this.canvas = canvas
    this.massif = massif
    // Au plus proche voisin : si le GPU force un agrandissement malgré les
    // deux plafonds, mieux vaut des points un peu inégaux que des points
    // fondus — toute la scène est dessinée ainsi, reflet compris.
    this.source = new CanvasSource({
      resource: canvas,
      alphaMode: 'premultiplied-alpha',
      scaleMode: 'nearest',
    })
    this.sprite.texture = new Texture({ source: this.source })
    this.appliquer()
  }

  /**
   * La part de la scène qu'on voit, et à quelle densité de pixels. `frame` est
   * celui de `cadrageScene` : son `offsetY` porte déjà le décalage.
   */
  cadrer(
    frame: Frame,
    viewportW: number,
    viewportH: number,
    resolution: number,
    echelle: number,
  ): void {
    this.fenetre = fenetreVisible(frame, viewportW, viewportH)
    this.echelleEcran = frame.scale
    this.resolution = resolution
    this.echelleMassif = echelle
    this.appliquer()
  }

  private appliquer(): void {
    const f = this.fenetre
    this.sprite.position.set(f.x, f.y)
    if (!this.massif || !this.canvas || !this.source) return

    // Un texel du rendu pour un pixel de l'écran — à deux pixels d'écran par
    // pixel de CSS au plus, au-delà desquels le grain se perd et la texture
    // dépasse ce que les GPU de téléphone savent tenir.
    const largeur = tailleDuRendu(
      f.width,
      this.echelleEcran,
      this.resolution,
      this.massif.tailleMax,
    )
    const hauteur = Math.max(1, Math.round((largeur * f.height) / f.width))

    this.massif.cadrer(
      largeur,
      hauteur,
      bornesFenetre(f, this.echelleMassif),
      // La taille du grain se mesure sur le cadre Blender, pas sur le canvas :
      // les deux ne coïncident que si la fenêtre est exactement ce cadre.
      largeur * facteurCadre(f, this.echelleMassif),
    )
    this.source.resize(largeur, hauteur, 1)
    // Après le redimensionnement, et pas avant : Pixi déduit l'échelle du
    // sprite de la taille de sa texture, et la fixerait sur l'ancienne.
    this.sprite.setSize(f.width, f.height)
    this.dernierRendu = Number.NaN
    this.dessiner()
  }

  /** Le store, hors rendu : on ne fait que retenir la distance parcourue. */
  setLegs(legs: number): void {
    this.legs = legs
  }

  /**
   * Appelé dans le tick, juste avant que Pixi dessine. Rendre ailleurs
   * exposerait au vidage du tampon entre deux images.
   */
  dessiner(): void {
    if (!this.massif || !this.source) return
    // À quai, rien ne tourne : recalculer un million de triangles soixante
    // fois par seconde coûterait de la batterie pour une image identique.
    // La texture garde la dernière, côté GPU.
    if (this.legs === this.dernierRendu) return
    this.dernierRendu = this.legs
    this.massif.tourner(toursMassif(this.legs))
    this.massif.rendre()
    this.source.update()
  }

  detruire(): void {
    this.massif?.detruire()
    this.massif = null
    this.source?.destroy()
    this.source = null
    this.canvas = null
    this.racine.destroy({ children: true })
  }
}
