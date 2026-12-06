/**
 * Ce que le bouton du son se rappelle d'une visite à l'autre.
 *
 * C'est le jour/nuit qui l'a fait naître : il rechargeait la page, et un
 * rechargement détruit le contexte audio au milieu de la visite. Sa réponse du
 * 5 décembre 2026 : **« il reste allumé. »**
 *
 * Depuis le 6 décembre, la bascule ne recharge plus — elle rebâtit la scène —
 * et le son ne s'y arrête donc plus du tout. Ce fichier ne sert plus ce
 * cas-là : il sert **d'une visite à l'autre**, et c'est bien ce qu'elle a
 * voulu — ne pas redemander le son à qui l'a déjà demandé. Le son ne redémarre
 * pas tout seul pour autant : le navigateur l'interdit sans geste, et la spec
 * le refuse (§3). La mémoire retrouve le bouton allumé, et le son reprend au
 * premier geste du visiteur (`useSon`).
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
