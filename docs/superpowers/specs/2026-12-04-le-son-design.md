# Le son — conception

4 décembre 2026. Branche `spike-son`, à reprendre en branche de travail.

Ce document clôt trois semaines d'essais à l'oreille (25 novembre → 4 décembre)
et dit ce qu'on construit. Tout ce qu'il contient a été entendu sur la scène qui
tourne, jamais jugé sur le papier : le spike `src/son/spike.ts` servait à ça, et
il disparaît de la production à la fin de ce chantier.

---

## 1. L'intention

Le site n'a aucun son, et un train de nuit est d'abord un bruit. C'est le seul
sens que le projet n'utilise pas.

La demande d'origine, le 25 novembre : « je veux juste faire un site un peu
wahou […] maybe rendre ça plus vivant ». Quatre pistes ont été posées — le son,
un tunnel, un train qu'on croise, un départ qui ne t'attend pas. Elle a choisi
le son.

**La règle qui gouverne tout le reste, et qui est l'exacte transposition du
grain :** le site n'est pas fait d'une matière calculée — la loco, le bâtiment
et le réverbère sont ses dessins, grainés hors ligne ; le banc, la valise et les
oiseaux sont des SVG à la main ; seuls le massif, la poussière, la neige et la
terre se calculent. Ce qui tient tout ensemble, ce n'est pas la synthèse, c'est
**une seule recette passée sur toutes les sources**.

Donc, pour le son : **une seule chaîne** — même bande, même espace, même
plancher de bruit, même limiteur — et la provenance de chaque son se tranche
son par son, à l'oreille.

## 2. Buts

1. **Le monde s'entend.** Le roulement et le vent sont du bruit filtré qui suit
   la vitesse ; les joints de rail tombent **à la distance**, comme les roues
   avancent et comme le massif tourne (CONCEPT §6).
2. **Une musique qui appartient au voyage.** Elle enfle en roulant, se retire à
   quai. Une bande-son ne saurait pas que le train freine.
3. **Un geste pour l'ouvrir, le même pour l'arrêter.**
4. **Rien sur la première image.** Le relevé de l'étape 5 a ramené l'attente de
   3838 ms à 1298 ms et l'écran d'attente à 120 ko : le son ne doit pas en
   reprendre un octet.

## 3. Non-buts

- **Aucun réglage pour le visiteur.** Pas de curseurs, pas de volume, pas de
  choix de morceau. Il n'y a de réglage nulle part dans ce site : le jour/nuit
  est un geste, le réverbère est un jouet, le panneau des départs est un décor. Les
  dix-huit curseurs du spike sont **mon** outil et restent en développement.
- **Pas de son sans geste.** La piste « le son arrive au premier départ, et
  la commande ne paraît qu'après pour le faire taire » a été proposée le
  27 novembre et refusée : « non ».
- **Pas de son propre au mode jour.** Le jour est le négatif de la nuit à
  l'image ; personne n'a demandé qu'il le soit à l'oreille. On n'ouvre pas la
  question ici.
- **Pas de son nouveau** hors de la liste du §6. Pas de cloche de gare, pas de
  sifflet, pas d'annonce.

## 4. Anti-buts

- **Un son qu'on ne peut pas arrêter.** WCAG 1.4.2 (niveau A) : au-delà de trois
  secondes, la page elle-même doit permettre de le couper. Le mute d'onglet du
  navigateur ne compte pas, et sur téléphone il n'existe pas. Tout le reste du
  site tient ce niveau.
- **Une bande-son.** Ce qui ferait passer un lieu où l'on est à un film qu'on
  nous montre. C'est le risque propre à la musique, et la parade est qu'elle
  respire avec le train.
- **Un son qui déborde.** Deux divergences ont déjà été mesurées pendant le
  spike (§7). Le limiteur reste.
- **« Réparer » les quatre sons qu'elle a éteints** (§6). Ce sont des choix.

## 5. Contraintes

