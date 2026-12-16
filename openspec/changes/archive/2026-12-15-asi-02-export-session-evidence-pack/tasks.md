## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-02 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-02-export-session-evidence-pack`

## 2. Rendu du pack (`src/render-pack.js`)

- [x] 2.1 Créer `renderEvidencePack(trace) → string` pure (sans I/O ni horloge) et les utilitaires de références : `E<n>` avec `n = sequence + 1`, largeur `max(2, chiffres du total)`
- [x] 2.2 Implémenter l'encadrement non fiable : clôture de code plus longue que toute suite de backticks du contenu (minimum 3), code en ligne protégé sans saut de ligne pour les métadonnées, « (vide) » pour un contenu vide
- [x] 2.3 Rendre l'en-tête (titre, avertissement) et la section « Source » (alias, taille, SHA-256, lignes, versions observées triées, sessions, `schema_version`)
- [x] 2.4 Rendre la chronologie : table de libellés par `canonical_kind` avec libellé générique pour un type inconnu, métadonnées (événement, origine, outil, identifiant d'appel, session si plus d'une, `agent_id`, `is_sidechain`), contenu intégral sans troncature, entrée JSON des appels par `JSON.stringify`
- [x] 2.5 Rendre la distinction faits/interprétations : attribution heuristique et règle, « statut déclaré par l'outil », corrélation par références `E` (apparié, résultat, sans résultat, orphelin, ambigu sans désigner de gagnant)
- [x] 2.6 Rendre les événements sans contenu : `unknown.record` (motif, type brut, clés, taille), `unknown.content_block` (type, index), `model.thinking_present` (présent, non repris), blocs omis d'un résultat
- [x] 2.7 Rendre la table « Correspondance des références » (`E`, événement, ligne, bloc)
- [x] 2.8 Rendre « Couverture et limites » à partir de la trace uniquement : comptes par type, lignes par disposition, non interprétés avec références, raisonnement non repris, corrélation des outils avec références, blocs omis, dernière ligne incomplète, messages humains heuristiques, « Troncature : aucune », capacités non extraites ; rubriques vides = « aucun »

## 3. Commande `asi export` (`src/cli.js`)

- [x] 3.1 Factoriser l'analyse d'arguments (`--output` unique, options inconnues, argument en trop, messages d'usage par commande) et la validation de la source/sortie entre `normalize` et `export`, sans changer le comportement observable de `normalize`
- [x] 3.2 Ajouter le routage `asi export <fichier> [--output <fichier>]` : lecture, normalisation, rendu en mémoire ; stdout par défaut, écriture du fichier seulement avec `--output` et après réussite ; codes 0/1/2 ; refus d'un `--output` désignant la source
- [x] 3.3 Mettre à jour l'aide (`--help`) pour présenter `export`

## 4. Tests

- [x] 4.1 `test/render-pack.test.js` : références et correspondance (fixture, multi-blocs, largeur à 100 événements), structure et en-tête de source (pas de chemin absolu), contenu long non tronqué (200 000 caractères), libellés et origines, appel `Bash`, message synthétique, type d'événement non prévu
- [x] 4.2 `test/render-pack.test.js` : encadrement non fiable (clôture dynamique, `## Couverture et limites` dans un contenu, texte ressemblant à une instruction, métadonnée multiligne, aucun contenu dans les titres)
- [x] 4.3 `test/render-pack.test.js` : faits vs interprétations (attribution heuristique, échec déclaré, appariement, pending, orphan, ambiguous) et événements sans contenu (JSON invalide, type non pris en charge, raisonnement, média omis) avec `fixtures/edge/*`
- [x] 4.4 `test/render-pack.test.js` : section « Couverture et limites » (comptes de la fixture, rubriques vides « aucun », limites listées, dernière ligne incomplète, capacités non extraites sans affirmer l'absence), rendu déterministe, chaque `fixtures/edge/*` exporté sans erreur avec autant d'entrées que d'événements
- [x] 4.5 `test/export.test.js` : CLI — export de la fixture (code 0, `E01`…`E19`), fichier invalide (code 0 et signalé), `--output` (fichier identique à stdout, stdout vide), aucune écriture sans `--output` ni en cas d'échec, source inchangée (taille, SHA-256), refus de `--output` = source (relatif, absolu, casse Windows), erreurs de code 2 et 1, déterminisme
- [x] 4.6 Mettre à jour `test/cli.test.js` : l'aide présente `export` ; vérifier que les tests de `normalize` passent sans modification de leurs attentes
- [x] 4.7 Test de l'exemple : `examples/session-evidence-01-r.md` est identique à la sortie de la CLI sur la fixture ; `package.json` sans `dependencies`

## 5. Documentation et exemple

- [x] 5.1 Régénérer `examples/session-evidence-01-r.md` par `asi export fixtures/session-01-r.jsonl --output examples/session-evidence-01-r.md` et relire le résultat (aucune remarque éditoriale, aucun chemin absolu)
- [x] 5.2 Mettre à jour `README.md` : état du projet (export livré), usage de `asi export` et de `--output`, exemple généré, rappel que le pack contient les contenus en clair et intégraux
- [x] 5.3 Mettre à jour les références du fichier d'item `backlog/asi-02-export-session-evidence-pack.md` si l'exemple est cité comme « préparé manuellement »

## 6. Vérification finale

- [x] 6.1 Exécuter `npm test` (tous les tests réussissent) et `openspec validate asi-02-export-session-evidence-pack`
- [x] 6.2 Vérifier manuellement : export de la fixture et des fixtures `edge/` ; relire un pack avec un contenu piégé ; confirmer qu'aucune troncature n'est appliquée
- [x] 6.3 Après validation par l'humain : archiver le change (`/opsx:archive`), déplacer l'item dans `backlog/archive/` et actualiser l'index selon ses instructions
