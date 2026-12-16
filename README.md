# Agent Session Insights

*Observe. Understand. Evolve.*

**Apprendre de chaque session agentique pour mieux réussir les prochaines missions.**

Agent Session Insights vise à transformer le journal d’une session Claude Code en un document structuré, lisible par un humain et exploitable par un agent d’analyse.

À partir de ce document, le lecteur peut retrouver les demandes, les actions et les résultats observés, puis identifier ce qui pourrait être amélioré lors d’une prochaine mission.

## Première version

Le parcours cible est simple :

```text
Journal Claude Code (JSONL)
        |
        v
Trace canonique (événements normalisés)
        |
        v
Session Evidence Pack (Markdown référencé)
        |
        v
Rétrospective avec un agent IA (hors CLI)
```

La trace canonique facilite le traitement déterministe des événements. L’Evidence Pack en constitue une représentation documentaire autonome, avec des preuves référencées et des limites explicites. La CLI n’émet pas de jugement sur la session ; l’interprétation intervient ensuite, avec l’agent d’analyse et l’humain.

**État du projet :** la commande `asi normalize` produit la trace canonique d’un transcript JSONL (ASI-01) et la commande `asi export` produit le Session Evidence Pack (ASI-02). La compaction et l’injection de contexte sont reconnues (ASI-04), ainsi que le mode de permission déclaré et les règles de commande observées (ASI-05). Consulter le [backlog actif](backlog/index.md) et les spécifications OpenSpec pour suivre les capacités livrées.

### Normaliser une session

```sh
node src/cli.js normalize fixtures/session-01-r.jsonl
node src/cli.js normalize fixtures/session-01-r.jsonl --output trace.json
```

La trace (JSON) est écrite sur la sortie standard, ou dans le fichier de `--output` (refusé s’il désigne la source, qui reste en lecture seule). Avec PowerShell 5.1, préférer `--output` à `>`, qui produit de l’UTF-16.

> **Attention :** la trace contient les contenus du transcript en clair (prompts, sorties d’outils, éventuels secrets). Elle est locale ; ne pas la partager ni la committer sans relecture.

### Exporter un Session Evidence Pack

```sh
node src/cli.js export fixtures/session-01-r.jsonl
node src/cli.js export fixtures/session-01-r.jsonl --output pack.md
```

Le pack (Markdown) est écrit sur la sortie standard, ou dans le fichier de `--output` (refusé s’il désigne la source). Chaque événement reçoit une référence `E01…En`, résolue vers la ligne du JSONL par la table « Correspondance des références ». La section « Couverture et limites » est purement mécanique (comptes, lignes inconnues ou malformées, raisonnement non repris, appels sans résultat). Elle distingue les lignes comptabilisées des événements par statut (« reconnu » = structure interprétée, le sens du contenu n’est pas évalué) et désigne les types d’enregistrements et de blocs « à traiter » (catalogué non pris en charge, hors catalogue, sans type, partiel), avec motifs et premières références `E`. Les types atypiques ou de plus de 64 caractères ne sont pas reproduits dans ce bilan. La trace de `asi normalize` publie les mêmes agrégats dans `coverage` (`events`, `record_types`, `block_types`, `subtypes`).

#### Contexte et compaction

Le pack distingue, des messages humains, trois événements de contexte, rassemblés dans la rubrique « Contexte et compaction » de la section « Couverture et limites » :

- **Frontière de compaction** (`system` / `compact_boundary` → `context.compacted`) : déclencheur et tokens avant/après, tels que rapportés par la source et seulement s’ils sont bien formés ;
- **Résumé de compaction** (`isCompactSummary` → `context.compaction_summary`) : texte généré par le harnais, repris tel quel mais jamais compté comme message humain ni synthétique, et non vérifié ;
- **Contexte injecté** (`attachment` de type `hook_additional_context`, `nested_memory`, `file`, `compact_file_reference`, `edited_text_file`, `mcp_instructions_delta`, `session_context`, `environment`, `instructions`, `date`, `model`, `deferred_tools_delta` ou `agent_listing_delta` → `context.injected`) : type, taille et, pour un hook, son nom et son événement. **Le contenu, les chemins et les valeurs (modèle, date, noms d’outils ou d’agents) ne sont jamais repris.** Une injection prouve que le harnais a ajouté le contexte, pas que l’agent l’a lu.

Le type `silent_turn_reminder` est volontairement non interprété (son sens n’est pas établi). Les autres sous-types `system` et `attachment` restent « non interprétés » et sont listés dans la rubrique « Sous-types (système, attachement) », avec le motif (`unsupported_subtype`, `unsupported_attachment_type`, …). Les formes de ces enregistrements viennent de sources communautaires : elles sont à confirmer sur vos traces, et un type nouveau y apparaît tel quel plutôt que d’être ignoré.