| | |
|---|---|
| Autorisation du navigateur | Le son ne démarre qu'après un geste de l'utilisateur. Le geste du §8 **est** ce geste. |
| Accessibilité | WCAG 1.4.2, niveau A : un moyen d'arrêter, dans la page. |
| L'horloge | Les joints n'ont pas d'horloge à eux : ils intègrent la vitesse émise par la scène. Ils s'arrêtent donc avec le sol. |
| Mouvement réduit | Le train ne roule pas, donc ni roulement ni joints : le moteur se tait de lui-même. Restent le vent, le plancher et la musique. Rien de spécial à écrire. |
| iOS | L'interrupteur silencieux coupe Web Audio (contrairement à un élément `<audio>`). À dire dans le code, pas au visiteur. |
| Onglet en arrière-plan | Les minuteries sont bridées jusqu'à une par minute : la boucle de la musique ne peut pas tenir sur un `setTimeout` de 115 s (§7). |
| Poids | `piano.mp3` fait 3,7 Mo à 256 kbps. Chargé **seulement** à l'ouverture du son. À réencoder (§9). |

## 6. Ce qui est décidé — les sons

**Ses réglages du 4 décembre**, relevés à l'oreille sur la scène, deviennent des
constantes. Ils font foi.

| | valeur | |
|---|---|---|
| `maitre` | 0,44 | le volume de sortie |
| `bande` | 6300 Hz | le haut de la bande commune |
| `espace` | 0,45 | la part d'espace (le « mouillé ») |
| `plancher` | 0,005 | le bruit de fond, toujours là |
| `grave` | 0,53 | le roulement |
| `sifflement` | 0,11 | le frottement des rails, qui ne vient qu'avec la vitesse |
| `vent` | 0,25 | le vent sur la crête, là même quand le train dort |
| `joints` | 0,46 | le volume d'un joint |
| `pas` | 0,25 | la distance entre deux joints (secondes à pleine vitesse) |
| `ecart` | 0,275 | l'écart des deux essieux d'un bogie |
| `declic` | 2 | l'interrupteur du réverbère, poussé au maximum |
| `voix` | 0,5 | le maître des voix |
| `ailes` | 0,5 | les ailes de l'oiseau |
| `musVol` | 0,39 | la musique |
| `lointain` | 1400 Hz | le passe-bas qui met la musique derrière le monde |

**Quatre sons sont à zéro, et c'est un choix, pas un trou :**

- `crissement` — le long crissement du freinage. Le freinage ne s'entend plus
  que par le roulement qui descend.
- `bourdon` — la lanterne allumée ne s'entend pas.
- `cableVol` — l'oiseau ne fait plus vibrer le fil.
- `chute` — il ne s'écrase plus. De l'oiseau il ne reste **que les ailes**.

Ces quatre-là restent dans le code, à zéro, avec leur raison écrite à côté. On
ne les supprime pas : ils ont été entendus et refusés, et quelqu'un qui les
retrouverait à zéro sans explication les « réparerait ».

**Remarque sur `pas` et `ecart` :** 0,25 et 0,275 font que le second coup d'une
paire tombe après le début de la paire suivante. À pleine vitesse ce n'est donc
plus « ta-tac », c'est un cliquetis continu. Elle l'a réglé ainsi en l'entendant.

**La chaîne commune**, dans l'ordre : entrée → passe-haut 55 Hz → passe-bas
(`bande`) → sec / mouillé (convolution, `espace`) → maître (`maitre`) →
limiteur → sortie. Le limiteur (seuil −6 dB, genou 0, rapport 20, attaque 2 ms,
retour 200 ms) ne travaille jamais à ces valeurs : les pointes mesurées sont à
0,065 pour un seuil à 0,5. Il est là parce que le réglage se fait à l'aveugle du
côté du code, et qu'une boucle qui s'emballe ne doit pas arriver aux oreilles.

**L'espace** est une réponse impulsionnelle fabriquée (0,55 s, 12 ms d'amorce),
pas un enregistrement : une vallée et un quai couvert, pas une cathédrale.

## 7. Ce qui est décidé — la musique

**Le morceau est le sien** : `piano.mp3`, apporté le 4 décembre, 2 min, servi
depuis `public/assets/son/piano.mp3`. Les quatre musiques calculées du spike
(`grain`, `bourdon`, `gouttes`, et `rien`) **ne passent pas en production** :
elles ont servi à trouver ce qu'elle voulait, elle a répondu « pas ouf » et
apporté un vrai morceau.

Trois choses ont dû être réglées, et toutes trois sont des pièges qui se
reproduiront si on les oublie :

