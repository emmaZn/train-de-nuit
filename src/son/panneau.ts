import type { Moteur } from './index'
import type { Reglages } from './reglages'

/**
 * Le panneau des vingt curseurs — **développement seulement**.
 *
 * C'est avec lui qu'elle a trouvé les nombres de `reglages.ts`, entre le
 * 25 novembre et le 4 décembre 2026, en écoutant la scène qui tourne : pas en
 * lisant des valeurs, en bougeant un curseur jusqu'à ce que ce soit juste. Il
 * reste pour la même raison — ces nombres se rouvrent, et une oreille ne se
 * remplace pas par un commentaire.
 *
 * Il ne paraît **jamais** chez un visiteur, et pas seulement parce qu'on le
 * cache : `useSon` ne le charge que derrière `import.meta.env.DEV`, si bien
 * que Rollup l'élague et que le lot de production n'en contient pas un octet.
 * La spec §4 est nette là-dessus : pas de réglages dans le site. Ce qui se
 * règle ici, le visiteur l'a déjà reçu réglé.
 *
 * Il n'a aucune copie des valeurs : il lit `REGLAGES` au montage et parle au
 * moteur, qui tient l'état. Deux objets qui garderaient le même nombre
 * finiraient par ne plus dire la même chose.
 */

/** Les bornes de chaque curseur, telles que le spike les avait posées. */
const BORNES: Record<keyof Reglages, { nom: string; min: number; max: number; pas: number }> = {
  maitre: { nom: 'volume', min: 0, max: 1, pas: 0.01 },
  bande: { nom: 'bande (Hz)', min: 1500, max: 16000, pas: 100 },
  espace: { nom: 'espace', min: 0, max: 0.6, pas: 0.01 },
  plancher: { nom: 'plancher', min: 0, max: 0.02, pas: 0.001 },
  grave: { nom: 'roulement', min: 0, max: 1.2, pas: 0.01 },
  sifflement: { nom: 'sifflement', min: 0, max: 1, pas: 0.01 },
  vent: { nom: 'vent', min: 0, max: 0.6, pas: 0.01 },
  joints: { nom: 'joints', min: 0, max: 1.2, pas: 0.01 },
  pas: { nom: 'pas des joints', min: 0.08, max: 1.6, pas: 0.01 },
  ecart: { nom: 'écart du bogie', min: 0.03, max: 0.4, pas: 0.005 },
  declic: { nom: 'déclic du réverbère', min: 0, max: 2, pas: 0.02 },
  voix: { nom: 'voix (oiseau…)', min: 0, max: 1.2, pas: 0.01 },
  ailes: { nom: 'ailes', min: 0, max: 1.6, pas: 0.02 },
  musVol: { nom: 'musique', min: 0, max: 0.8, pas: 0.01 },
  lointain: { nom: 'musique au loin (Hz)', min: 300, max: 12000, pas: 100 },
  cable: { nom: 'câble (Hz)', min: 70, max: 400, pas: 1 },
  crissement: { nom: 'crissement ⌀', min: 0, max: 1, pas: 0.01 },
  bourdon: { nom: 'bourdon de la lanterne ⌀', min: 0, max: 0.4, pas: 0.005 },
  cableVol: { nom: 'câble (volume) ⌀', min: 0, max: 1.6, pas: 0.02 },
  chute: { nom: 'atterrissage ⌀', min: 0, max: 1.6, pas: 0.02 },
}

const CSS = `
.panneau-son{position:fixed;left:12px;bottom:12px;z-index:9999;width:268px;
  font:11px/1.5 ui-monospace,"JetBrains Mono",monospace;color:#ececf0;
  background:rgba(10,10,12,.92);border:1px solid rgba(236,236,240,.25);
  padding:10px 12px 12px;backdrop-filter:blur(6px);user-select:none;
  max-height:calc(100vh - 24px);overflow:auto}
.panneau-son h4{margin:0 0 8px;font:inherit;letter-spacing:.14em;text-transform:uppercase;
  opacity:.6;cursor:pointer;display:flex;justify-content:space-between}
.panneau-son[data-plie="oui"] .panneau-corps{display:none}
.panneau-son button{font:inherit;color:inherit;background:transparent;
  border:1px solid rgba(236,236,240,.35);padding:4px 8px;cursor:pointer;margin:8px 0 0}
.panneau-son button:hover{background:rgba(236,236,240,.12)}
.panneau-son label{display:block;margin:6px 0 0;opacity:.75}
.panneau-son label span{float:right;opacity:.6}
.panneau-son input[type=range]{width:100%;height:14px;accent-color:#ececf0;margin:1px 0 0}
.panneau-son .niveau{height:3px;background:rgba(236,236,240,.15);margin:8px 0 2px}
.panneau-son .niveau i{display:block;height:100%;background:#ececf0;width:0}
.panneau-son .note{opacity:.45;margin:8px 0 0;line-height:1.45}
`

