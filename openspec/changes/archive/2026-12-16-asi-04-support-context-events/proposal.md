## Why

Backlog item **ASI-04** : les injections de contexte et les compactions peuvent expliquer le déroulement d'une session (changement de comportement de l'agent, perte d'historique, instructions ajoutées par le harnais). Aujourd'hui la trace ne les reconnaît pas : `system/compact_boundary` et tous les `attachment` sont des `unknown.record` (`not_supported_yet`), et le résumé de compaction est un `interaction.synthetic_message` indifférencié.

Intention : reconnaître les signaux de contexte et de compaction observables dans le transcript principal. Signal de réussite : les événements de contexte sont distingués des interventions humaines, avec leur provenance et leurs limites.

## What Changes

- **Compaction** (trace canonique) :
  - `system` de sous-type `compact_boundary` → `context.compacted` (acteur `harness`, métadonnées `trigger`, `pre_tokens`, `post_tokens`, `logical_parent_uuid` recopiées seulement si bien formées, sinon ligne `partially_recognized`) ;
  - `user` avec `isCompactSummary` → `context.compaction_summary` (au lieu de `interaction.synthetic_message`), texte conservé, jamais compté comme message humain.
- **Injection de contexte** : `attachment` dont le `attachment.type` est dans un ensemble fermé d'injections de contexte (`hook_additional_context`, `nested_memory`, `file`, `compact_file_reference`, `edited_text_file`, `mcp_instructions_delta`, `session_context`, `environment`) → `context.injected` en `metadata_only` : type, taille, nom et événement de hook, identifiant d'appel ; **le contenu n'est jamais repris**.
- **Sous-types non pris en charge** : un `system` ou un `attachment` d'un autre sous-type reste `unknown.record`, avec des motifs distincts (`unsupported_subtype`, `missing_subtype`, `unsupported_attachment_type`, `missing_attachment_type`) et le sous-type brut en `source.discriminator`. Les types racine `system` et `attachment` ne sont plus `not_supported_yet`.
- **Couverture** : les événements issus de `system` et `attachment` **sortent** de `coverage.block_types` (qui reste lié à `coverage.blocks`) ; nouvel agrégat `coverage.subtypes` par couple (type d'enregistrement, sous-type) avec le nombre d'événements par statut. `schema_version` reste `1` (ajouts non destructifs ; seul le `canonical_kind` du résumé de compaction change).
- **Pack** : libellés des trois nouveaux kinds ; rubrique « Contexte et compaction » (frontières, résumés, injections par type, limites explicites) ; rubrique « Sous-types » dans le bilan ; la mention « compactage / contexte injecté non extraits » devient une mention partielle.
- Fixtures synthétiques, régénération de `examples/session-evidence-01-r.md`, mise à jour du `README.md`, du catalogue d'événements et de l'index du backlog.

**Hors périmètre** :
- autres attachements : permissions et mode automatique (ASI-05), skills (ASI-06), planification (ASI-07), agents et tâches (ASI-08), hooks de résultat (`hook_success`, `hook_*_error`), `queued_command` ;
- autres sous-types `system` (`turn_duration`, `api_error`, `local_command`, `away_summary`, …) et type racine `summary` ;
- blocs média (`image`, `document`) ;
- reconstruction du graphe de parenté ou lien frontière ↔ résumé par proximité (seuls les champs explicites sont recopiés) ;
- reproduction du contenu ou des chemins de fichiers injectés (protection des exports : ASI-11) ;
- nouvelle commande ou option CLI.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `session-trace-normalization`: reconnaissance de `context.compacted`, `context.compaction_summary` et `context.injected` ; sous-types non pris en charge signalés ; `system` et `attachment` ne sont plus des types « pas encore pris en charge » ; `coverage.block_types` limité aux messages ; nouvel agrégat `coverage.subtypes`.
- `session-evidence-pack`: libellés et rendu des événements de contexte, rubrique « Contexte et compaction » et « Sous-types » ; capacités non extraites ajustées ; événements non interprétés indiquant le sous-type.

## Impact

- Fichiers modifiés : `src/normalize.js`, `src/render-pack.js`, `test/normalize.test.js`, `test/render-pack.test.js` (les tests qui utilisaient `attachment` comme exemple de type non pris en charge utilisent `progress`), `examples/session-evidence-01-r.md`, `README.md`, `docs/reference/claude-code-event-catalog.md`, `backlog/index.md`.
- Fixtures : `fixtures/edge/context-events.jsonl` (compaction et injections bien formées, métadonnées malformées, sous-types inconnus) ; `fixtures/edge/coverage-gaps.jsonl` ajusté si nécessaire.
- Dépendances : aucune.
- Garde-fous : local, déterministe, lecture seule, sans LLM ni réseau ; aucun contenu injecté ni chemin repris ; valeurs issues de la trace bornées ; un contexte injecté n'établit pas que l'agent l'a lu. Les formes de `compactMetadata` et des attachements viennent de sources communautaires non confirmées sur trace réelle : la reconnaissance repose sur le discriminant seul, les métadonnées sont facultatives.
