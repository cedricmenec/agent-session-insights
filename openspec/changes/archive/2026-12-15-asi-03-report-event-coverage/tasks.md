## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-03 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-03-report-event-coverage`

## 2. Agrégation dans la trace (`src/normalize.js`)

- [x] 2.1 Calculer `coverage.events` (total et comptes par `mapping_status`)
- [x] 2.2 Calculer `coverage.record_types` (par type brut : `catalogued`, lignes par statut, `reasons`), triés, `null` en dernier
- [x] 2.3 Calculer `coverage.block_types` (par rôle et type de bloc déduit du `canonical_kind`), triés ; somme égale à `coverage.blocks`
- [x] 2.4 Vérifier que les clés existantes de `coverage` et `schema_version` sont inchangées

## 3. Rendu du bilan (`src/render-pack.js`)

- [x] 3.1 Ajouter l'affichage borné d'un type brut (regex, `(type non affiché : N caractères)`) et l'appliquer aussi aux rubriques « Enregistrements non interprétés » et « Blocs non interprétés »
- [x] 3.2 Ajouter « Lecture du bilan » et « Événements par statut » après « Lignes »
- [x] 3.3 Ajouter « Types d'enregistrements reconnus ou exclus » et « … à traiter » (catalogue, comptes par statut, motifs, cinq références max + « +N autres », tri déterministe, « aucun »)
- [x] 3.4 Ajouter « Types de blocs reconnus ou exclus » et « … à traiter » selon les mêmes règles

## 4. Fixture et tests

- [x] 4.1 Ajouter `fixtures/edge/coverage-gaps.jsonl` (synthétique) : types catalogués et hors catalogue répétés, type long et atypique, ligne sans type, ligne invalide, bloc inconnu, `tool_result` avec image, raisonnement
- [x] 4.2 `test/normalize.test.js` : `coverage.events`, `record_types`, `block_types` (nominale, `coverage-gaps`), invariants sur toutes les fixtures, rétrocompatibilité, déterminisme
- [x] 4.3 `test/render-pack.test.js` : nouvelles rubriques (nominale, types à traiter, hors catalogue, sans type, blocs, raisonnement exclu, références bornées, « aucun », absence de `%` et de jugement)
- [x] 4.4 `test/render-pack.test.js` : types bornés (long, atypique, usuel, clés non reprises) et nombre d'entrées inchangé sur toutes les fixtures
- [x] 4.5 Vérifier que les tests existants (exemple, `fixtures.test.js`) passent après régénération de l'exemple

## 5. Documentation et exemple

- [x] 5.1 Régénérer `examples/session-evidence-01-r.md` par `asi export` et relire (aucune remarque éditoriale)
- [x] 5.2 Mettre à jour `README.md` (bilan de couverture, lecture « reconnu » ≠ compris, types à traiter)

## 6. Vérification finale

- [x] 6.1 Exécuter `npm test` et `openspec validate asi-03-report-event-coverage`
