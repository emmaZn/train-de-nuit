# Navigation au clavier, et le glissement remis au même pas — conception

*Le 5 décembre 2026. Petit changement.*

## Ce qu'on veut, et pourquoi

Pouvoir changer de gare **à la flèche droite**, sans la souris et sans passer
par la frise.

Et, du même coup, remettre le **glissement du doigt** — déjà en place depuis le
24 novembre 2026 — sur exactement la même règle. Le pouce et le clavier ne
doivent pas avoir deux grammaires différentes, pas plus que la frise et le
pouce n'en ont deux aujourd'hui.

## ⚠️ Ce que cela annule

Deux décisions du 24 novembre, toutes deux écrites dans le code avec leur
raison. Elles tombent, et c'est voulu :

1. **Le glissement vers la droite** (`'precedente'`) faisait revenir à la gare
   d'avant. Il ne fera plus rien.

2. **`useScene.ts` comptait depuis la gare visée** quand le train roulait, et
   non depuis celle qu'il venait de quitter. Le commentaire en place dit
   pourquoi : « Compter depuis elle rendait deux gestes de suite inutiles — le
   second redemandait la gare déjà visée. » C'était fait **exprès** pour qu'on
   puisse enchaîner deux glissements et traverser deux gares. C'est précisément
   ce qui est retiré : « non on allonge pas le voyage ».

Conséquence concrète : aujourd'hui, deux coups de pouce rapides font deux
gares. Après, le second ne fait rien.

## Buts

- `→` fait partir pour la **gare suivante**, d'une étape.
- Le glissement vers la gauche fait la même chose, par le même chemin.
- Rien ne part pendant que le train roule.

## Non-buts

- **Pas de `←`.** La ligne est à sens unique : `finirEtape()` n'appelle que
  `gareSuivante()`, `etapesRestantes` ne compte que vers l'avant. Le train ne
  recule jamais. Une flèche gauche ne pourrait signifier que « fais tout le
  tour », et ce n'est pas ce qu'on veut dire en appuyant sur gauche.
- **Rien à l'écran** ne dira que la touche existe. Le site n'offre aucun
  réglage ni aucune aide au visiteur ; cette règle tient ici aussi.
- **Pas de raccourci vers une gare nommée** (chiffres, lettres).
- `garePrecedente()` **n'est pas supprimée** de `scene/types.ts` : elle fait
  partie du vocabulaire de la boucle et le magasin la réexporte. Elle n'aura
  simplement plus d'appelant en production.

## Anti-but

Que la touche parte alors que quelqu'un **écrit**. Le formulaire de « là-haut »
a deux champs ; le CV se parcourt au clavier. Une flèche qui ferait partir le
train pendant qu'on remplit un champ serait pire que pas de raccourci du tout.

## Contraintes trouvées dans le code

- `partirVers()` **redirige un voyage en vol** au lieu de le refuser. C'est ce
  qui rendait l'enchaînement possible ; c'est donc le magasin qu'il ne faut pas
  changer, mais l'appelant qui doit s'abstenir.
- `src/scene/` ne connaît pas Vue, et un test le tient
  (`purity.test.ts`). Toute lecture de geste ou de touche qui veut y vivre doit
  rester pure.
- `glissement.ts` existe précisément pour ça : il lit un geste et ne touche ni
  au DOM ni au routeur, « là où un écouteur de pointeur ne se vérifie qu'à la
  main sur un téléphone qu'on n'a pas ». La touche suit le même patron.
- Le CV est déjà exclu des appuis (`route.name === 'cv'`). Un écouteur posé sur
  `window` n'est **pas** arrêté par l'`inert` que pose `App.vue` : il faut
  l'exclure explicitement.
- `CvLigne` et `PanneauDeparts` écoutent déjà `keydown` pour Échap. Rien n'entre
  en conflit avec `→`.

## Les chemins considérés

- **A — `→` seule.** *Retenu.* Une touche, un sens, celui de la ligne.
- **B — `→` et `←` comme la frise les montre.** `←` serait parti pour la gare
  de gauche en faisant tout le tour, trois étapes. Écarté : appuyer sur gauche
  pour avancer de trois est un mensonge sur ce qui se passe.
- **C — les flèches déplacent un choix dans la frise, Entrée fait partir.**
  Écarté : `Tab` fait déjà exactement cela, et les liens de la frise sont déjà
  dans l'ordre de tabulation (les copies des deux bords sont à `tabindex="-1"`
  pour ne pas offrir deux fois la même destination).

## Ce qui est décidé

**La règle, une seule pour les deux entrées :**

> Un geste de départ — la flèche droite, ou un glissement vers la gauche — fait
> partir pour `gareSuivante(gare)`. Si le train roule déjà, il ne fait rien.

**Un lecteur pur par entrée**, tous deux dans `src/scene/` :

- `glissement.ts` : `sensDuGlissement()` disparaît au profit d'un prédicat sans
  direction. Il n'y a plus de sens à rendre — seulement « est-ce un départ ? ».
  Un glissement vers la droite rend `false`, comme un geste trop court ou trop
  vertical. *(Nommage : mon choix, pas le sien.)*
- `clavier.ts`, nouveau : même forme, pour une touche.

**Les gardes de la touche** — plus étroits que ceux du glissement, et c'est
délibéré :

- `event.key === 'ArrowRight'` seul.
- Aucun modificateur (Ctrl, Alt, Meta, Shift) : ce sont les raccourcis du
  navigateur.
- Pas de répétition automatique (`event.repeat`) : garder la touche enfoncée ne
  doit pas faire une file de départs.
- **La saisie de texte seule écarte**, pas tout élément interactif. Le
  glissement s'écarte de `input, textarea, select, button, a,
  [contenteditable], [role="button"]` parce qu'y traîner le doigt, c'est viser
  un lien. Au clavier c'est faux : la flèche droite sur un lien de la frise ne
  fait rien d'autre, et doit donc pouvoir faire partir le train. La touche ne
  s'écarte que de `input, textarea, select, [contenteditable]`. *(Mon choix.)*
- `preventDefault()` **seulement quand on part**, pour ne pas voler une flèche
  qui ne nous regardait pas.

**Le branchement** se fait dans `useScene.ts`, avec le glissement. C'est le
pont, le seul endroit qui connaisse à la fois la route, le magasin et le
routeur. Le départ passe par `router.push()`, comme le glissement et comme la
frise : « la frise et le pouce ne doivent pas avoir deux chemins différents »,
et la touche non plus.

**`aria-keyshortcuts="ArrowRight"`** sur la frise. Invisible, gratuit, et c'est
le seul endroit où un lecteur d'écran peut apprendre que la touche existe.
*(Mon choix.)*

## Ce qui reste au constructeur

- Les noms exacts des deux prédicats et de leurs fichiers.
- Où exactement, dans `useScene.ts`, poser et retirer l'écouteur — il y a déjà
  une liste `detacher` pour ça.
- Le découpage des tests, du moment que les deux lecteurs sont tenus purement
  et que le pont est tenu par `useScene.pont.test.ts`.

## Ce qu'il faudra écrire ailleurs

- `docs/CONCEPT.md` **ne parle pas du glissement**, aujourd'hui, pas une ligne.
  Les deux entrent ensemble dans le §6, avec la raison du sens unique.
- Les huit cas `'precedente'` / `'suivante'` de `glissement.test.ts` sont à
  reprendre.
