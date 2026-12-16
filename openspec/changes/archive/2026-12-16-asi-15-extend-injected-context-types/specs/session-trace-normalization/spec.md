## MODIFIED Requirements

### Requirement: Les attachements d'injection de contexte sont reconnus sans reprendre leur contenu
Le système SHALL produire, pour une ligne `attachment` dont `attachment.type` est l'un de `hook_additional_context`, `nested_memory`, `file`, `compact_file_reference`, `edited_text_file`, `mcp_instructions_delta`, `session_context`, `environment`, `instructions`, `date`, `model`, `deferred_tools_delta` et `agent_listing_delta`, un unique événement `context.injected` (`L<ligne>#0`) `recognized`, avec `source.record_type = "attachment"`, `source.discriminator` égal au type d'attachement, l'acteur `harness`, `actor_confidence = "explicit"`, `evidence_basis = "direct"`, `retention = "metadata_only"` et les identifiants de la ligne recopiés. Son `observed_payload` SHALL être `{ attachment_type, size_bytes, hook_name, hook_event, tool_use_id }` : `size_bytes` est la taille en octets UTF-8 de l'objet `attachment` sérialisé en JSON compact ; `hook_name`, `hook_event` et `tool_use_id` proviennent de `attachment.hookName`, `attachment.hookEvent` et `attachment.toolUseID` et ne SHALL être repris que s'ils sont des chaînes conformes à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$`, sinon `null`. Aucun contenu, chemin, texte, valeur (identifiant de modèle, date, noms d'outils ou d'agents) ou clé de l'attachement autre que ceux-ci ne SHALL être repris. Un événement `context.injected` SHALL ne jamais être un message humain et n'établit pas que l'agent a lu ou utilisé le contexte.

#### Scenario: Contexte ajouté par un hook
- **WHEN** une ligne `attachment` porte `attachment: { type: "hook_additional_context", hookName: "SessionStart:startup", hookEvent: "SessionStart", toolUseID: "toolu_1", content: ["consigne fictive"] }`
- **THEN** l'événement est `context.injected` avec `attachment_type = "hook_additional_context"`, `hook_name = "SessionStart:startup"`, `hook_event = "SessionStart"` et `tool_use_id = "toolu_1"`
- **AND** le texte `consigne fictive` n'apparaît dans aucun champ de l'événement
- **AND** `size_bytes` est un entier strictement positif

#### Scenario: Chaque type de l'ensemble
- **WHEN** treize lignes `attachment` portent chacune un type de l'ensemble
- **THEN** elles produisent treize événements `context.injected` `recognized`
- **AND** aucun n'est un message humain

#### Scenario: Types ajoutés sans reprise de valeur
- **WHEN** des lignes `attachment` de type `model`, `date`, `instructions`, `deferred_tools_delta` et `agent_listing_delta` portent des valeurs fictives (identifiant de modèle, date, noms d'outils, noms d'agents, texte d'instructions)
- **THEN** chacune produit un `context.injected` `recognized` dont le payload ne contient que `attachment_type`, `size_bytes`, `hook_name`, `hook_event` et `tool_use_id`
- **AND** aucune des valeurs fictives n'apparaît dans l'événement

#### Scenario: Valeur de hook non conforme
- **WHEN** `hookName` contient un saut de ligne ou dépasse 64 caractères
- **THEN** `hook_name` vaut `null` et l'événement reste `recognized`

## ADDED Requirements

### Requirement: Le type d'attachement silent_turn_reminder est écarté explicitement
Le système SHALL NOT reconnaître `silent_turn_reminder` comme contexte injecté : son sens n'étant pas établi, une ligne `attachment` de ce type SHALL rester `unknown` avec un événement `unknown.record` de motif `unsupported_attachment_type` et `source.discriminator = "silent_turn_reminder"`.

#### Scenario: Type écarté explicitement
- **WHEN** une ligne `attachment` porte `attachment: { type: "silent_turn_reminder" }`
- **THEN** elle est `unknown` avec le motif `unsupported_attachment_type` et `source.discriminator = "silent_turn_reminder"`
- **AND** aucun événement `context.injected` n'est produit
