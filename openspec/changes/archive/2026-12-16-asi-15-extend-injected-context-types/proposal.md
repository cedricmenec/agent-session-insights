## Why

Backlog **ASI-15**. ASI-04 reconnaît huit types d'attachement comme contexte injecté ; un export de session réelle en a montré d'autres qui décrivent aussi ce que le harnais ajoute au contexte, et qui restent classés `unsupported_attachment_type`. Le pack signale correctement ces lignes comme non interprétées, mais du contexte injecté de routine y fait du bruit et n'apparaît pas dans la rubrique « Contexte et compaction ».

## What Changes

- Reconnaître cinq types d'attachement supplémentaires comme `context.injected` : `instructions`, `date`, `model`, `deferred_tools_delta`, `agent_listing_delta`.
- Conserver **le même payload et la même réserve qu'en ASI-04** : `{ attachment_type, size_bytes, hook_name, hook_event, tool_use_id }`, rétention `metadata_only`, ni contenu, ni chemin, ni valeur (pas d'identifiant de modèle, pas de date, pas de noms d'outils ou d'agents, pas de compteurs).
- Écarter explicitement `silent_turn_reminder` : son sens n'est pas établi (contexte ou signal de contrôle ?). Il reste `unknown.record` / `unsupported_attachment_type`, visible dans « Sous-types ».
- Laisser hors périmètre les types rattachés à d'autres items ou non classés : `command_permissions`, `auto_mode` (ASI-05), `skill_listing`, `invoked_skills` (ASI-06), `deferred_tools_record`, `prompt_snapshot`, `credential_org`, `remote_session_change`.
- Étendre la fixture synthétique `fixtures/edge/context-events.jsonl` et les tests ; **documenter** : catalogue §2.4 (statut d'implémentation, ajout de `instructions`, motif d'exclusion de `silent_turn_reminder`) et README.

Aucun changement **BREAKING** : `schema_version`, clés de `coverage` et forme du payload restent inchangés. Seuls des événements auparavant `unknown.record` deviennent `context.injected` pour les cinq types.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `session-trace-normalization` : l'ensemble fermé d'attachements d'injection de contexte passe de huit à treize types ; `silent_turn_reminder` est explicitement non interprété.
- `session-evidence-pack` : le rendu et les comptes (« Contexte et compaction », « Sous-types ») couvrent les cinq nouveaux types ; la limite « le contenu n'est pas repris » s'applique à eux.

## Impact

- Code : `src/normalize.js` (constante `CONTEXT_ATTACHMENT_TYPES`) ; `src/render-pack.js` a priori inchangé (rendu générique par type), à vérifier.
- Tests : `test/normalize.test.js`, `test/render-pack.test.js` (comptes dépendant de la fixture).
- Fixtures : `fixtures/edge/context-events.jsonl`, contenus fictifs uniquement, aucune trace réelle.
- Documentation : `docs/reference/claude-code-event-catalog.md` §2.4, `README.md`.
- Backlog : ASI-15 à archiver et index à actualiser après livraison.
- Les formes des cinq types viennent d'un seul export réel : reconnaissance par discriminant seul, à confirmer sur vos traces.
