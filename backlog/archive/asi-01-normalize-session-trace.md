# ASI-01 | Normaliser une session

## Contexte

Le JSONL de Claude Code mélange messages, blocs d’outils et métadonnées propres au harnais.

## Intention

Transformer un transcript principal explicitement sélectionné en une trace canonique structurée. Commencer par les échanges humains et assistant, les appels et résultats d’outils, avec provenance, corrélation et événements non reconnus signalés.

## Signal de réussite

La CLI produit une trace lisible par programme à partir de la fixture ; les résultats d’outils ne deviennent pas des prompts humains et aucune ligne n’est ignorée silencieusement.

## Références

[Product Intent Brief](../../docs/product-intent-brief.md) · [Catalogue JSONL](../../docs/reference/claude-code-event-catalog.md) · [Fixture synthétique](../../fixtures/session-01-r.jsonl) · [Exemple cible de pack](../../examples/session-evidence-01-r.md)

## Livraison

Livré le 2026-12-15 : [change OpenSpec archivé](../../openspec/changes/archive/2026-12-15-asi-01-normalize-session-trace/).
