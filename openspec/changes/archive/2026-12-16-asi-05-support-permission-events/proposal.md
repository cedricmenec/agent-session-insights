## Why

Backlog item **ASI-05** : les permissions et leurs états sont des signaux utiles pour comprendre les contraintes d'une session. Aujourd'hui, `permission-mode` est catalogué mais non pris en charge (`unknown.record`, motif `not_supported_yet`) et l'attachement `command_permissions` est un `unknown.record` (`unsupported_attachment_type`). Le pack déclare les permissions « non extraites ».

Intention : rendre visibles les états, décisions ou refus de permission réellement enregistrés. Signal de réussite : un lecteur distingue une décision observée d'une origine humaine ou automatique non établie.

Après exploration, le périmètre est limité à ce que le catalogue établit : un **mode déclaré** et des **métadonnées de règles de commande**. Aucune fixture ni source ne prouve qu'une demande ou une décision de permission soit enregistrée sous forme structurée ; les refus d'outil semblent n'apparaître que comme texte libre de `tool_result`, dont déduire une décision humaine serait une interprétation non fondée.

## What Changes

- **Mode de permission** (trace canonique) : un enregistrement racine `permission-mode` devient un événement `permission.mode_observed` (acteur `harness`, confiance `explicit`, rétention `metadata_only`). La valeur du mode est reprise telle quelle uniquement si elle est une valeur courte et sûre (pas d'ensemble fermé de valeurs, aucune interprétation) ; sinon la ligne est `partially_recognized` avec `permission_mode = null` et `metadata_omitted`. Le mode est un état déclaré à un instant, jamais une décision sur un outil ni une origine humaine.
- **Champ `permissionMode` sur les lignes `user`** : constaté sur une session réelle (une ligne `user` sur 21 porte `permissionMode: "auto"`, alors qu'aucun enregistrement racine `permission-mode` n'y figure). Une ligne `user` dont `permissionMode` est présent produit, en plus de ses événements de bloc, un événement `permission.mode_observed` (même règles de valeur que ci-dessus, `source.discriminator = "permissionMode"`). Le champ n'est lu que sur `user`.
- **Règles de commande** : un `attachment` de type `command_permissions` devient un événement `permission.rules_observed` en `metadata_only` (type, taille, nombre de règles autorisées s'il est un tableau). **Ni noms de règles ni motifs ne sont repris** (ils peuvent contenir des commandes ou des chemins : ASI-11). Aucune décision n'est présumée.
- **Pas de décision** : aucun `permission.requested` ni `permission.decided` n'est produit. Les refus restent des `tool.result` avec leur statut déclaré, sans attribution.
- **Couverture** : `permission-mode` sort de `CATALOGUED_UNSUPPORTED_TYPES` (reste catalogué) ; `command_permissions` apparaît dans `coverage.subtypes`. `schema_version` reste `1` (ajouts non destructifs).
- **Pack** : libellés des deux kinds ; rubrique « Permissions » dans « Couverture et limites » (modes observés par ligne, règles observées, limites explicites : un mode n'est pas une décision, aucun changement de mode n'est déduit, aucune demande ni décision n'est extraite, refus de permission ≠ refus de hook ≠ refus du modèle) ; la mention « permissions non extraites » est remplacée par une mention partielle (« demandes et décisions de permission non extraites »).
- **Documentation** (tâche dédiée) : `README.md`, statut d'implémentation ASI-05 dans le catalogue d'événements, exemple `examples/session-evidence-01-r.md` régénéré, `backlog/index.md` et archivage de l'item selon les règles.
- Fixtures synthétiques et tests.

**Hors périmètre** :
- `permission.requested` et `permission.decided` ; détection de refus ou d'interruption dans les `tool_result` (texte libre) ; attribution humaine ou automatique d'une décision ;
- dérivation d'un **changement** de mode entre deux enregistrements (différée : exigerait un événement dérivé avec `evidence_basis = derived`) ;
- interprétation du mode `plan` ou de tout autre mode comme événement de planification (ASI-07) ;
- distinction des refus de hook (`hook_blocking_error`) et refus du modèle (`stop_reason = refusal`) : ils restent non extraits ici, mais le pack précise qu'ils ne sont pas des refus de permission ;
- `auto_mode` (attachement de drapeaux booléens observé sur trace réelle) : il reste `unknown` (`unsupported_attachment_type`) et visible dans « Sous-types » ; sa sémantique n'est pas établie et ne prouve ni décision ni origine (item ultérieur si le besoin se confirme) ;
- champ `permissionMode` sur `assistant` ou ailleurs que sur `user` ;
- type racine `mode` (sémantique dépendante du payload, à ne pas confondre avec `permission-mode`) ;
- reproduction de noms de règles, motifs ou chemins (ASI-11) ; nouvelle commande ou option CLI.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `session-trace-normalization`: reconnaissance de `permission.mode_observed` (type racine `permission-mode` et champ `permissionMode` des lignes `user`) et de `permission.rules_observed` (attachement `command_permissions`) ; `permission-mode` n'est plus « pas encore pris en charge » ; aucune demande ni décision produite.
- `session-evidence-pack`: libellés et rendu des deux kinds ; rubrique « Permissions » avec limites ; capacités non extraites ajustées.

## Impact

- Fichiers modifiés : `src/normalize.js`, `src/render-pack.js`, `test/normalize.test.js`, `test/render-pack.test.js` (tests utilisant `permission-mode` ou `command_permissions` comme exemples de non pris en charge, le cas échéant), `examples/session-evidence-01-r.md`, `README.md`, `docs/reference/claude-code-event-catalog.md`, `backlog/index.md`, `backlog/archive/` à l'archivage.
- Fixtures : `fixtures/edge/permission-events.jsonl` (modes bien formés, valeur atypique, mode absent, `command_permissions` avec règles fictives, refus d'outil en `tool_result` non interprété).
- Dépendances : aucune.
- Garde-fous : local, déterministe, lecture seule, sans LLM ni réseau ; valeurs issues de la trace bornées ; aucun nom de règle repris ; un mode déclaré n'établit ni décision ni origine. Les formes de `permission-mode` et `command_permissions` viennent de sources communautaires non confirmées sur trace réelle : la reconnaissance repose sur le discriminant seul, les métadonnées sont facultatives.
