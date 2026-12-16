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

**État du projet :** la commande `asi normalize` produit la trace canonique d’un transcript JSONL (ASI-01) et la commande `asi export` produit le Session Evidence Pack (ASI-02). La compaction et l’injection de contexte sont reconnues (ASI-04), ainsi que le mode de permission déclaré et les règles de commande observées (ASI-05) et les signaux d’Agent Skills (ASI-06), ainsi que les appels de suivi de tâches (ASI-07). Consulter le [backlog actif](backlog/index.md) et les spécifications OpenSpec pour suivre les capacités livrées.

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
- **Contexte injecté** (`attachment` de type `hook_additional_context`, `nested_memory`, `file`, `compact_file_reference`, `edited_text_file`, `mcp_instructions_delta`, `session_context`, `environment`, `instructions`, `date`, `model`, `deferred_tools_delta`, `agent_listing_delta` ou `skill_listing` → `context.injected`) : type, taille, pour un hook son nom et son événement, et pour `skill_listing` le nombre de skills rapporté. **Le contenu, les chemins et les valeurs (modèle, date, noms d’outils, d’agents ou de skills) ne sont jamais repris.** Une injection prouve que le harnais a ajouté le contexte, pas que l’agent l’a lu.

Le type `silent_turn_reminder` est volontairement non interprété (son sens n’est pas établi). Les autres sous-types `system` et `attachment` restent « non interprétés » et sont listés dans la rubrique « Sous-types (système, attachement) », avec le motif (`unsupported_subtype`, `unsupported_attachment_type`, …). Les formes de ces enregistrements viennent de sources communautaires : elles sont à confirmer sur vos traces, et un type nouveau y apparaît tel quel plutôt que d’être ignoré.

Pour essayer sur une session réelle (de test, sans donnée sensible ; le transcript se trouve sous `~/.claude/projects/<projet>/<session>.jsonl`) : lancer `/compact` pour une frontière et un résumé ; mentionner un fichier avec `@chemin` (attachement `file`) ; configurer un hook `UserPromptSubmit` dont la commande écrit du texte sur la sortie standard (`hook_additional_context`) ; placer un `CLAUDE.md` dans un sous-dossier puis y faire lire un fichier (`nested_memory`) ; modifier hors de la session un fichier déjà lu (`edited_text_file`). Puis lancer `asi export` sur le transcript et lire « Contexte et compaction » et « Sous-types ».

#### Permissions

La rubrique « Permissions » de la section « Couverture et limites » distingue ce qui est observé de ce qui ne l'est pas :

