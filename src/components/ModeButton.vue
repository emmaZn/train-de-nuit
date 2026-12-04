<script setup lang="ts">
/**
 * L'astre : le jour et la nuit.
 *
 * C'était un œil jusqu'au 5 décembre 2026 — « part sur un picto dark/light
 * plutôt qu'un œil ». L'œil ne prenait pas parti : il ne disait ni où l'on
 * était ni où l'on allait, et son étiquette le disait pour lui. L'astre, lui,
 * montre **ce que le clic donne** : le soleil quand on est dans la nuit, la
 * lune quand on est dans le jour. C'est un virage vers la lisibilité pour qui
 * arrive, assumé. Le demi-disque de contraste, plus neutre, a été rendu sur la
 * scène puis écarté.
 *
 * L'étiquette, elle, n'a pas bougé : « basculer entre le jour et la nuit » est
 * sans direction, et elle convient aux deux dessins.
 */
import { DEFAUT, autreMode } from '@/scene/palette'
import type { Mode } from '@/scene/palette'
import { useTextes } from '@/i18n'

withDefaults(defineProps<{ mode?: Mode }>(), { mode: DEFAUT })
defineEmits<{ change: [mode: Mode] }>()

const t = useTextes()
</script>

<template>
  <button
    type="button"
    class="mode"
    :aria-label="t.commandes.mode"
    @click="$emit('change', autreMode(mode))"
  >
    <!-- La grammaire posée par l'œil, et gardée : boîte de 24, trait de 1,25,
         intérieur à `fill-opacity` faible plutôt que rempli d'une couleur
         fixe — sans quoi le dessin disparaît sur la nuit encre et tranche sur
         le papier du jour. Vingt pixels de dessin : à 24, regardé le
         5 décembre, les pictos tiraient l'œil plus que sa signature. -->
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.25"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <template v-if="mode === 'nuit'">
        <!-- Le soleil : on est dans la nuit, le clic donne le jour. -->
        <circle cx="12" cy="12" r="3.6" fill="currentColor" fill-opacity="0.18" />
        <circle cx="12" cy="12" r="3.6" />
        <path
          d="M12 3.8 V6.2 M12 17.8 V20.2 M3.8 12 H6.2 M17.8 12 H20.2
             M6.2 6.2 L7.9 7.9 M16.1 16.1 L17.8 17.8
             M6.2 17.8 L7.9 16.1 M16.1 7.9 L17.8 6.2"
        />
      </template>
      <template v-else>
        <!-- La lune : un croissant, pas un bloc. Un disque de 7 mordu par un
             disque de 6,2, soit 13,8 de pointe à pointe — le poids du soleil
             (16,4) et du haut-parleur (14,2). Le disque de 9 d'avant en
             faisait 18 d'encre pleine, et c'est lui qui faisait tache. -->
        <path
          d="M10.24 5.23 A7 7 0 1 0 18.77 13.77 A6.2 6.2 0 0 1 10.24 5.23 Z"
          fill="currentColor"
          fill-opacity="0.18"
        />
        <path d="M10.24 5.23 A7 7 0 1 0 18.77 13.77 A6.2 6.2 0 0 1 10.24 5.23 Z" />
      </template>
    </svg>
  </button>
</template>

<style scoped>
/* Aucune place ici : c'est `BarreCommandes` qui pose les trois marques. Avant
   le 5 décembre, ce bouton se posait lui-même dans le coin haut droit, sur la
   ligne de la voie — le coin est vide maintenant, et le haut de l'écran est
   redevenu la frise et rien d'autre. */
.mode {
  display: flex;
  padding: 8px;
  border: 0;
  background: none;
  color: var(--trait);
  opacity: var(--faible);
  cursor: pointer;
  transition: opacity 0.6s ease;
}

.mode:hover,
.mode:focus-visible {
  opacity: var(--fort);
}

.mode:focus-visible {
  outline: 1px solid var(--trait);
  outline-offset: 4px;
}
</style>