1. **Le niveau d'un fichier ne se règle pas à la main.** Un morceau masterisé
   fait ~0,07 de RMS là où une bande étroite de bruit en fait ~0,5. Au même
   réglage, le piano sortait **quatre fois sous le bruit du monde**. Son gain se
   déduit donc de sa mesure — `0,49 / RMS`, borné à [0,5 ; 20] — ce qui a donné
   7,26 pour ce fichier. Mesuré après : 0,0146 à quai contre 0,0075 pour le
   monde seul.
2. **Pas de `loop = true`.** Un MP3 décodé porte le silence que l'encodeur
   ajoute au début et à la fin : en boucle sèche, un trou puis une reprise
   franche toutes les deux minutes. Deux passages se croisent donc sur 2,5 s,
   **à puissance constante** (courbes en sinus et cosinus, dont la somme des
   carrés fait 1) : deux passages d'un même morceau ne sont pas en phase, et
   deux rampes droites creusaient le raccord de 2,6 dB. Mesuré : le creux passe
   de 0,74 à 0,85 du niveau moyen, et le reste tient dans le tremblement propre
   du signal (0,87 à 1,12 de sa moyenne).
3. **La boucle ne tient pas sur une minuterie de 115 s.** Un onglet qui passe
   derrière voit ses minuteries bridées à une par minute : le passage suivant
   serait arrivé *après* le silence, précisément quand personne ne regarde. On
   regarde donc chaque seconde, on programme cinq secondes à l'avance **sur
   l'horloge du son** — la seule qui ne dérive pas — et si on arrive en retard
   on repart de maintenant au lieu de programmer dans le passé, ce que l'API
   jouerait d'un coup au milieu du fondu.

**Elle respire avec le train** : son volume suit `0,35 + 0,65 × vitesse`. À quai
0,0146, en roulant 0,0442. C'est ce qui la rattache au voyage.

## 8. Ce qui est décidé — le geste du visiteur

Trois places ont été rendues sur la scène qui tourne et regardées côte à côte
(artefact du 4 décembre). **Elle a choisi A** : une barre au bas de l'écran.

- Les trois commandes — le son, le jour/nuit, le FR/EN — **quittent le coin
  haut droit** et se rassemblent au bas de l'écran, centrées.
- Le jour/nuit et le FR/EN perdent le repère qu'ils avaient (centrés sur la
  ligne de la voie, `--haut-voie`) et prennent celui du bas de l'écran.
  **Le haut redevient la frise et rien d'autre.**
- **La signature remonte** juste au-dessus de la barre. Sur un écran court
  (`@media (max-height: 480px)`, c'est-à-dire un téléphone couché) elle est déjà
  posée à 16 px du bas, exactement là où la barre va : **là, et seulement là,
  elle est retirée**. C'est sa réponse du 4 décembre, « retirer la signature si
  nécessaire ».
- **L'ordre au clavier ne change pas** : la barre reste le dernier bloc du DOM,
  donc on tabule toujours frise → gare → liste des étoiles → commandes, comme
  vérifié le 23 novembre.
- **La frise reprend la pleine largeur.** Elle dégageait 102 px à droite —
  `DEGAGEMENT_COMMANDES`, dans `src/scene/layout.ts` : 36 de l'œil, 14 d'écart,
  36 du FR/EN, 16 de garde. Les commandes n'y sont plus, donc la voie s'arrête
  à la même marge des deux côtés. **Au-dessus de `SEUIL_MOBILE` seulement**, et
  ce n'est pas un détail : voir juste en dessous.

### Les deux dessins

Rendus sur la scène qui tourne, en jour et en nuit, et regardés le 5 décembre.

**Le son : un haut-parleur**, pas une oreille. Son état est le dessin lui-même —
le cône seul quand il est éteint, le cône **et ses deux ondes** quand il est
ouvert. Rien n'est barré par-dessus : la chose se met à sonner, c'est tout. Il
n'y a donc pas de glyphe de repli à inventer.

**Le jour/nuit : un astre**, pas un œil. Il montre **ce que le clic donne** : le
soleil quand on est dans la nuit, la lune quand on est dans le jour. C'est un
changement par rapport à l'œil, qui ne prenait pas parti — son étiquette est
restée « basculer entre le jour et la nuit », et elle convient toujours.
Conséquence pour le constructeur : `EyeButton.vue`, la classe `.oeil`, la clé
`t.commandes.oeil` et les passages du CONCEPT qui parlent de « l'œil » **sont à
renommer en même temps** ; laisser le nom mentir serait pire que le garder.

Les deux suivent la grammaire que l'œil avait posée : boîte de 24, trait de
1,25, intérieur à `fill-opacity` faible plutôt que rempli d'une couleur fixe —
sans quoi le dessin disparaît sur la nuit encre et tranche sur le papier du
jour. Le demi-disque de contraste a été regardé puis écarté.

### Le bouton du son

C'est un `<button>` de la même famille que les autres (24 px, `--trait`,
`--faible` au repos, `--fort` au survol, au focus et quand le son est ouvert).
Il ouvre le son au premier clic et le coupe au second — c'est le moyen d'arrêt
que demande le §4. Il est **éteint par défaut**.

