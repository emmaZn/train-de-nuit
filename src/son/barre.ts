/**
 * JETABLE — trois places possibles pour les commandes, à regarder, pas à lire.
 *
 * Elle a proposé « une toolbar en bas ». Le bas de l'écran est la seule zone
 * que la scène vide exprès — le reflet s'y éteint et ses points y grisent —
 * et la signature y est déjà posée au milieu de la bande sombre, après deux
 * tours de réglage. On ne tranche donc pas par écrit : on rend les trois.
 *
 *   ?barre=b  — aujourd'hui + l'oreille, sur la ligne de la voie (référence)
 *   ?barre=a  — une barre au bas de l'écran, centrée, la signature au-dessus
 *   ?barre=c  — une seule ligne dans la bande sombre : la signature à gauche,
 *               les commandes à droite, sur la même assise
 *
 * Rien ici n'est du code de production : ce fichier ne sert qu'à faire des
 * images.
 */

/** L'oreille : un trait, comme l'œil. Jamais dessinée ailleurs pour l'instant. */
const OREILLE = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
  <path d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 3-2.2 4.2-3.3 5.6-.8 1-.5 3.4-2.7 3.4-1.6 0-2.3-1.2-2.3-2.4"/>
  <path d="M9.8 10.6a2.2 2.2 0 0 1 4.4 0c0 1.8-1.9 2.3-2.3 3.9"/>
</svg>`

const CSS = `
.spike-oreille{
  position:fixed;z-index:3;display:flex;padding:6px;border:0;background:none;
  color:var(--trait);opacity:var(--faible);cursor:pointer;transition:opacity .6s ease;
  top:calc(var(--haut-voie) - 18px);right:calc(var(--marge-ecran) + 86px);
}
.spike-oreille:hover,.spike-oreille:focus-visible{opacity:var(--fort)}

/* --- A : une barre au bas de l'écran --- */
body[data-barre="a"] .spike-barre{
  position:fixed;left:50%;bottom:calc(var(--marge-ecran) + 2px);transform:translateX(-50%);
  z-index:4;display:flex;align-items:center;gap:18px;
}
body[data-barre="a"] .spike-oreille,
body[data-barre="a"] .oeil,
body[data-barre="a"] .langues{position:static;top:auto;right:auto;transform:none}
body[data-barre="a"] .signature{
  top:auto;bottom:calc(var(--marge-ecran) + 44px);transform:translate(-50%,0)
}

/* --- C : une seule ligne dans la bande sombre --- */
body[data-barre="c"] .spike-barre{
  position:fixed;right:var(--marge-ecran);
  top:calc(var(--y-voie, 100%) + (100% - var(--y-voie, 100%)) / 2);
  transform:translateY(-50%);
  z-index:4;display:flex;align-items:center;gap:18px;
}
body[data-barre="c"] .spike-oreille,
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

  const oreille = document.createElement('button')
  oreille.type = 'button'
  oreille.className = 'spike-oreille'
  oreille.setAttribute('aria-label', 'Ouvrir le son')
  oreille.innerHTML = OREILLE

  if (variante === 'b') {
    document.body.append(oreille)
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
    barre.append(oreille, oeil, langues)
  }
  prendre()
}
