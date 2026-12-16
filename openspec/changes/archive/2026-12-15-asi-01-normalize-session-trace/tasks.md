## 1. Lecture du transcript

- [x] 1.1 Créer `src/read-jsonl.js` : lecture unique du fichier en lecture seule, taille et SHA-256 du tampon, retrait du BOM, découpage sur `\n` (retrait du `\r` final), état de chaque ligne (`empty`, `malformed` avec motif `invalid_json` / `not_an_object` / `incomplete_last_line`, `record`), indicateur `incomplete_last_line`
- [x] 1.2 Tests de `read-jsonl` sur contenus construits en répertoire temporaire : CRLF, BOM, lignes vides, dernière ligne sans saut de ligne valide, dernière ligne tronquée, tableau JSON, fichier vide

## 2. Normalisation (fonction pure)

- [x] 2.1 Créer `src/normalize.js` : enveloppe (`schema_version`, `source`, `sessions`, `coverage`, `events`), ordre de clés fixe, `event_id` `L<ligne>#<bloc>`, `sequence`, horodatage UTC / `raw_timestamp`, copie des identifiants
- [x] 2.2 Classifier les enregistrements non `user`/`assistant` : `unknown.record` avec motifs `not_supported_yet` (liste constante des types du catalogue §2.1), `unrecognized_type`, `missing_type`, `unexpected_content_shape` ; événements sans contenu
- [x] 2.3 Normaliser les blocs `assistant` (`text`, `tool_use`, `thinking` / `redacted_thinking` exclus et sans texte, `unknown.content_block`) sans dédupliquer par `message.id`
- [x] 2.4 Normaliser les `user` : attribution des acteurs (D6), `tool_result` avec `content_text` / `omitted_blocks` et `outcome`, blocs inconnus (`image`, `document`) sans données
- [x] 2.5 Calculer les dispositions de lignes, `coverage.lines`, `coverage.blocks` et `line_dispositions`, avec les invariants de conservation
- [x] 2.6 Apparier appels et résultats par `(session_id, tool_use_id)` : `paired`, `pending`, `orphan`, `ambiguous`, `coverage.tool_correlation`
- [x] 2.7 Tests unitaires de `normalizeTranscript` sur chaînes : un test par scénario de la spec `session-trace-normalization`

## 3. Fixtures

- [x] 3.1 Créer les fixtures synthétiques `fixtures/edge/` : `unknown-and-malformed`, `mixed-blocks`, `parallel-tools`, `orphans`, `provenance` (aucune donnée réelle, valeurs évidemment fictives)
- [x] 3.2 Test sur `session-01-r.jsonl` : 19 événements (2 / 5 / 6 / 6), 6 paires, `L11#0` en `failure`, couverture attendue
- [x] 3.3 Test d'invariants de conservation sur toutes les fixtures (`fixtures/*.jsonl` et `fixtures/edge/*.jsonl`)
- [x] 3.4 Vérifier que `test/fixtures.test.js` ne couvre toujours que les fixtures qui doivent être du JSONL valide (les fixtures de cas limites contenant des lignes invalides en sont exclues)

## 4. Commande CLI

- [x] 4.1 Mettre à jour `src/cli.js` : routage de `normalize`, analyse manuelle des arguments (`<fichier>`, `--output <fichier>`), sortie standard, codes 0 / 1 / 2, messages d'erreur sans contenu de trace ; comportement de `--help`, `--version` et des autres arguments inchangé sauf le texte de l'aide
- [x] 4.2 Implémenter le refus de `--output` identique à la source (`realpath` si la cible existe, sinon `path.resolve`, casse ignorée sous Windows) et l'écriture après succès de la normalisation
- [x] 4.3 Mettre à jour l'aide : présenter `normalize` et retirer « Aucune commande d'analyse n'est encore disponible »
- [x] 4.4 Mettre à jour `test/cli.test.js` (aide) et ajouter les tests de `normalize` par processus enfant : fixture, `--output`, déterminisme, source inchangée (taille et hash), fichier manquant, option inconnue, fichier introuvable, répertoire, sortie identique à la source, aucune écriture en cas d'échec

## 5. Vérification et documentation

- [x] 5.1 Exécuter `npm test` et vérifier le succès ; vérifier manuellement `node src/cli.js normalize fixtures/session-01-r.jsonl` et `--output` ; contrôler `package.json` (toujours sans dépendances) ; noter que Node 20.19 n'est pas disponible localement le cas échéant
- [x] 5.2 Mettre à jour le README : état du projet, usage de `asi normalize`, avertissement sur les contenus sensibles en clair dans la trace, mention de `--output`
- [x] 5.3 Vérifier `openspec validate asi-01-normalize-session-trace`
- [x] 5.4 Mettre à jour `backlog/index.md` : ASI-01 `En cours`, responsable effectif, change `asi-01-normalize-session-trace` (l'archivage final suit les instructions de l'index)
