<script setup lang="ts">
/**
 * La barre du bas : les trois commandes permanentes du site, rassemblées.
 *
 * « Mmh peut-être qu'on pourrait créer une toolbar en bas ? » — le 4 décembre
 * 2026, quand le son a eu besoin d'une marque et que le coin haut droit en a
 * compté quatre. Trois places ont été rendues sur la scène qui tourne et
 * regardées côte à côte ; elle a choisi celle-ci.
 *
 * Ce qu'elle gagne n'est pas d'avoir une barre, c'est d'avoir **vidé le
 * coin** : le haut de l'écran redevient la frise et rien d'autre. Et le bas
 * est la seule zone que la scène vide exprès — le reflet s'y éteint et ses
 * points y grisent — où la signature était déjà posée.
 *
 * Le gabarit a été mesuré sur la scène le 5 décembre : 36 px de boîte,
 * 18 px entre les marques, 20 px de dessin dedans. Il visait alors à centrer
 * le bloc — signature comprise — dans la bande sombre sous la voie, à 2,5 px
 * près. La signature est partie le soir même et la barre est descendue à
 * 24 px du bord : ce centrage ne vaut plus, seules les trois mesures de la
 * rangée tiennent encore.
 *
 * La barre reste le **dernier bloc du DOM** : on tabule toujours frise → gare
 * → liste des étoiles → commandes, comme vérifié le 23 novembre 2026.
 */
import SonButton from '@/components/SonButton.vue'
import ModeButton from '@/components/ModeButton.vue'
import LangueButton from '@/components/LangueButton.vue'
import { DEFAUT } from '@/scene/palette'
import type { Mode } from '@/scene/palette'

withDefaults(defineProps<{ mode?: Mode; son?: boolean }>(), { mode: DEFAUT, son: false })
defineEmits<{ basculerSon: []; changerMode: [mode: Mode] }>()
</script>

<template>
  <div class="barre">
    <SonButton :ouvert="son" @basculer="$emit('basculerSon')" />
    <ModeButton :mode="mode" @change="(m) => $emit('changerMode', m)" />
    <LangueButton />
  </div>
</template>

<style scoped>
/*
 * Sur téléphone : une barre, centrée au bas de l'écran. C'est la pose de
 * départ, et c'est la bonne par défaut — un petit écran n'a pas de coin à
 * donner, et le bas est la seule zone que la scène vide exprès.
 */
