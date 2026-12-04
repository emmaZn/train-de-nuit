/**
 * JETABLE — trois places possibles pour les commandes, à regarder, pas à lire.
 *
 * Elle a proposé « une toolbar en bas ». Le bas de l'écran est la seule zone
 * que la scène vide exprès — le reflet s'y éteint et ses points y grisent —
 * et la signature y est déjà posée au milieu de la bande sombre, après deux
 * tours de réglage. On ne tranche donc pas par écrit : on rend les trois.
 *
 *   ?barre=b  — aujourd'hui + le son, sur la ligne de la voie (référence)
 *   ?barre=a  — une barre au bas de l'écran, centrée, la signature au-dessus
 *   ?barre=c  — une seule ligne dans la bande sombre : la signature à gauche,
 *               les commandes à droite, sur la même assise
 *
 * Et deux dessins à regarder, demandés le 5 décembre :
 *
 *   ?picto=astre      — le soleil la nuit, la lune le jour : ce que le clic
 *                     donne. Elle l'a choisi le 5 décembre, c'est le défaut.
 *   ?picto=contraste  — le disque mi-plein, écarté, gardé pour comparer
 *
 * Rien ici n'est du code de production : ce fichier ne sert qu'à faire des
 * images.
 */

/* Tous les pictos suivent la grammaire de l'œil : une boîte de 24, un trait de
   1,25 et un intérieur à peine éclairé plutôt que rempli — sans quoi le dessin
   disparaît sur la nuit encre ou tranche sur le papier du jour. */
const OUVRE = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"
  stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"
  aria-hidden="true" focusable="false">`

/** Le cône du haut-parleur, seul : le son est là, il ne sonne pas encore. */
const CONE = `<path d="M12.5 5.5 L7.7 9.6 H4.5 V14.4 H7.7 L12.5 18.5 Z"
  fill="currentColor" fill-opacity="0.18"/>
  <path d="M12.5 5.5 L7.7 9.6 H4.5 V14.4 H7.7 L12.5 18.5 Z"/>`

/** Les deux ondes : elles n'apparaissent que quand le son est ouvert. */
const ONDES = `<path d="M14.7 9.55 A3.3 3.3 0 0 1 14.7 14.45"/>
  <path d="M16.9 7.6 A6.2 6.2 0 0 1 16.9 16.4"/>`

const SON_ETEINT = `${OUVRE}${CONE}</svg>`
const SON_OUVERT = `${OUVRE}${CONE}${ONDES}</svg>`

/** Le disque mi-plein : neutre comme l'œil, il ne dit ni le jour ni la nuit. */
const CONTRASTE = `${OUVRE}<path d="M12 4.4 a7.6 7.6 0 0 1 0 15.2 z"
  fill="currentColor" fill-opacity="0.32" stroke="none"/>
  <circle cx="12" cy="12" r="7.6"/></svg>`

/** Le soleil : montré la nuit, parce que c'est ce que le clic donne. */
const SOLEIL = `${OUVRE}<circle cx="12" cy="12" r="3.6"
  fill="currentColor" fill-opacity="0.18"/>
  <circle cx="12" cy="12" r="3.6"/>
  <path d="M12 3.8 V6.2 M12 17.8 V20.2 M3.8 12 H6.2 M17.8 12 H20.2
    M6.2 6.2 L7.9 7.9 M16.1 16.1 L17.8 17.8
    M6.2 17.8 L7.9 16.1 M16.1 7.9 L17.8 6.2"/></svg>`

/** La lune : montrée le jour, pour la même raison. Un croissant, pas un bloc :
    disque de 7 mordu par un disque de 6,2, soit 13,8 de pointe à pointe. */
const CROISSANT = 'M10.24 5.23 A7 7 0 1 0 18.77 13.77 A6.2 6.2 0 0 1 10.24 5.23 Z'
const LUNE = `${OUVRE}<path d="${CROISSANT}" fill="currentColor" fill-opacity="0.18"/>
  <path d="${CROISSANT}"/></svg>`