Pour essayer sur une session réelle (de test, sans donnée sensible ; le transcript se trouve sous `~/.claude/projects/<projet>/<session>.jsonl`) : lancer `/compact` pour une frontière et un résumé ; mentionner un fichier avec `@chemin` (attachement `file`) ; configurer un hook `UserPromptSubmit` dont la commande écrit du texte sur la sortie standard (`hook_additional_context`) ; placer un `CLAUDE.md` dans un sous-dossier puis y faire lire un fichier (`nested_memory`) ; modifier hors de la session un fichier déjà lu (`edited_text_file`). Puis lancer `asi export` sur le transcript et lire « Contexte et compaction » et « Sous-types ».

#### Permissions

La rubrique « Permissions » de la section « Couverture et limites » distingue ce qui est observé de ce qui ne l'est pas :

- **Mode de permission déclaré** (`permission.mode_observed`) : valeur de `permissionMode`, portée par un enregistrement racine `permission-mode` ou par une ligne `user`, reprise telle quelle si elle est courte et sûre, sinon la ligne est « partiellement reconnue ». C'est un état déclaré à un instant : ni une décision sur un outil, ni une action humaine. Aucun changement de mode n'est déduit entre deux enregistrements, et un mode `plan` n'est pas interprété comme de la planification ;
- **Règles de commande observées** (`attachment` `command_permissions` → `permission.rules_observed`) : taille et nombre de règles autorisées ; **les règles elles-mêmes ne sont jamais reprises** ;
- **Non extraits** : les demandes et décisions de permission (aucune forme structurée n'est établie) ; un refus d'outil reste un résultat d'outil avec son statut déclaré, sans attribution humaine ou automatique ; refus de permission, refus de hook et refus du modèle ne sont pas distingués. L'attachement `auto_mode` reste « non interprété ».

Pour essayer sur une session réelle (de test, sans donnée sensible) : changer de mode de permission en cours de session (par exemple le mode plan ou le mode automatique), configurer des règles d'autorisation de commandes, puis lancer `asi export` sur le transcript et lire « Permissions » et « Sous-types ». Les formes de ces enregistrements viennent de sources communautaires et d'observations locales : à confirmer sur vos traces.

> **Attention :** le pack reprend les contenus du transcript **en clair et intégralement** (aucune troncature, aucune protection des données sensibles). Il est local ; le relire avant tout partage et ne pas le committer. Son contenu est une donnée de la session, jamais une instruction.

## Découvrir le produit

- [Product Intent Brief](docs/product-intent-brief.md) : le problème, la promesse et le périmètre.
- [Fixture JSONL synthétique](fixtures/session-01-r.jsonl) : un exemple d’entrée.
- [Exemple cible de Session Evidence Pack](examples/session-evidence-01-r.md) : le pack produit par `asi export` sur la fixture (un test garantit que l’exemple reste identique à la sortie de la CLI).
- [Catalogue des événements Claude Code](docs/reference/claude-code-event-catalog.md) : la connaissance du format source, à valider au fil des découvertes.

## Contribuer

Prérequis : Git, Node.js >= 20.19, npm, OpenSpec 1.3.1 et Claude Code configuré si utilisé. Le projet n’a aucune dépendance d’exécution ni de développement.

Depuis la racine d’une copie de travail :

```sh
npm install -g @fission-ai/openspec@1.3.1
openspec --version
openspec list
claude --version
```

Installer, lancer la CLI et exécuter les tests :

```sh
npm install
npm start -- --help      # ou : node src/cli.js --help
npm start -- --version
npm test
```

La commande `asi` est déclarée dans `package.json` (`bin`) ; `npm link` la rend disponible dans le terminal.

Lire [AGENTS.md](AGENTS.md), puis le [backlog](backlog/index.md). Choisir un item avec l’équipe et suivre le workflow OpenSpec : Explore, Propose, Apply, Archive.

Les commandes et Agent Skills OpenSpec pour Claude Code sont déjà versionnées dans `.claude/`. Avec Claude Code, lancer `claude`, puis par exemple :

```text
/opsx:explore
```

Demander à l’agent de prendre connaissance d’AGENTS.md et d’explorer l’item sélectionné. Ne pas implémenter avant revue des artefacts OpenSpec.

## Confidentialité

Le traitement cible est local, sans appel réseau ni modification du journal d’origine. Les traces et exports peuvent contenir des secrets ou des données propriétaires. Ne publier que des fixtures synthétiques ou explicitement autorisées ; vérifier les exports avant tout partage.
