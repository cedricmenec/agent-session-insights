# ASI-15 | Étendre les types de contexte injecté reconnus

## Contexte

ASI-04 reconnaît huit types d’attachement comme contexte injecté (`context.injected`). Un export de session réelle a montré que d’autres types d’attachement, qui décrivent aussi ce que le harnais ajoute au contexte, restent classés `unsupported_attachment_type`. Leurs noms viennent de ce seul export : ni leur forme ni leur sens ne sont confirmés, et le catalogue ne les connaît pas tous.

Candidats observés, à confirmer en Explore : `instructions`, `date`, `model`, `deferred_tools_delta`, `agent_listing_delta`, `silent_turn_reminder`.

Autres types observés, déjà rattachés à d’autres items ou non classés : `command_permissions` et `auto_mode` (ASI-05), `skill_listing` et `invoked_skills` (ASI-06), `deferred_tools_record`, `prompt_snapshot`, `credential_org`, `remote_session_change`.

## Intention

Décider, sur la base de fixtures synthétiques dérivées des formes observées, quels types d’attachement supplémentaires relèvent du contexte injecté, et les reconnaître avec le même niveau de réserve qu’en ASI-04 : métadonnées bornées, contenu et chemins jamais repris.

## Signal de réussite

Les types retenus sont reconnus comme contextes injectés avec leur provenance et leurs limites, les autres restent signalés comme non interprétés, et aucune fixture committée ne contient de contenu de session réelle.

## Références

[Product Intent Brief](../docs/product-intent-brief.md) · [Catalogue JSONL](../docs/reference/claude-code-event-catalog.md) · [ASI-04 archivé](archive/asi-04-support-context-events.md)
