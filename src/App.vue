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
const { scene, mode, frame, rideau, basculerMode } = useScene(canvas)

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
  <canvas ref="canvas" class="scene"></canvas>
  <!-- Le fondu des bords : un vieux film. Il va vers `--fond`, donc il
       s'inverse de lui-même au jour. Sous la frise (2), donc il ne touche
       que la scène. -->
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
    color-mix(in srgb, var(--fond) 55%, transparent) 72%,
    var(--fond) 100%
  );
}
</style>
