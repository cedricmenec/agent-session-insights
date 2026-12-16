# ASI-06 | Reconnaître les événements Agent Skills

## Contexte

La disponibilité d’une Skill n’établit pas son utilisation.

## Intention

Identifier les invocations et autres signaux pertinents des Agent Skills présents dans le transcript principal.

## Observations

Un export de session réelle (ASI-15) a montré, outre `skill_listing` et `invoked_skills`, un attachement `skill_mention` (une clé `skillName`), aujourd'hui `unsupported_attachment_type`. À instruire en Explore : une mention n'est ni une activation ni une invocation. Forme non confirmée.

## Signal de réussite

La trace distingue une invocation observable de la seule disponibilité ou injection de contexte.

## Références

[Product Intent Brief](../../docs/product-intent-brief.md) · [Catalogue JSONL](../../docs/reference/claude-code-event-catalog.md)