- **Mode de permission déclaré** (`permission.mode_observed`) : valeur de `permissionMode`, portée par un enregistrement racine `permission-mode` ou par une ligne `user`, reprise telle quelle si elle est courte et sûre, sinon la ligne est « partiellement reconnue ». C'est un état déclaré à un instant : ni une décision sur un outil, ni une action humaine. Aucun changement de mode n'est déduit entre deux enregistrements, et un mode `plan` n'est pas interprété comme de la planification ;
- **Règles de commande observées** (`attachment` `command_permissions` → `permission.rules_observed`) : taille et nombre de règles autorisées ; **les règles elles-mêmes ne sont jamais reprises** ;
- **Non extraits** : les demandes et décisions de permission (aucune forme structurée n'est établie) ; un refus d'outil reste un résultat d'outil avec son statut déclaré, sans attribution humaine ou automatique ; refus de permission, refus de hook et refus du modèle ne sont pas distingués. L'attachement `auto_mode` reste « non interprété ».

Pour essayer sur une session réelle (de test, sans donnée sensible) : changer de mode de permission en cours de session (par exemple le mode plan ou le mode automatique), configurer des règles d'autorisation de commandes, puis lancer `asi export` sur le transcript et lire « Permissions » et « Sous-types ». Les formes de ces enregistrements viennent de sources communautaires et d'observations locales : à confirmer sur vos traces.

#### Skills

La rubrique « Skills » de la section « Couverture et limites » sépare cinq familles de signaux, sans jamais les additionner :

- **Inventaire** (`attachment` `skill_listing` → `context.injected`) : taille et nombre de skills rapporté ; **ni noms, ni empreintes, ni contenu**. Une skill listée est disponible, pas utilisée. Plusieurs inventaires dans une session ne sont pas plusieurs disponibilités : un inventaire est ré-injecté après une compaction, et son drapeau `isInitial` n’est pas repris ;
- **Mention** (`attachment` `skill_mention` → `skill.mentioned`) : nom de la skill, repris s’il est court et sûr. Sur les sessions observées, la mention suit un texte humain qui cite le nom d’une skill ; ce n’est ni une activation ni une invocation, et aucun lien n’est déduit avec l’appel qui suit ;
- **Invocation par l’outil** (appel de l’outil `Skill`, qui reste un `tool.requested`) : l’indication « Skill invoquée par l’outil » reprend `input.skill`. Le résultat (« Launching skill ») est le statut déclaré par l’outil et n’établit pas que la skill a été suivie ;
- **Slash command humaine** (texte `user` de provenance humaine explicite commençant par les balises `<command-message>` et `<command-name>`, qui reste un `interaction.human_message`) : nom de la commande et présence d’arguments. C’est un repérage **dérivé** des balises, ancré en début de texte (la seule exception à l’absence de recherche de balises) ; la nature de la commande (skill, commande personnalisée ou intégrée comme `/clear`) n’est pas établie, et l’attribution à l’humain n’est pas modifiée ;
- **État des skills invoquées** (`attachment` `invoked_skills` → `skill.state_observed`) : nombre et noms (50 au plus), jamais `path` ni `content`. Observé une fois, dans la rafale de ré-injection qui suit une compaction : c’est un état rapporté par le harnais, pas un appel.

**Limites :** aucun lien n’est déduit entre inventaire, mention, invocation, slash command et message portant le corps de la skill ; ce message (`isMeta`) reste un message synthétique repris intégralement, avec les arguments déjà présents dans l’appel (la rétention du corps des skills relève d’un item ultérieur, voir ASI-11). Les skills dynamiques (`dynamic_skill`) et les outils `ListSkills`, `SearchSkills`, `SuggestSkills` et `propose_skills` ne sont pas extraits. **Les noms de skills sont repris en clair** : ils peuvent révéler des skills privées.

Pour essayer sur une session réelle (de test, sans donnée sensible) : lancer une slash command de skill en début de message (`/ma-skill`), citer `/ma-skill` au milieu d’une phrase (mention), demander à l’agent d’invoquer une skill (outil `Skill`), puis lancer `/compact` pour voir un état des skills invoquées. Lancer `asi export` sur le transcript et lire « Skills » et « Sous-types ». Les formes viennent d’observations locales peu nombreuses (mention ×3, état ×1) : à confirmer sur vos traces.

#### Planification

Les appels des outils de suivi de tâches `TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList` et `TaskGet` restent des `tool.requested` appariés à leur `tool.result` ; ils reçoivent en plus des **métadonnées dérivées** (`observed_payload.tracking`), qui alimentent l’indication « Suivi de tâches » de la chronologie et la rubrique « Planification » du bilan :

- `TodoWrite` : nombre d’items et répartition par statut **déclaré** (dix statuts distincts au plus ; les items sans statut exploitable sont comptés « non classés ») ;
- `TaskUpdate` et `TaskGet` : identifiant de tâche ; `TaskUpdate` : statut déclaré s’il est présent ;
- `TaskCreate` et `TaskList` : la seule présence de l’appel (un `TaskList` ou un `TaskGet` est une consultation, jamais une création).

**Ce que cela établit :** l’agent a demandé ce suivi, avec ces états. **Ce que cela n’établit pas :** un statut `completed` se lit « déclarée terminée », pas validée ni vérifiée, et ne prouve pas l’exécution ni la validation de la mission. Chaque `TodoWrite` redéclare la liste : les répartitions ne sont jamais additionnées et aucune transition d’état n’est déduite entre deux appels ni entre `TaskCreate`, `TaskUpdate` et `TodoWrite`. Une forme inattendue (champ absent, entrée qui n’est pas un objet) rend l’événement « partiellement reconnu » et apparaît dans « Types de blocs à traiter ».

**Limites :** aucun sujet, description ni texte d’item n’est repris dans la couche dérivée, mais **l’entrée brute de l’appel reste reprise intégralement dans la chronologie** comme pour tout outil (sujets de tâches compris ; la rétention relève d’ASI-11). Les plans (`EnterPlanMode`, `ExitPlanMode`), leur approbation et les attachements `plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status` et `todo_reminder` ne sont pas extraits : les attachements restent « non reconnus » dans « Sous-types », et aucune décision sur un plan n’est déduite. Les noms de champs (`todos`, `status`, `taskId`) sont une hypothèse issue de la documentation des outils, **non confirmée sur trace réelle**.

Pour essayer sur une session réelle (de test, sans donnée sensible) : demander à l’agent de créer puis de mettre à jour une liste de tâches (`TodoWrite`, ou `TaskCreate` et `TaskUpdate` selon la version), puis lancer `asi export` sur le transcript et lire « Planification », « Types de blocs à traiter » et « Sous-types ». Un appel marqué « forme non reconnue » signale que la forme réelle diffère de l’hypothèse : la signaler pour ajuster le catalogue.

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