**Au rechargement, il reste allumé.** C'est sa réponse du 5 décembre. Le
jour/nuit recharge la page (`basculerMode` finit par `location.reload()`, parce
que le mode doit être connu avant le premier pixel), ce qui détruit le contexte
audio au milieu de la visite. Plutôt que de lui faire redemander le son parce
qu'elle a changé la lumière :

- l'état est mémorisé (`localStorage`, repli silencieux s'il est indisponible,
  comme le mode et la langue) ;
- après le rechargement, le bouton revient **allumé**, avec ses ondes, et le son
  **reprend au premier geste du visiteur** — un clic n'importe où sur la page,
  le plus souvent une gare dans la frise. Le navigateur interdit de jouer sans
  geste ; c'est la seule façon de ne pas faire recliquer.
- Il y a donc **une à deux secondes où le bouton est allumé sans rien dire**.
  C'est le prix, et il est accepté.

Ce n'est pas le son qui s'impose du §3 : il n'arrive jamais qu'après une demande
explicite, dans cette visite ou la précédente, et il ne se rouvre jamais sans
qu'un geste le permette.

### Ce que la pleine largeur coûte sur téléphone

`DEGAGEMENT_COMMANDES` ne tient pas que les commandes. Sous `SEUIL_MOBILE`,
l'écart des gares est plafonné par *la place qui reste avant le masque*
(`ecartFrise`), et le masque s'ouvre à `margeVoieDroite`. Les deux bougent
ensemble : enlever les 102 px rapproche les gares **et** recule le bord. Mesuré
sur les largeurs du test existant :

| largeur | 3ᵉ gare naît à | masque s'ouvre à | |
|---|---|---|---|
| 320 | 236 | 292 | **visible, à moitié mangée** |
| 360 | 312 | 332 | **visible, à moitié mangée** |
| 390 | 369 | 362 | effacée |
| 430 | 445 | 402 | effacée |

Or le CONCEPT §11 dit « frise réduite (gare actuelle + prochaine) ». Mettre le
nombre à zéro casserait donc cette règle sur les petits téléphones, et avec elle
le test « le téléphone ne montre que la gare à quai et la suivante ».

**Ce qui est décidé : le nombre se coupe en deux, il ne se met pas à zéro.**
Au-dessus de `SEUIL_MOBILE`, la marge de droite redevient `MARGE_VOIE`, comme à
gauche. En dessous, elle garde sa valeur mais **change de nom et de raison** :
elle ne tient plus les commandes, elle tient la troisième gare hors du champ.
Le test « la voie s'arrête avant les deux commandes du coin » **disparaît** — son
motif n'existe plus — et un test le remplace, qui dit la nouvelle raison.

### Un point tranché sans elle