.barre {
  position: fixed;
  left: 50%;
  /*
   * 24 px, et non `--marge-ecran` (40) : « on peut descendre un peu la barre
   * sur téléphone ? », le 5 décembre 2026. Deux hauteurs ont été rendues sur
   * la scène ; à 14 la pilule touchait presque le bord.
   *
   * La marge d'écran est ce que le **texte** respecte — « ici », le
   * formulaire, le bord droit de la voie en haut. La pilule n'est pas du
   * texte posé dans la page : elle flotte au-dessus du dessin, donc elle se
   * range plus près du bord, comme une barre d'application. C'est la même
   * raison qui lui donne un rayon là où le site n'a que des angles droits.
   */
  bottom: 24px;
  transform: translateX(-50%);
  /* Au-dessus de la scène, sous la plaque du panneau (15) et le CV (20). */
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 18px;

  /*
   * La pilule — « on peut encadrer la barre de contrôle ? Qu'elle ressemble à
   * une vraie barre de contrôle », puis « ça devrait être plus "UI web" », le
   * 5 décembre 2026. Un premier cadre a été posé à angles droits et regardé
   * sur la scène du téléphone ; il faisait une boîte de plus dans un dessin
   * qui en a déjà. Trois formes ont été rendues côte à côte, elle a pris
   * celle-ci.
   *
   * C'est la seule chose du site qui ne suive pas la règle des angles droits,
   * et c'est exactement ce qui la fait lire : la barre **n'appartient pas au
   * dessin**. Elle flotte par-dessus, donc elle a le droit d'avoir la forme
   * d'un objet d'écran plutôt que celle d'une plaque du décor.
   *
   * Le verre, et non un fond plein : la barre se tient sur la terre, là où le
   * grain est le plus blanc, et un fond opaque y découperait un trou dans la
   * montagne. Flou, le grain passe au travers — on voit qu'il y a quelque
   * chose dessous, sans le lire. C'est ce qui la pose *sur* la scène au lieu
   * de la creuser.
   *
   * Les deux valeurs du verre sont tirées des jetons par `color-mix`, jamais
   * écrites en dur : le mode jour est une inversion exacte, et une couleur à
   * elle ne tournerait pas avec lui. Les pourcentages, eux, ne sont pas des
   * jetons d'encre — les jetons gradent de l'encre contre la scène, et ici
   * c'est la matière de la vitre. Ils ont été réglés en regardant.
   *
   * `-webkit-` à la main : il n'y a pas d'autoprefixer dans la chaîne, Safari
   * n'a l'écriture courte que depuis la 18, et cette barre est d'abord celle
   * du téléphone. Le dépôt préfixe déjà ainsi (`VoletTexte`).
   *
   * Le `padding` est serré, et **nul en hauteur** : « on peut réduire un peu
   * le padding de la barre », puis « le padding en hauteur surtout », le
   * 5 décembre 2026. 8/20 au départ ; 6/16 rendu et indiscernable ; 4/14
   * rendu ; 0/14 posé.
   *
   * À zéro, la pilule fait exactement la hauteur des boîtes — 36 px — et ses
   * bouts deviennent des **demi-cercles exacts** (rayon 18, la moitié de la
   * boîte). Ce n'est pas une coïncidence qu'on a gardée par hasard : c'est le
   * plancher, et c'est là qu'elle se lit le plus comme une barre
   * d'application. Les marques gardent leur air : chacune porte déjà 8 px
   * autour de son dessin de 20, dans sa boîte de 36.
   *
   * Les trois nombres à tourner si c'est trop ou pas assez : ce `padding`, le
   * `28%` du trait, le `82%` du fond. Aucun n'est tenu par un test — ce sont
   * des réglages d'œil, pas des mesures qui tiennent quelque chose en place
   * (au contraire du `gap` et du `bottom`, qui le sont).
   */
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--trait) 28%, transparent);
  background: color-mix(in srgb, var(--fond) 82%, transparent);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}

/*
 * Sur grand écran : pas de barre du tout. Les trois commandes remontent dans
 * le coin haut droit, sur la ligne de la voie, à côté de la frise —
 * Emmanuelle, le 5 décembre 2026 : « peut-être la barre de contrôle que sur
 * mobile ; sur desktop tout reste en haut à côté de la frise ».
 *
 * Rien ne change d'elles en remontant : mêmes boîtes de 36, même écart de 18,
 * même ordre, même ordre de tabulation — c'est la même rangée, posée ailleurs.
 * Ce qui change est ce que la page leur doit : la voie leur dégage
 * `DEGAGEMENT_COMMANDES` à droite, et seulement ici (`layout.ts`).
 *
 * `min-width` et non le `max-width: 720px` habituel du dépôt : le gabarit
 * teste `largeur < SEUIL_MOBILE`, donc 720 est un grand écran. Avec
 * `max-width: 720px`, à cette largeur exacte, la voie dégagerait 160 px pour
 * une barre restée en bas — un trou pour personne.
 */
@media (min-width: 720px) {
  .barre {
    top: calc(var(--haut-voie) - 18px);
    right: var(--marge-ecran);
    bottom: auto;
    left: auto;
    transform: none;
    /* Et la pilule s'en va **tout entière**. En haut à côté de la frise, ce
       n'est plus une barre mais une rangée de repères, comme les gares à sa
       gauche : un objet y ferait un deuxième corps dans la bande qui n'en
       porte qu'un. Les cinq déclarations sont rendues une à une — un rayon ou
       un flou oubliés laisseraient la pilule flotter dans le coin. */
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
