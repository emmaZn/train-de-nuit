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
  }
}
</style>
