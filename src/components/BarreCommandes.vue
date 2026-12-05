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
 * 18 px entre les marques, 20 px de dessin dedans, et le bloc — signature
 * comprise — centré dans la bande sombre sous la voie à 2,5 px près.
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
  bottom: var(--marge-ecran);
  transform: translateX(-50%);
  /* Au-dessus de la scène, sous la plaque du panneau (15) et le CV (20). */
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 18px;

  /*
   * Le cadre — « qu'elle ressemble à une vraie barre de contrôle », le
   * 5 décembre 2026. Deux choses seulement, et le site n'en a pas d'autres à
   * offrir : un trait, et le fond.
   *
   * Le trait est au **fort** (0,95), et c'est la scène qui l'a décidé, pas le
   * raisonnement. Il a d'abord été posé au murmure (0,2), en se disant qu'un
   * cadre ne doit pas crier plus fort que son contenu : **invisible**. Puis au
   * faible (0,42), le poids des marques qu'il contient : il se lisait sur le
   * fond sombre, en haut contre la locomotive, et se noyait partout où le
   * grain est dense — un cadre qui n'existe que sur trois côtés.
   *
   * La barre se tient sur la terre, là où le grain est le plus blanc. Rien
   * d'à demi éteint ne s'y lit : seul un trait à pleine valeur tient contre
   * lui. C'est, au fond, la règle du site — *blanc ou absent* — rappelée par
   * l'endroit où la barre est posée.
   *
   * Il est tiré du jeton par `calc` et non écrit « 95 % », sans quoi les deux
   * dériveraient en silence.
   *
   * Le fond est celui du site, et c'est ce qui en fait un objet plutôt qu'un
   * trait posé sur le vide : la barre masque le grain derrière elle, comme le
   * corps du train masque la montagne. Dans la bande sombre sous la voie, où
   * le reflet s'éteint déjà, on ne voit donc que le trait.
   *
   * Aucun arrondi : le site n'a que des cercles (les points des gares) et des
   * angles droits (la plaque, le cadran, le cadre du panneau).
   *
   * Les deux nombres à tourner si c'est trop ou pas assez : le `padding`
   * ci-dessous, et le `calc` du trait.
   */
  padding: 6px 12px;
  border: 1px solid color-mix(in srgb, var(--trait) calc(var(--fort) * 100%), transparent);
  background: var(--fond);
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
    /* Et le cadre s'en va : en haut à côté de la frise, ce n'est plus une
       barre mais une rangée de repères, comme les gares à sa gauche. Un cadre
       y ferait un deuxième objet dans la bande qui n'en porte qu'un. */
    padding: 0;
    border: 0;
    background: none;
  }
}
</style>