/**
 * Monte le panneau et rend de quoi le démonter.
 *
 * Le démontage est la seule sortie : il arrête la mesure du niveau, retire la
 * boîte et sa feuille de style. Un panneau laissé à l'écran après que le son
 * a été coupé montrerait des curseurs qui ne règlent plus rien.
 */
export function monterLePanneau(moteur: Moteur, reglages: Reglages): () => void {
  const style = document.createElement('style')
  style.dataset.panneauSon = ''
  style.textContent = CSS
  document.head.append(style)

  const boite = document.createElement('div')
  boite.className = 'panneau-son'
  boite.dataset.plie = 'non'
  boite.innerHTML = `
    <h4>son · réglages <em style="font-style:normal;opacity:.5">▾</em></h4>
    <div class="panneau-corps">
      <div class="niveau"><i></i></div>
      <div class="curseurs"></div>
      <button type="button" class="copier">copier les réglages</button>
      <p class="note">
        Les quatre « ⌀ » sont à zéro par choix, pas par oubli : voir
        <code>reglages.ts</code>. Sur iPhone, l'interrupteur silencieux coupe
        tout — c'est le premier endroit à regarder s'il n'y a rien.
      </p>
    </div>`
  document.body.append(boite)

  const titre = boite.querySelector('h4') as HTMLElement
  titre.onclick = () => {
    boite.dataset.plie = boite.dataset.plie === 'oui' ? 'non' : 'oui'
  }

  const hote = boite.querySelector('.curseurs') as HTMLElement
  for (const cle of Object.keys(reglages) as (keyof Reglages)[]) {
    const b = BORNES[cle]
    const label = document.createElement('label')
    const valeur = document.createElement('span')
    const input = document.createElement('input')
    input.type = 'range'
    input.min = String(b.min)
    input.max = String(b.max)
    input.step = String(b.pas)
    input.value = String(reglages[cle])
    input.dataset.cle = cle
    valeur.textContent = String(reglages[cle])
    input.oninput = () => {
      const v = Number(input.value)
      valeur.textContent = String(v)
      moteur.regler(cle, v)
    }
    label.append(b.nom, valeur, input)
    hote.append(label)
  }

  // Ce qu'elle me renvoie : ses valeurs, pas ses mots. Lues sur les curseurs,
  // sans copie intermédiaire qui pourrait mentir.
  const copier = boite.querySelector('.copier') as HTMLButtonElement
  copier.onclick = async () => {
    const sortie: Record<string, number> = {}
    for (const i of hote.querySelectorAll<HTMLInputElement>('input[data-cle]')) {
      sortie[i.dataset.cle as string] = Number(i.value)
    }
    await navigator.clipboard.writeText(JSON.stringify(sortie, null, 2))
    copier.textContent = 'copié ✓'
    window.setTimeout(() => {
      copier.textContent = 'copier les réglages'
    }, 1500)
  }

  // Le niveau en sortie : le seul moyen de voir qu'un curseur poussé trop loin
  // tape dans le limiteur au lieu de monter.
  const jauge = boite.querySelector('.niveau i') as HTMLElement
  let image = 0
  const mesurer = () => {
    jauge.style.width = `${Math.min(100, moteur.niveau() * 140)}%`
    image = requestAnimationFrame(mesurer)
  }
  image = requestAnimationFrame(mesurer)

  return () => {
    cancelAnimationFrame(image)
    boite.remove()
    style.remove()
  }
}
