## Context

Le dépôt ne contient pas encore de code applicatif (ni `package.json`, ni `src/`, ni `test/`). ASI-00 vise un socle minimal : installer, lancer `asi`, tester. Environnement de référence : Node 24.12 / npm 11.6 en local ; le README annonce Node >= 20.19. Les garde-fous de AGENTS.md s'appliquent : local, lecture seule de la source, pas de LLM ni de réseau, seules des fixtures synthétiques versionnées.

## Goals / Non-Goals

**Goals:**
- Un clone permet `npm install`, `npm test` et l'exécution de `asi --help` / `asi --version`.
- Aucune dépendance d'exécution ni de développement.
- Un exemple de structure (`src/`, `test/`) que les items suivants étendent.

**Non-Goals:**
- Lire ou analyser un JSONL (ASI-01) ; la fixture n'est que vérifiée comme JSONL valide.
- Intégration continue, lint, formatage, TypeScript.
- Ergonomie CLI avancée et gestion des commandes inconnues (ASI-10).

## Decisions

- **JavaScript ESM pur (`"type": "module"`)** plutôt que TypeScript : pas d'étape de build ni de dépendance. Un typage pourra être introduit par un change dédié si ASI-01 le justifie.
- **`node:test` et `node:assert`** plutôt que Jest/Vitest : zéro dépendance, disponible dès Node 20. Script : `node --test` (découverte des fichiers `test/**/*.test.js`). Le comportement sera vérifié sous Node 20.19 en plus de la version locale.
- **Commande `asi`** déclarée via `bin` vers `src/cli.js` (shebang `#!/usr/bin/env node`). Elle reste utilisable par `node src/cli.js`, `npm start -- --help` ou `npm link`.
- **Analyse des arguments à la main** (`--help`, `--version`) plutôt que `node:util.parseArgs` ou une bibliothèque : seuls deux drapeaux existent, et la structure sera revue quand de vraies commandes arriveront.
- **Version lue depuis `package.json`** (une source de vérité) par lecture du fichier relatif au module ; pas de duplication.
- **Tests de la CLI par processus enfant** (`node:child_process`) pour valider les codes de sortie et les flux réels ; les tests ne touchent pas au réseau et ne lisent que la fixture synthétique.
- **Test de fixture** : lecture de `fixtures/session-01-r.jsonl`, `JSON.parse` de chaque ligne non vide, vérification qu'il s'agit d'un objet, erreur citant le numéro de ligne. Cela anticipe ASI-01 sans implémenter de parsing produit.
- **Pas de `package-lock.json` utile** : sans dépendance, `npm install` ne produit pas de verrou significatif. Il pourra être versionné s'il est généré.
- **Capability OpenSpec `cli-bootstrap`** : spécifie le comportement observable minimal et inaugure la convention de nommage.
- **`openspec/config.yaml`** : contexte court (contraintes de produit, stack, langue) et règles par artefact, sans recopier README ni backlog.

Compatibilité avec les garde-fous : aucun accès réseau, aucune écriture, aucune lecture de trace réelle, aucun LLM.

## Risks / Trade-offs

- [Parsing manuel des arguments à refondre ensuite] → Périmètre volontairement minimal ; refonte attendue avec ASI-01/ASI-10.
- [Comportement différent entre Node 20.19 et 24] → Exécuter la suite sous 20.19 avant de clore ; `engines` documente la contrainte.
- [Le bit exécutable et le shebang se comportent différemment sous Windows] → Les tests appellent `node src/cli.js` ; `bin` est exercé par npm.
- [Spec de bootstrap perçue comme sur-spécification] → Limitée à cinq exigences testables.