const CSS = `
.spike-son-bouton{
  position:fixed;z-index:3;display:flex;padding:6px;border:0;background:none;
  color:var(--trait);opacity:var(--faible);cursor:pointer;transition:opacity .6s ease;
  top:calc(var(--haut-voie) - 18px);right:calc(var(--marge-ecran) + 86px);padding:8px;
}
.spike-son-bouton:hover,.spike-son-bouton:focus-visible{opacity:var(--fort)}
body[data-barre] .spike-son-bouton,body[data-barre] .oeil{padding:8px}

/* La frise dégageait 102 px à droite — 36 de l'œil, 14 d'écart, 36 du FR/EN,
   16 de garde — parce que les commandes y étaient. Elles n'y sont plus : elle
   reprend la même marge des deux côtés.

   Au-dessus de SEUIL_MOBILE seulement. En dessous, ces 102 px ne tiennent plus
   les commandes, ils tiennent le CONCEPT §11 : l'écart des gares y est plafonné
   par la place qui reste avant le masque, et sans eux une troisième gare entre
   dans la bande visible, à moitié mangée par le fondu. Mesuré : à 360 px, la
   troisième naît à 312 pour un masque qui s'ouvre à 332. Pour de vrai, ça se
   passe dans DEGAGEMENT_COMMANDES (src/scene/layout.ts), et ce nombre demande
   à être coupé en deux, pas mis à zéro. */
@media (min-width: 720px) {
  body[data-barre="a"] .frise,
  body[data-barre="c"] .frise{--marge-droite:var(--marge) !important}
}
.spike-son-bouton[aria-pressed="true"]{opacity:var(--fort)}

/* --- A : une barre au bas de l'écran --- */
body[data-barre="a"] .spike-barre{
  position:fixed;left:50%;bottom:var(--marge-ecran);transform:translateX(-50%);
  z-index:4;display:flex;align-items:center;gap:18px;
}
body[data-barre="a"] .spike-son-bouton,
body[data-barre="a"] .oeil,
body[data-barre="a"] .langues{position:static;top:auto;right:auto;transform:none}
body[data-barre="a"] .signature{
  top:auto;bottom:calc(var(--marge-ecran) + 50px);transform:translate(-50%,0)
}

/* --- C : une seule ligne dans la bande sombre --- */
body[data-barre="c"] .spike-barre{
  position:fixed;right:var(--marge-ecran);
  top:calc(var(--y-voie, 100%) + (100% - var(--y-voie, 100%)) / 2);
  transform:translateY(-50%);
  z-index:4;display:flex;align-items:center;gap:18px;
}
body[data-barre="c"] .spike-son-bouton,
body[data-barre="c"] .oeil,
body[data-barre="c"] .langues{position:static;top:auto;right:auto;transform:none}
body[data-barre="c"] .signature{left:var(--marge-ecran);transform:translate(0,-50%)}
body[data-barre="c"] .signature p{text-align:left}
`

export function monterLaBarre(variante: 'a' | 'b' | 'c'): void {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.append(style)
  document.body.dataset.barre = variante

  const bouton = document.createElement('button')
  bouton.type = 'button'
  bouton.className = 'spike-son-bouton'
  bouton.setAttribute('aria-label', 'Ouvrir le son')
  bouton.setAttribute('aria-pressed', 'false')
  bouton.innerHTML = SON_ETEINT
  // JETABLE : le bouton ne branche rien, il ne fait que montrer ses deux états.
  bouton.addEventListener('click', () => {
    const ouvert = bouton.getAttribute('aria-pressed') !== 'true'
    bouton.setAttribute('aria-pressed', String(ouvert))
    bouton.innerHTML = ouvert ? SON_OUVERT : SON_ETEINT
  })

  // L'œil : on remplace son dessin, pas son bouton — c'est le vrai qui doit
  // bouger. Le mode ne change qu'au rechargement, donc Vue ne redessine pas
  // par-dessus.
  const picto = new URLSearchParams(location.search).get('picto')
  const habiller = (oeil: Element) => {
    if (picto === 'contraste') {
      oeil.innerHTML = CONTRASTE
      return
    }
    const nuit = document.documentElement.dataset.mode !== 'jour'
    oeil.innerHTML = nuit ? SOLEIL : LUNE
  }

  if (variante === 'b') {
    document.body.append(bouton)
    const seul = () => {
      const oeil = document.querySelector('.oeil')
      if (!oeil) return window.setTimeout(seul, 120)
      habiller(oeil)
    }
    seul()
    return
  }

  // A et C rassemblent les commandes : on déplace les vraies, on n'en dessine
  // pas de fausses — ce qu'on regarde doit être ce qui existe.
  const barre = document.createElement('div')
  barre.className = 'spike-barre'
  document.body.append(barre)
  const prendre = () => {
    const oeil = document.querySelector('.oeil')
    const langues = document.querySelector('.langues')
    if (!oeil || !langues) return window.setTimeout(prendre, 120)
    habiller(oeil)
    barre.append(bouton, oeil, langues)
  }
  prendre()
}
