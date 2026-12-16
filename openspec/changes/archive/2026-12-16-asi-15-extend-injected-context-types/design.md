## Context

ASI-04 a posé le mécanisme : une ligne `attachment` dont `attachment.type` appartient à `CONTEXT_ATTACHMENT_TYPES` (`src/normalize.js`) donne un `context.injected` aux métadonnées bornées ; tout autre type donne `unknown.record` (`unsupported_attachment_type`). Un export de session réelle a révélé d'autres types qui décrivent du contexte ajouté par le harnais. Leurs noms viennent de ce seul export ; leurs formes ne sont pas confirmées et le catalogue §2.4 ne les connaît pas tous (`instructions` y est absent).

ASI-15 est un changement de **périmètre** (quels types relèvent du contexte injecté), pas de mécanisme.

## Goals / Non-Goals

**Goals :**
- reconnaître comme `context.injected` les types qui relèvent clairement de « ce que le harnais ajoute au contexte du modèle » ;
- garder exactement la réserve d'ASI-04 (métadonnées bornées, jamais de contenu ni de chemin) ;
- laisser les autres types visibles comme non interprétés ;
- ne committer aucune donnée de session réelle.

**Non-Goals :** nouveau payload (compteurs, valeurs), types d'ASI-05/ASI-06, types marqués X au catalogue (`prompt_snapshot`, `credential_org`), `deferred_tools_record`, `remote_session_change`, nouvelle commande CLI, changement de `schema_version`.

## Decisions

### D1. Cinq types retenus
`instructions`, `date`, `model`, `deferred_tools_delta`, `agent_listing_delta` sont ajoutés à `CONTEXT_ATTACHMENT_TYPES` (13 types au total). Critère : le type décrit une information ajoutée au contexte, pas un état de contrôle, une décision ou une permission. `instructions` est proche de `nested_memory` ; les deux `*_delta` sont de la famille de `mcp_instructions_delta` ; `date` et `model` sont des informations d'environnement.

### D2. Payload uniforme, aucune valeur reprise
Les cinq types utilisent `normalizeContextAttachment` sans modification : `{ attachment_type, size_bytes, hook_name, hook_event, tool_use_id }`. Ni l'identifiant de modèle ni la date ne sont repris : ce sont des cas limites de la règle « contenu jamais repris », et la cohérence avec ASI-04 prime. Les `*_delta` ne portent pas de compteurs d'ajouts/retraits (noms d'outils et d'agents peuvent être sensibles ; un compteur élargirait le périmètre). Un item distinct pourra l'envisager si le besoin se confirme.

Alternative écartée : reprendre `model` et `date` par la regex bornée. Gain d'analyse réel mais rupture de l'uniformité du payload et de la règle de réserve.

### D3. `silent_turn_reminder` écarté explicitement
Absent du catalogue, sens inconnu : reconnaître un type sans signification établie serait une affirmation non étayée. Il reste `unknown.record` / `unsupported_attachment_type` avec `source.discriminator = "silent_turn_reminder"`, listé dans « Sous-types ». Le motif est noté au catalogue et couvert par un test (non-régression : il ne devient pas `context.injected`).

### D4. Pas de changement de rendu
`src/render-pack.js` rend `context.injected` de façon générique à partir de `attachment_type` ; les rubriques « Contexte et compaction » et « Sous-types » se construisent par agrégation. Aucun changement attendu ; à vérifier par test sur la fixture étendue. Si un libellé était codé en dur par type, il serait corrigé dans ce change.

### D5. Fixtures synthétiques
`fixtures/edge/context-events.jsonl` reçoit une ligne par nouveau type, avec contenus fictifs marqués (jamais de valeur issue de l'export réel) et une ligne `silent_turn_reminder` qui reste `unknown`. Les tests dépendant des comptes de la fixture sont mis à jour.

### D6. Documentation
Catalogue §2.4 : ligne « Implémenté (ASI-15) », ajout de `instructions` (absent) et note sur `silent_turn_reminder`. README : liste des types reconnus et mention de l'exclusion. Les types restent « à confirmer sur vos traces » ; la procédure de test sur session réelle est rappelée au README.

## Risks / Trade-offs

- [Formes non confirmées, source unique] → reconnaissance par discriminant seul ; aucune dépendance au contenu.
- [Un type reconnu à tort comme contexte alors qu'il est un signal de contrôle] → seuls les cinq types au sens le plus clair sont retenus ; `silent_turn_reminder` est écarté ; la liste reste une constante facile à réviser.
- [`model`/`date` moins utiles sans valeur] → assumé ; extension possible par un item dédié.
- [Tests dépendant des comptes de la fixture] → mise à jour ciblée.
