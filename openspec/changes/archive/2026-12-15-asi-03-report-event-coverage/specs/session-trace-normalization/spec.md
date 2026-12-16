## ADDED Requirements

### Requirement: La trace publie un bilan de couverture agrégé
Le système SHALL publier dans `coverage`, en plus des clés existantes (qui restent inchangées, `schema_version` incluse), les clés `events`, `record_types` et `block_types`. `coverage.events` SHALL compter les événements par `mapping_status` (`recognized`, `partially_recognized`, `unknown`, `malformed`, `intentionally_excluded`) et publier `total`, la somme des statuts étant égale à `total` et à `events.length`. `coverage.record_types` SHALL contenir une entrée par type brut observé (`record_type`, `null` pour une ligne malformée ou sans type chaîne), avec `catalogued`, `lines`, le nombre de lignes par statut (`recognized`, `partially_recognized`, `unknown`, `intentionally_excluded`, `malformed`) et `reasons`, les motifs agrégés des événements `unknown.record` ; `lines` SHALL valoir la somme des cinq statuts. `catalogued` SHALL valoir `true` pour `user`, `assistant` et les types du catalogue §2.1, `false` pour un autre type chaîne et `null` pour `record_type = null`. `coverage.block_types` SHALL contenir une entrée par couple (`role`, `block_type`) avec `events` et le nombre de blocs par statut ; le type de bloc SHALL être `text`, `tool_use`, `tool_result`, `thinking` ou `redacted_thinking` pour les blocs reconnus ou exclus, la valeur observée (ou `null`) pour un bloc inconnu. La somme des statuts de `block_types` SHALL être égale à `coverage.blocks`. Les listes SHALL être triées par `record_type` (ou `role` puis `block_type`) croissant, `null` en dernier, et les clés de `reasons` triées. Ces agrégats SHALL ne contenir ni contenu de ligne ni clés de premier niveau.

#### Scenario: Événements par statut sur la fixture nominale
- **WHEN** `fixtures/session-01-r.jsonl` est normalisée
- **THEN** `coverage.events` vaut `total: 19, recognized: 19, partially_recognized: 0, unknown: 0, malformed: 0, intentionally_excluded: 0`

#### Scenario: Types d'enregistrements de la fixture nominale
- **WHEN** `fixtures/session-01-r.jsonl` est normalisée
- **THEN** `coverage.record_types` contient `assistant` et `user`, tous deux `catalogued: true`, sans ligne inconnue ni motif

#### Scenario: Types inconnus agrégés avec leur motif
- **WHEN** la source contient deux lignes `attachment`, une ligne `nouveau-type`, une ligne sans `type`, une ligne `invalid_json` et une ligne `user` au contenu numérique
- **THEN** l'entrée `attachment` vaut `catalogued: true`, `lines: 2`, `unknown: 2` et `reasons: { not_supported_yet: 2 }`
- **AND** l'entrée `nouveau-type` vaut `catalogued: false` et `reasons: { unrecognized_type: 1 }`
- **AND** l'entrée `null` vaut `catalogued: null`, `malformed: 1`, `unknown: 1` et `reasons: { invalid_json: 1, missing_type: 1 }`
- **AND** l'entrée `user` porte `unknown: 1` et `reasons: { unexpected_content_shape: 1 }`

#### Scenario: Types de blocs
- **WHEN** une ligne `assistant` contient un bloc `text`, un bloc `thinking` et un bloc `server_tool_use`, et qu'un `tool_result` contient un bloc `image`
- **THEN** `coverage.block_types` contient `assistant/text` reconnu, `assistant/thinking` exclu, `assistant/server_tool_use` inconnu et `user/tool_result` partiellement reconnu
- **AND** la somme des statuts de `block_types` est égale à `coverage.blocks`

#### Scenario: Invariants sur les cas limites
- **WHEN** chaque fichier de `fixtures/` est normalisé
- **THEN** la somme des `lines` de `record_types` est égale à `coverage.lines.non_empty`
- **AND** `coverage.events.total` est égal au nombre d'événements

#### Scenario: Rétrocompatibilité
- **WHEN** une trace est produite
- **THEN** `schema_version` vaut toujours `1`
- **AND** `coverage.lines`, `coverage.blocks`, `coverage.tool_correlation` et `coverage.line_dispositions` ont la même forme qu'auparavant

#### Scenario: Déterminisme
- **WHEN** la même source est normalisée deux fois
- **THEN** les deux traces, agrégats inclus, sont identiques octet pour octet
