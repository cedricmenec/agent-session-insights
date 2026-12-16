## ADDED Requirements

### Requirement: Les appels des outils de suivi de tâches reçoivent des métadonnées dérivées bornées
Le système SHALL ajouter à `observed_payload` d'un `tool.requested` dont `source.discriminator` (nom de l'outil) vaut `TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList` ou `TaskGet` une clé `tracking` de la forme `{ tool, ..., metadata_omitted }`, sans modifier `canonical_kind`, la corrélation, l'acteur, la confiance, `outcome`, la rétention ni le nombre d'événements. La clé `tracking` SHALL être absente pour tout autre outil. Les formes d'entrée sont **à confirmer sur traces réelles** ; la reconnaissance se fait par le nom de l'outil seul, et `input` SHALL rester repris intégralement dans `observed_payload.input`. Les valeurs textuelles issues de la trace SHALL n'être reprises que si elles sont conformes à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$`, sinon `null` avec le champ nommé dans `metadata_omitted` (`[]` par défaut). Le système SHALL ne lire ni ne reprendre aucun sujet, description, contenu d'item ou dépendance de tâche dans `tracking`. Les clés par outil SHALL être :
- `TodoWrite` : `item_count` (longueur de `input.todos` si tableau, sinon `null`) et `status_counts` (objet `{ statut: n }` des statuts conformes de `input.todos[].status`, au plus 10 statuts distincts, sinon `null` si `todos` n'est pas un tableau) ; les items dont le statut est absent, non conforme ou au-delà de dix statuts distincts SHALL être comptés dans `unclassified_items` ;
- `TaskUpdate` : `task_id` (`input.taskId`) et `declared_status` (`input.status`) ;
- `TaskGet` : `task_id` (`input.taskId`) ;
- `TaskCreate` et `TaskList` : aucune clé autre que `tool` et `metadata_omitted`.

L'événement SHALL être `partially_recognized` (et sa ligne aussi) lorsque `input` n'est pas un objet, lorsque `todos` n'est pas un tableau pour `TodoWrite`, ou lorsque `taskId` est absent ou non conforme pour `TaskUpdate` et `TaskGet` ; le champ concerné SHALL alors valoir `null` et figurer dans `metadata_omitted` (`input` si l'entrée n'est pas un objet). Un `status` absent d'un `TaskUpdate` SHALL donner `declared_status = null` sans lacune. `TaskCreate` et `TaskList` SHALL toujours être `recognized`.

#### Scenario: TodoWrite bien formé
- **WHEN** un `tool_use` `TodoWrite` porte `input: { todos: [{ status: "completed" }, { status: "pending" }, { status: "pending" }] }`
- **THEN** le `tool.requested` est `recognized` avec `tracking = { tool: "TodoWrite", item_count: 3, status_counts: { completed: 1, pending: 2 }, unclassified_items: 0, metadata_omitted: [] }`
- **AND** `observed_payload.input` conserve l'entrée complète

#### Scenario: Items sans statut exploitable
- **WHEN** un `TodoWrite` contient quatre items dont un sans `status`, un de `status` numérique et un de statut contenant un saut de ligne
- **THEN** `item_count = 4`, `unclassified_items = 3` et l'événement reste `recognized`

#### Scenario: Plus de dix statuts distincts
- **WHEN** un `TodoWrite` contient douze items de douze statuts conformes distincts
- **THEN** `status_counts` contient dix statuts et `unclassified_items = 2`

#### Scenario: TodoWrite de forme inattendue
- **WHEN** `input.todos` est une chaîne, ou `input` est un tableau
- **THEN** l'événement est `partially_recognized` avec `item_count = null`, `status_counts = null` et `metadata_omitted` contenant `todos` (ou `input`)
- **AND** la ligne est `partially_recognized` et `observed_payload.input` conserve la valeur brute

#### Scenario: TaskUpdate
- **WHEN** un `tool_use` `TaskUpdate` porte `input: { taskId: "fictive-1", status: "completed", subject: "FICTIF" }`
- **THEN** `tracking = { tool: "TaskUpdate", task_id: "fictive-1", declared_status: "completed", metadata_omitted: [] }`
- **AND** aucune clé de `tracking` ne contient `subject` ni sa valeur

#### Scenario: TaskUpdate sans identifiant
- **WHEN** `input.taskId` est absent
- **THEN** l'événement est `partially_recognized` avec `task_id = null` et `metadata_omitted = ["taskId"]`

#### Scenario: TaskCreate, TaskList et TaskGet
- **WHEN** la source contient un `TaskCreate`, un `TaskList` et un `TaskGet` de `taskId = "fictive-1"`
- **THEN** `TaskCreate` et `TaskList` sont `recognized` avec `tracking = { tool, metadata_omitted: [] }`
- **AND** `TaskGet` porte `task_id = "fictive-1"`
- **AND** aucun d'eux n'est compté comme une création de tâche autre que `TaskCreate`

#### Scenario: Autre outil
- **WHEN** un `tool_use` `Read` est normalisé
- **THEN** son `observed_payload` ne contient pas la clé `tracking`

#### Scenario: Corrélation et résultat inchangés
- **WHEN** un `TaskUpdate` est suivi de son `tool_result`
- **THEN** l'appel et le résultat sont appariés par `tool_use_id`, le résultat conserve son statut déclaré et aucun événement supplémentaire n'est produit

### Requirement: Aucun état ni changement de tâche n'est déduit
Le système SHALL ne produire aucun événement, compte ni champ dérivé qui exprime une transition d'état de tâche, un nombre de tâches terminées ou ouvertes à l'échelle de la session, un lien entre un `TaskCreate`, un `TaskUpdate` et un `TodoWrite`, ni l'approbation, la validation ou l'exécution d'une tâche. Un `status` repris dans `tracking` SHALL être un état **déclaré** par l'appel, jamais un état établi. Les attachements `plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status` et `todo_reminder` et les outils `EnterPlanMode` et `ExitPlanMode` SHALL rester non interprétés : les attachements restent `unknown` avec le motif `unsupported_attachment_type`, et les outils de plan restent des `tool.requested` sans `tracking`.

#### Scenario: Deux TodoWrite successifs
- **WHEN** un `TodoWrite` déclare trois items `pending` puis un second déclare les mêmes items `completed`
- **THEN** chaque événement porte sa propre répartition et aucun champ ne représente une transition ni un total

#### Scenario: Attachements de planification
- **WHEN** une ligne `attachment` porte `plan_mode`, `task_status` ou `todo_reminder`
- **THEN** elle reste `unknown` avec le motif `unsupported_attachment_type`

#### Scenario: Outils de plan
- **WHEN** un `tool_use` `ExitPlanMode` est normalisé
- **THEN** le `tool.requested` ne porte pas de `tracking` et aucun événement `interaction.plan_submitted` ni `interaction.plan_decision` n'est produit
