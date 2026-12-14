## Why

Backlog item **ASI-00** : le dépôt contient les documents et les commandes OpenSpec, mais pas de CLI exécutable. Il faut un socle local simple permettant de développer, exécuter et tester la CLI, afin qu'un contributeur puisse, à partir d'un clone, installer les dépendances, lancer `asi` et exécuter les tests. ASI-01 (normalisation d'une session) en dépend.

## What Changes

- Ajout d'un `package.json` (ESM, zéro dépendance, `engines` Node >= 20.19, champ `bin` exposant la commande `asi`, scripts `start` et `test`).
- Ajout d'un point d'entrée CLI minimal : `asi --help` et `asi --version`, qui indique qu'aucune commande d'analyse n'est encore disponible.
- Ajout de tests `node:test` : smoke test de la CLI et garde-fou vérifiant que la fixture `fixtures/session-01-r.jsonl` est du JSONL valide.
- Ajout de `openspec/config.yaml` (schéma `spec-driven`, contexte projet, règles par artefact).
- Mise à jour du README : prérequis applicatifs effectifs et commandes d'installation, de lancement et de test.
- Mise à jour de l'index du backlog : ASI-00 `En cours`, change associé.

**Hors périmètre** : lecture ou analyse du JSONL (ASI-01), modèle canonique, intégration continue, TypeScript, lint/format, parseur d'arguments tiers, gestion fine des commandes inconnues et de l'ergonomie CLI (ASI-10).

## Capabilities

### New Capabilities
- `cli-bootstrap`: socle exécutable de la CLI `asi` (aide, version), absence de dépendance d'exécution, tests exécutables et validité de la fixture JSONL synthétique.

### Modified Capabilities
<!-- Aucune : openspec/specs/ est vide. -->

## Impact

- Nouveaux fichiers : `package.json`, `src/cli.js`, `test/*.test.js`, `openspec/config.yaml`.
- Fichiers modifiés : `README.md`, `backlog/index.md`.
- Dépendances : aucune (Node.js >= 20.19 et npm uniquement).
- Aucun accès réseau, aucune lecture de trace réelle ; seule la fixture synthétique est utilisée.