- **Le CV recouvre le bouton.** `CvLigne.vue` s'ouvre en `position: fixed;
  inset: 0; z-index: 20` et rend tout le dessous `inert` : la musique continue
  et la commande d'arrêt est sous la feuille. **On laisse ainsi.** Échap ferme
  le CV et sa croix aussi — les deux sont vérifiés depuis le 23 novembre —, donc
  l'arrêt est à deux gestes, et ce n'est pas un son qui s'est imposé tout seul :
  c'est le visiteur qui a ouvert le CV.

## 9. Ce qui est décidé — la mécanique

- **Le son vit dans `src/son/`**, pas dans `src/scene/`. La scène ne s'occupe
  que de pixels ; elle émet déjà `roulement(vitesse)` à chaque image, et c'est
  tout ce dont le son a besoin. Le test de pureté de la scène ne l'interdirait
  pas, mais la séparation est juste.
- **Le panneau à curseurs reste, en développement seulement** : derrière `?son`
  **et** `import.meta.env.DEV`. Il ne part pas dans le build. C'est l'outil qui
  a produit tous les nombres de ce document, et le prochain réglage en aura
  besoin.
- **Le morceau est à réencoder.** 3,7 Mo à 256 kbps, c'est trois fois ce qu'il
  faut pour un fond de piano : ~1,9 Mo en MP3 128 kbps, ~1,4 Mo en Opus 96 kbps,
  sans différence audible. `ffmpeg` n'est pas installé sur la machine. **À faire
  avant la mise en ligne, pas pendant le chantier** ; le gain est réel mais il
  ne touche aucun code.
- **Le cache.** `/assets/son/piano.mp3` n'a pas d'empreinte dans son nom, comme
  les images du train. Même question que celle laissée ouverte à l'étape 5,
  même réponse : à trancher avant d'écrire `_headers`.

## 10. Les approches, et pourquoi celles-là

**La matière du son.** Trois façons : tout enregistré, tout synthétisé, ou une
chaîne commune tranchée son par son.

- *Tout enregistré* : crédible tout de suite, mais c'est une photo dans un
  dessin, plus 1 Mo et des licences à traîner — et le roulement doit suivre la
  vitesse, ce qu'une boucle ne sait pas faire.
- *Tout synthétisé* : zéro octet et l'horloge exacte, mais ça sonne dessiné, et
  surtout l'argument « le site calcule sa matière » est **faux** : l'essentiel
  de ce qu'on voit, ce sont ses dessins passés à une recette.
- *Une chaîne commune*, **retenue**. C'est la transposition exacte du grain. En
  pratique tout s'est trouvé du côté calculé (le roulement, le vent, les joints,
  les ailes) sauf la musique, qui est un fichier — et le fichier passe par la
  même chaîne, ce qui est précisément ce que la règle demande.

**Le geste du visiteur.** Quatre : une marque à côté du jour/nuit ; une ligne
`LE SON` au panneau des départs ; le son qui arrive au premier départ ; une
barre en bas.

- *La marque à côté du jour/nuit* : la plus simple, mais quatre marques au même
  coin — ça devient une barre de réglages, ce que le site n'a nulle part.
- *La ligne au panneau des départs* : la plus proche de sa poésie (le vrai mêlé
  au faux, le texte qui appartient à l'appareil), mais elle ne vit qu'à
  « ailleurs », derrière l'horloge qu'il faut toucher : on peut faire le tour
  complet sans savoir que le site a un son.
- *Le son qui arrive tout seul* : refusée par elle, et le prix était réel — du
  son que personne n'a demandé.
- *La barre en bas*, **retenue**, choisie sur rendus. Elle a vidé le coin au
  lieu de le remplir.

**Où vit le code.** Dans la scène, ou à côté. Retenu : à côté (§9).

## 11. Ce qui est laissé au constructeur

- **Le découpage de `src/son/`** et le nom des fichiers. Le spike est un seul
  fichier de ~900 lignes : il se range, il ne se recopie pas.
- **Ce qui se teste sans oreilles**, et qui doit l'être : l'intégration de la
  distance (les joints tombent à intervalle fixe de distance, pas de temps, et
  s'arrêtent avec le sol) ; la normalisation d'un fichier (0,49 / RMS, bornée) ;
  l'ordonnanceur de la boucle (un passage programmé en avance, un retard qui
  repart de maintenant et non du passé) ; la mémoire du bouton et son repli
  quand `localStorage` est indisponible ; le fait que rien ne se charge avant le
  geste.
- **Le gabarit exact de la barre** : écarts, hauteur, alignement du
  haut-parleur sur le FR/EN, et la règle de la signature sur écran court.
- **La mise à jour du CONCEPT** : le son n'y existe pas. Il lui faut sa section,
  au même rang que « Décor et mouvements », et le §11 doit dire ce que le
  mouvement réduit fait du son.
- **Les textes** : `aria-label` du bouton du son, en français et en anglais ;
  et le nouveau nom de ce qui s'appelait « l'œil », partout où il est écrit.
