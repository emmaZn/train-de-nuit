<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import { useRoute } from 'vue-router'
import BarreCommandes from '@/components/BarreCommandes.vue'
import CommandeReverbere from '@/components/CommandeReverbere.vue'
import EtoilesListe from '@/components/EtoilesListe.vue'
import NavFrise from '@/components/NavFrise.vue'
import PanneauDeparts from '@/components/PanneauDeparts.vue'
import RepliquesOiseaux from '@/components/RepliquesOiseaux.vue'
import StarTooltip from '@/components/StarTooltip.vue'
import { FRAME_KEY, RIDEAU_KEY, SCENE_KEY, useScene } from '@/composables/useScene'
import { useSon } from '@/composables/useSon'

const canvas = ref<HTMLCanvasElement | null>(null)
const { scene, mode, frame, rideau, generation, basculerMode } = useScene(canvas)

// La scène descend aux gares, qui lui demandent une dissolution.
provide(SCENE_KEY, scene)
provide(FRAME_KEY, frame)
provide(RIDEAU_KEY, rideau)

// Le son. Rien n'est chargé — ni Web Audio ni le morceau — avant que quelqu'un
// l'ait demandé : le moteur arrive par `import()` dans `useSon`.
const { ouvert: son, basculer: basculerSon } = useSon(scene)

// Le CV s'écrit par-dessus la gare : tout ce qui est dessous, derrière le
// voile, ne doit ni prendre le focus ni se laisser activer à l'aveugle.
const route = useRoute()
const cvOuvert = computed(() => route.name === 'cv')
</script>

<template>
  <!-- La clé, et non la décoration : une bascule de mode rebâtit la scène, et
       Pixi rend son contexte WebGL en partant. Un contexte rendu ne se reprend
       pas, donc il faut un élément neuf — c'est `generation` qui le demande, et
       Vue qui le pose. -->
  <canvas :key="generation" ref="canvas" class="scene"></canvas>
  <!-- Le fondu des bords : un vieux film. Sous la frise (2), donc il ne
       touche que la scène. Sa couleur est `--fondu-bord` et non `--fond` :
       le jour, se fondre vers le papier aurait éclairci les coins au lieu de
       les creuser (voir `base.css`). -->
  <div class="fondu" aria-hidden="true"></div>
  <!-- Sans boîte propre : ne change aucune mise en page, ne porte que `inert`. -->
  <div class="dessous" :inert="cvOuvert || undefined">
    <NavFrise />
  </div>
  <RouterView />
  <div class="dessous" :inert="cvOuvert || undefined">
    <RepliquesOiseaux />
    <!-- Avant le panneau des départs, et sans `z-index` : la plaque est à 15,
         elle passe donc devant ce bouton quoi qu'il arrive dans le gabarit. La
         plaque posée couvre le haut du mât ; les deux tiers bas restent
         dégagés, et c'est par là qu'on éteint la lampe panneau baissé
         (spec §5). Ce que la plaque recouvre, elle le prend : un appui qui
         tombe dessus s'arrête sur elle et n'atteint ni ce bouton ni la
         fenêtre. -->
    <CommandeReverbere />
    <!-- Hors des routes : il doit pouvoir s'effacer après le changement d'URL. -->
    <PanneauDeparts />
    <StarTooltip />
    <EtoilesListe />
    <!-- Dernier bloc du DOM, et c'est voulu : on tabule frise → gare → liste
         des étoiles → commandes, l'ordre vérifié le 23 novembre 2026. -->
    <BarreCommandes
      :mode="mode"
      :son="son"
      @changer-mode="basculerMode"
      @basculer-son="basculerSon"
    />
  </div>
</template>

<style scoped>
.dessous {
  display: contents;
}

.scene {
  position: fixed;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.fondu {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(
    ellipse 78% 78% at 50% 50%,
    transparent 40%,
    color-mix(in srgb, var(--fondu-bord) 55%, transparent) 72%,
    var(--fondu-bord) 100%
  );
}

/*
 * Le jour a son propre dégradé, **plus retenu que celui de la nuit** : le
 * centre reste papier franc et le sépia n'est plus qu'un liseré. Les deux
 * modes ont été jugés séparément sur image le 5 décembre 2026, et la nuit
 * était arrêtée avant ; c'est pour ne pas la rouvrir que la règle est ici
 * plutôt que dans des tokens de position.
 *
 * Sur du papier, le même dégradé qu'en nuit se voyait trop : le noir qui
 * mange un fond noir se remarque à peine, un sépia qui mange du blanc se
 * remarque beaucoup.
 */
:root[data-mode='jour'] .fondu {
  background: radial-gradient(
    ellipse 78% 78% at 50% 50%,
    transparent 52%,
    color-mix(in srgb, var(--fondu-bord) 34%, transparent) 78%,
    color-mix(in srgb, var(--fondu-bord) 72%, transparent) 100%
  );
}

/*
 * Et le téléphone en demande **encore moins** : un quart de la force du
 * bureau. Le même dégradé vu sur l'appareil était « beaucoup trop appuyé et
 * foncé » — jugé le 5 décembre 2026 sur la scène réelle, variante D sur cinq.
 *
 * Pourquoi l'écran de bureau ne suffit pas à régler le téléphone : le dégradé
 * est en pourcentages, donc sa géométrie suit l'écran, mais 412 px tiennent
 * dans sept centimètres de verre là où ils en font dix sur un Mac. Le même
 * liseré y est deux fois plus près de l'œil, sur un fond que rien n'entoure.
 *
 * Les deux conditions, et pas seulement la largeur : un téléphone couché fait
 * 844 px de large et prendrait sinon le réglage du bureau. C'est la paire que
 * `GareIci.vue` emploie déjà pour la même raison.
 */
@media (max-width: 720px), (max-height: 480px) {
  :root[data-mode='jour'] .fondu {
    background: radial-gradient(
      ellipse 78% 78% at 50% 50%,
      transparent 52%,
      color-mix(in srgb, var(--fondu-bord) 8.5%, transparent) 78%,
      color-mix(in srgb, var(--fondu-bord) 18%, transparent) 100%
    );
  }
}
</style>
