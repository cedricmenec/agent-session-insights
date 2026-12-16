## Why

Backlog item **ASI-02** : la trace canonique (ASI-01) convient au traitement programmatique, pas à la relecture. Il faut produire un **Session Evidence Pack** : un Markdown autonome et référencé qui permet à un humain ou à un agent de retrouver les demandes, les actions, la collaboration et la vérification observable, sans interprétation IA et sans accès au JSONL. Signal de réussite : le document peut être relu et ses preuves citées sans le JSONL ; la CLI signale les limites et omissions.

## What Changes

- Ajout de la commande `asi export <fichier>` : lit le transcript en lecture seule, le normalise (ASI-01) puis écrit l'Evidence Pack (Markdown, UTF-8) sur la sortie standard, ou dans le fichier désigné par `--output <fichier>` (refusé s'il désigne la source).
- Ajout d'un rendu pur `trace canonique → Markdown`, déterministe (aucun horodatage de génération).
- Références de preuve **`E01…En`** attribuées à chaque événement de la trace dans l'ordre physique, avec une **table de correspondance** vers l'identifiant d'événement et la ligne du JSONL (`E04` → `L4#0`).
- Chronologie des faits : une entrée par événement, avec contenu observé **repris intégralement, sans troncature** (la troncature est reportée à un item ultérieur), encadré comme donnée non fiable (fence dynamique, aucun contenu de trace dans les titres).
- Distinction observation / interprétation : confiance d'attribution visible lorsqu'elle n'est pas explicite ; statut d'un outil présenté comme « déclaré par l'outil », jamais comme vérifié.
- Section « Couverture et limites » **purement mécanique** : comptes, lignes inconnues ou malformées avec motif, blocs omis, raisonnement exclu, appels sans résultat, orphelins, ambiguïtés, dernière ligne incomplète, capacités non prises en charge. Aucune remarque éditoriale.
- Mise à jour de l'exemple cible `examples/session-evidence-01-r.md`, régénéré par la CLI : il remplace l'exemple préparé à la main et ses remarques éditoriales (ex. E16).
- **Modification** de `cli-bootstrap` : l'aide présente aussi `export`. Mise à jour du README et de `test/cli.test.js`.
- Mise à jour de l'index du backlog : ASI-02 `En cours`, change associé.

**Hors périmètre** :
- toute troncature, limite de taille ou option `--max-chars` (item ultérieur) ;
- protection ou masquage de contenus sensibles (ASI-11) ;
- remarques interprétatives (ce qui n'a pas été fait, cohérence annonce/action), rétrospective, recommandations (ASI-13, ASI-14) ;
- nouveaux événements reconnus : contexte, permissions, skills, planification, délégation, métriques (ASI-04 à ASI-09) ;
- bilan de couverture détaillé par discriminant (ASI-03) ;
- accepter une trace JSON en entrée, plusieurs sources, découverte de sessions (ASI-12), ergonomie CLI générale (ASI-10) ;
- modification du contrat de la trace canonique ou de `asi normalize`.

## Capabilities

### New Capabilities
- `session-evidence-pack`: format et règles de rendu du pack (structure, références `E` et correspondance, contenu intégral, encadrement du contenu non fiable, distinction faits/interprétation, section limites mécanique, déterminisme).
- `export-command`: commande `asi export` (entrées, sortie standard ou `--output`, codes de sortie, lecture seule de la source).

### Modified Capabilities
- `cli-bootstrap`: l'aide SHALL aussi présenter la commande `export`.

## Impact

- Nouveaux fichiers : `src/render-pack.js`, `test/render-pack.test.js`, `test/export.test.js`.
- Fichiers modifiés : `src/cli.js` (routage `export`, factorisation de la gestion de `--output`), `test/cli.test.js`, `README.md`, `examples/session-evidence-01-r.md`, `backlog/index.md`.
- Dépendances : aucune.
- Garde-fous : local, source en lecture seule, sans LLM ni réseau. Le pack contient les contenus du transcript en clair et intégraux ; il est local et sa protection relève d'ASI-11. Le contenu est traité comme donnée, jamais comme instruction.
