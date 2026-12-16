## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-04 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-04-support-context-events`

## 2. Fixtures synthétiques

- [x] 2.1 Créer `fixtures/edge/context-events.jsonl` : frontière bien formée, sans métadonnées, aux métadonnées malformées ; résumé de compaction ; un attachement de chacun des huit types (hook avec nom et événement) ; attachement `file` avec chemin et contenu fictifs ; attachement de type inconnu, de type atypique et sans type ; `system` de sous-type inconnu et sans sous-type ; messages humain et assistant autour
- [x] 2.2 Vérifier que `test/fixtures.test.js` couvre automatiquement la nouvelle fixture (invariants, absence d'erreur)

## 3. Normalisation (`src/normalize.js`)

- [x] 3.1 Table de dispatch par sous-type (`system` : `compact_boundary` ; `attachment` : ensemble `CONTEXT_ATTACHMENT_TYPES`) et ensemble `SUPPORTED_TYPES` pour `catalogued` ; retirer `attachment` et `system` de `CATALOGUED_UNSUPPORTED_TYPES`
- [x] 3.2 `unknown.record` : motifs `unsupported_subtype`, `missing_subtype`, `unsupported_attachment_type`, `missing_attachment_type` et `source.discriminator` borné au sous-type brut
- [x] 3.3 `context.compacted` : payload borné, `metadata_omitted`, statut `partially_recognized` si métadonnées invalides
- [x] 3.4 `context.compaction_summary` : `classifyUserText` pour `isCompactSummary` (origine humaine explicite inchangée)
- [x] 3.5 `context.injected` : payload `{ attachment_type, size_bytes, hook_name, hook_event, tool_use_id }`, rétention `metadata_only`, aucun contenu ni chemin
- [x] 3.6 Couverture : exclure les événements `system`/`attachment` de `block_types` ; ajouter `coverage.subtypes` trié ; `blockTypeOf` inchangé pour les messages
- [x] 3.7 Vérifier que `schema_version`, `coverage.lines`, `blocks`, `tool_correlation` et `line_dispositions` sont inchangés

## 4. Rendu (`src/render-pack.js`)

- [x] 4.1 Libellés des trois kinds et rendu des entrées (frontière, résumé, injection) ; « Sous-type » dans les `unknown.record`
- [x] 4.2 Comptes d'événements, rubrique « Contexte et compaction » (références, injections par type, limites conditionnelles, absence de lien déduit)
- [x] 4.3 Rubrique « Sous-types (système, attachement) » (statuts, références bornées, tri, types bornés)
- [x] 4.4 Ajuster les capacités non extraites (retrait de « compactage » et « contexte injecté », mention du périmètre extrait)

## 5. Tests

- [x] 5.1 Migrer les tests qui utilisaient `attachment` comme type non pris en charge vers `progress` (`normalize.test.js`, `render-pack.test.js`) et `fixtures/edge/coverage-gaps.jsonl` si nécessaire
- [x] 5.2 `test/normalize.test.js` : frontière (bien formée, sans métadonnées, malformée), contenu non repris, résumé de compaction (jamais humain ni synthétique, précédence `origin human`), injections (huit types, valeurs de hook non conformes, chemin et contenu absents), motifs de sous-types, `coverage.block_types` sans événements de contexte, `coverage.subtypes`, invariants sur toutes les fixtures, déterminisme
- [x] 5.3 `test/render-pack.test.js` : entrées de contexte, « Contexte et compaction » (vide et rempli), « Sous-types », sous-type atypique borné, `unknown.record` avec sous-type, capacités non extraites, absence de `%` et de jugement, nombre d'entrées égal au nombre d'événements
- [x] 5.4 Exécuter la suite complète (`npm test`)

## 6. Documentation et exemple

- [x] 6.1 Régénérer `examples/session-evidence-01-r.md` par `asi export` et relire (aucune remarque éditoriale)
- [x] 6.2 Mettre à jour `README.md` : reconnaissance de la compaction et des injections de contexte, limites, procédure pour tester sur une session réelle
- [x] 6.3 Annoter `docs/reference/claude-code-event-catalog.md` (statut d'implémentation ASI-04 pour `compact_boundary`, `isCompactSummary` et les huit attachements, formes à confirmer sur traces réelles)
