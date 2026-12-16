## 1. Reconnaissance

- [x] 1.1 Ajouter `instructions`, `date`, `model`, `deferred_tools_delta` et `agent_listing_delta` à `CONTEXT_ATTACHMENT_TYPES` dans `src/normalize.js` (mettre à jour le commentaire : ASI-04 et ASI-15 ; `silent_turn_reminder` volontairement absent)
- [x] 1.2 Vérifier que `src/render-pack.js` ne code en dur aucune liste de types d'attachement ; corriger sinon

## 2. Fixtures synthétiques

- [x] 2.1 Étendre `fixtures/edge/context-events.jsonl` : une ligne par nouveau type avec des valeurs fictives marquées (modèle, date, noms d'outils/agents, instructions) et une ligne `silent_turn_reminder`
- [x] 2.2 Vérifier qu'aucun contenu issu d'une session réelle n'est présent dans la fixture

## 3. Tests

- [x] 3.1 `test/normalize.test.js` : l'ensemble complet (13 types) donne 13 `context.injected` sans contenu ni valeur ; mettre à jour les comptes de la fixture
- [x] 3.2 `test/normalize.test.js` : `silent_turn_reminder` reste `unknown` / `unsupported_attachment_type`
- [x] 3.3 `test/render-pack.test.js` : les cinq types sont rendus sans valeur, comptés dans « Contexte et compaction » ; `silent_turn_reminder` apparaît dans « Sous-types » ; mettre à jour les comptes dépendants de la fixture
- [x] 3.4 Exécuter `npm test` et vérifier que tout passe

## 4. Documentation

- [x] 4.1 Catalogue `docs/reference/claude-code-event-catalog.md` §2.4 : ajouter ASI-15 à la mention « Implémenté », ajouter la ligne `instructions` (absente), annoter `silent_turn_reminder` (écarté : sens non établi) et mettre à jour les lignes `date`, `model`, `deferred_tools_delta`, `agent_listing_delta`
- [x] 4.2 `README.md` : mettre à jour la liste des types de contexte injecté reconnus, mentionner l'exclusion de `silent_turn_reminder` et rappeler la procédure de vérification sur une session réelle
- [x] 4.3 Vérifier la cohérence entre README, catalogue et spécifications (mêmes treize types)
