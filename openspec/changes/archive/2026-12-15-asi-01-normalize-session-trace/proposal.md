## Why

Backlog item **ASI-01** : le JSONL de Claude Code mélange messages, blocs d'outils et métadonnées du harnais. Il faut transformer un transcript principal explicitement sélectionné en une **trace canonique** lisible par programme, avec provenance, corrélation appel/résultat et signalement des lignes non reconnues. C'est le socle de ASI-02 (Evidence Pack) et des items d'enrichissement ASI-03 à ASI-09. Le signal de réussite : la CLI produit une trace à partir de la fixture, les résultats d'outils ne deviennent pas des prompts humains et aucune ligne n'est ignorée silencieusement.

## What Changes

- Ajout de la commande `asi normalize <fichier>` : lit le JSONL en lecture seule et écrit la trace canonique (un document JSON) sur la sortie standard, ou dans un fichier avec `--output <fichier>` (refusé s'il désigne la source).
- Ajout d'un modèle de trace : `schema_version`, `source` (alias de fichier = nom de base, taille, SHA-256), `coverage`, `events[]`. Sortie déterministe (pas d'horodatage de génération, identifiants d'événements positionnels).
- Normalisation des échanges humains et assistant, des appels d'outils (`tool_use`) et de leurs résultats (`tool_result`), un événement par bloc de contenu, avec localisateur `ligne#bloc` et conservation des noms bruts.
- Attribution de l'acteur avec niveau de confiance (`explicit` / `heuristic` / `unknown`) : un `tool_result` n'est jamais un message humain ; `isMeta` et `origin` non humain donnent un message synthétique ou externe.
- Appariement appel/résultat par `tool_use_id` uniquement ; orphelins et doublons déclarés ; appel sans résultat `pending`.
- Disposition explicite de chaque ligne non vide (reconnue complète, partielle, inconnue, exclue volontairement, malformée) et contrôle de conservation des comptes. Les types catalogués mais non pris en charge ici sont `unknown` avec la raison `not_supported_yet` ; les blocs `thinking` sont exclus et comptés sans dégrader leur ligne.
- Ajout de fixtures synthétiques de cas limites (`fixtures/edge/`) et de tests.
- **Modification** de `cli-bootstrap` : l'aide ne dit plus qu'aucune commande d'analyse n'existe ; le README et `test/cli.test.js` sont mis à jour.
- Mise à jour de l'index du backlog : ASI-01 `En cours`, change associé.

**Hors périmètre** :
- rendu Markdown et identifiants de rendu E001 (ASI-02) ;
- bilan de couverture détaillé par discriminant et conséquences (ASI-03) ;
- événements de contexte, permissions, skills, planification, délégation (ASI-04 à ASI-08), y compris la détection par balises textuelles des commandes locales ;
- métriques de session (ASI-09), protection et troncature des contenus sensibles (ASI-11) ;
- reconstruction causale du graphe `parentUuid`, lecture de fichiers annexes ou de sous-agents, découverte de sessions (ASI-12) ;
- ergonomie CLI générale et gestion fine des commandes inconnues (ASI-10).

## Capabilities

### New Capabilities
- `session-trace-normalization`: modèle de trace canonique et règles de normalisation d'un transcript JSONL (événements, acteurs, appariement des outils, dispositions de lignes, conservation, déterminisme).
- `normalize-command`: commande `asi normalize` (entrées, sorties, `--output`, codes de sortie, lecture seule de la source).

### Modified Capabilities
- `cli-bootstrap`: l'exigence sur l'aide change, car elle ne doit plus affirmer qu'aucune commande d'analyse n'est disponible et doit présenter `normalize`.

## Impact

- Nouveaux fichiers : `src/read-jsonl.js`, `src/normalize.js`, `fixtures/edge/*.jsonl`, `test/*.test.js`.
- Fichiers modifiés : `src/cli.js` (routage minimal), `test/cli.test.js`, `README.md`, `backlog/index.md`.
- Dépendances : aucune (`node:fs`, `node:crypto`, `node:path`).
- Garde-fous : local, source en lecture seule, sans LLM ni réseau. Le contenu de trace est traité comme donnée, jamais exécuté. La trace produite contient les contenus en clair (`retention: full`) ; elle est locale et sa protection relève d'ASI-11.
