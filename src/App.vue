<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import CommandeReverbere from '@/components/CommandeReverbere.vue'
import ModeButton from '@/components/ModeButton.vue'
import LangueButton from '@/components/LangueButton.vue'
import Signature from '@/components/Signature.vue'
import EtoilesListe from '@/components/EtoilesListe.vue'
import NavFrise from '@/components/NavFrise.vue'
import PanneauDeparts from '@/components/PanneauDeparts.vue'
import RepliquesOiseaux from '@/components/RepliquesOiseaux.vue'
import StarTooltip from '@/components/StarTooltip.vue'
import { FRAME_KEY, RIDEAU_KEY, SCENE_KEY, useScene } from '@/composables/useScene'

const canvas = ref<HTMLCanvasElement | null>(null)
const { scene, mode, frame, rideau, basculerMode } = useScene(canvas)

// La scène descend aux gares, qui lui demandent une dissolution.
provide(SCENE_KEY, scene)
provide(FRAME_KEY, frame)
provide(RIDEAU_KEY, rideau)

// JETABLE (spike du son) : rien n'est chargé sans `?son` dans l'adresse.
// `?son` disparaît de l'adresse dès le premier changement de gare, et l'œil
// recharge la page : sans mémoire, le panneau s'évaporerait en chemin.
let veutSon = new URLSearchParams(location.search).has('son')
try {
  if (veutSon) sessionStorage.setItem('spike-son', 'oui')
  else veutSon = sessionStorage.getItem('spike-son') === 'oui'
} catch {
  /* repli silencieux, comme le reste du site */
}
if (veutSon) {
  let monte = false
  watch(
    scene,
    (courante) => {
      if (!courante || monte) return
      monte = true
      void import('@/son/spike').then((m) => m.monterSpikeSon(courante))
    },
    { immediate: true },
  )
}

// Le CV s'écrit par-dessus la gare : tout ce qui est dessous, derrière le
// voile, ne doit ni prendre le focus ni se laisser activer à l'aveugle.
const route = useRoute()
const cvOuvert = computed(() => route.name === 'cv')
</script>

<template>
  <canvas ref="canvas" class="scene"></canvas>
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
    <ModeButton :mode="mode" @change="basculerMode" />
    <LangueButton />
    <Signature />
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
</style>
