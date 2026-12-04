<script setup lang="ts">
/**
 * Le haut-parleur : le geste qui ouvre le son, et le même qui le coupe.
 *
 * Choisi sur rendus le 5 décembre 2026 — « part sur un vrai picto de son ».
 * L'oreille qu'il remplace était jolie et ne disait rien à personne.
 *
 * **Son état est le dessin.** Le cône seul quand c'est éteint, le cône et ses
 * deux ondes quand c'est ouvert. Rien n'est barré par-dessus : la chose se met
 * à sonner, c'est tout — et il n'y a donc pas de glyphe de repli à inventer.
 *
 * C'est aussi le moyen d'arrêt que demande WCAG 1.4.2 (niveau A) : au-delà de
 * trois secondes, la page elle-même doit permettre de couper le son. Le mute
 * d'onglet du navigateur ne compte pas, et sur téléphone il n'existe pas.
 */
import { useTextes } from '@/i18n'

defineProps<{ ouvert: boolean }>()
defineEmits<{ basculer: [] }>()

const t = useTextes()
</script>

<template>
  <button
    type="button"
    class="son"
    :aria-label="t.commandes.son"
    :aria-pressed="ouvert"
    @click="$emit('basculer')"
  >
    <!-- La grammaire de l'œil : boîte de 24, trait de 1,25, intérieur à peine
         éclairé plutôt que rempli d'une couleur fixe — sans quoi le dessin
         disparaît sur la nuit encre et tranche sur le papier du jour.
         Vingt pixels de dessin, et non vingt-quatre : regardé le 5 décembre,
         à 24 les pictos tiraient l'œil plus que sa signature. -->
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
      <path
        d="M12.5 5.5 L7.7 9.6 H4.5 V14.4 H7.7 L12.5 18.5 Z"
        fill="currentColor"
        fill-opacity="0.18"
      />
      <path d="M12.5 5.5 L7.7 9.6 H4.5 V14.4 H7.7 L12.5 18.5 Z" />
      <template v-if="ouvert">
        <path d="M14.7 9.55 A3.3 3.3 0 0 1 14.7 14.45" />
        <path d="M16.9 7.6 A6.2 6.2 0 0 1 16.9 16.4" />
      </template>
    </svg>
  </button>
</template>

<style scoped>
/* Aucune place ici : c'est `BarreCommandes` qui pose les trois marques. Le
   bouton ne connaît que sa propre boîte — 20 px de dessin dans 36 px de
   cible, ce qui tient le doigt comme les deux autres. */
.son {
  display: flex;
  padding: 8px;
  border: 0;
  background: none;
  color: var(--trait);
  opacity: var(--faible);
  cursor: pointer;
  transition: opacity 0.6s ease;
}

/* Allumé, il reste en avant : l'idiome du FR/EN actif, qui est déjà celui du
   site pour « cette commande est en service ». */
.son[aria-pressed='true'],
.son:hover,
.son:focus-visible {
  opacity: var(--fort);
}

.son:focus-visible {
  outline: 1px solid var(--trait);
  outline-offset: 4px;
}
</style>
