## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-05 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-05-support-permission-events`

## 2. Fixtures synthétiques

- [x] 2.1 Créer `fixtures/edge/permission-events.jsonl` : `permission-mode` racine bien formé (`default` puis `plan`), sans valeur, de valeur atypique (200 caractères) ; ligne `user` avec `permissionMode: "auto"` valide et avec `permissionMode` numérique ; `attachment` `auto_mode` (drapeaux fictifs) ; `command_permissions` avec règles fictives et sans `allowedTools` ; `tool_result` en erreur au texte de refus fictif (non interprété) ; messages humain et assistant autour
- [x] 2.2 Vérifier que `test/fixtures.test.js` couvre automatiquement la nouvelle fixture (invariants, absence d'erreur)

## 3. Normalisation (`src/normalize.js`)

- [x] 3.1 Retirer `permission-mode` de `CATALOGUED_UNSUPPORTED_TYPES`, l'ajouter à `SUPPORTED_TYPES` et le router vers une fonction dédiée
- [x] 3.2 `permission.mode_observed` : `permission_mode` borné par `safeValue`, `partially_recognized` et `metadata_omitted` si absent ou non conforme, aucun changement dérivé
- [x] 3.2bis Champ `permissionMode` des lignes `user` : événement supplémentaire après les blocs (`source.discriminator = "permissionMode"`), exclu de `coverage.blocks` et `block_types`, statut pris en compte dans celui de la ligne
- [x] 3.3 `permission.rules_observed` : entrée de dispatch pour `command_permissions` (hors `CONTEXT_ATTACHMENT_TYPES`), payload `{ size_bytes, allowed_tools_count }`, aucun contenu repris
- [x] 3.4 Vérifier que `coverage` (`record_types`, `subtypes`, `block_types`) et les invariants sont cohérents, `schema_version` inchangé, aucun `permission.requested`/`permission.decided`

## 4. Rendu (`src/render-pack.js`)

- [x] 4.1 Libellés et entrées des deux kinds (sans corps, « Origine : harnais », valeur protégée, « (non repris) »)
- [x] 4.2 Comptes d'événements et rubrique « Permissions » (modes en ordre de ligne, règles, limites conditionnelles, limite toujours affichée)
- [x] 4.3 Capacités non extraites : retirer « permissions », ajouter « demandes et décisions de permission »

## 5. Tests

- [x] 5.1 Migrer les tests qui utilisaient `permission-mode` ou `command_permissions` comme exemple de non pris en charge (`normalize.test.js`, `render-pack.test.js`, fixtures `coverage-gaps` si nécessaire)
- [x] 5.2 `test/normalize.test.js` : mode bien formé (racine et champ `user`, invalide, absent), `auto_mode` inconnu, `plan` non interprété, valeur absente/atypique, deux modes sans changement déduit, règles (comptage, aucun contenu), absence d'événements `permission.requested`/`decided`, refus en `tool_result` inchangé, couverture, invariants sur toutes les fixtures, déterminisme
- [x] 5.3 `test/render-pack.test.js` : entrées des deux kinds, rubrique « Permissions » (vide et remplie), limites conditionnelle et permanente, valeur atypique bornée, capacités non extraites, nombre d'entrées égal au nombre d'événements
- [x] 5.4 Exécuter la suite complète (`npm test`)

## 6. Documentation et exemple (obligatoire)

- [x] 6.1 Mettre à jour `README.md` : permissions reconnues (mode déclaré, règles observées), limites (pas de demande/décision, pas de changement déduit, refus non distingués), procédure pour tester sur une session réelle
- [x] 6.2 Annoter `docs/reference/claude-code-event-catalog.md` : statut d'implémentation ASI-05 pour `permission-mode` et `command_permissions`, nom `permission.rules_observed` proposé, `permission.requested`/`decided` non implémentés, formes à confirmer sur traces réelles
- [x] 6.3 Régénérer `examples/session-evidence-01-r.md` par `asi export` et relire (aucune remarque éditoriale)
- [x] 6.4 Actualiser `backlog/index.md` (statut, change) et vérifier les références croisées (items ASI-07, ASI-11 mentionnant permissions ou règles)

## 7. Clôture

- [x] 7.1 Après validation : archiver le change OpenSpec, déplacer `backlog/asi-05-support-permission-events.md` vers `backlog/archive/` (date et référence du change archivé, liens relatifs ajustés) et retirer sa ligne de l'index
