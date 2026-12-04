/**
 * Ce que le bouton du son se rappelle d'une visite à l'autre.
 *
 * Il faut que ça existe à cause du jour/nuit : basculer le mode recharge la
 * page — le mode doit être connu avant le premier pixel — et un rechargement
 * détruit le contexte audio au milieu de la visite. Sans mémoire, changer la
 * lumière ferait redemander le son, ce qui est une punition pour un geste qui
 * n'a rien à voir.
 *
 * Sa réponse du 5 décembre 2026 : **« il reste allumé. »** Le son ne redémarre
 * pas tout seul pour autant — le navigateur l'interdit sans geste, et la spec
 * le refuse (§3). La mémoire sert à retrouver le bouton allumé, et le son
 * reprend au premier geste du visiteur (`useSon`).
 *
 * Même forme que `loadMode` / `saveMode` dans `src/scene/palette.ts` : repli
 * silencieux. Mémoriser est un confort, pas une fonction.
 */

const CLE = 'train-de-nuit:son'
const OUI = 'oui'

export function lireSonDemande(): boolean {
  try {
    return localStorage.getItem(CLE) === OUI
  } catch {
    // Navigation privée, stockage plein, cookies tiers coupés : on part éteint.
    return false
  }
}

export function ecrireSonDemande(ouvert: boolean): void {
  try {
    if (ouvert) localStorage.setItem(CLE, OUI)
    else localStorage.removeItem(CLE)
  } catch {
    // Repli silencieux, comme le mode et la langue.
  }
}
