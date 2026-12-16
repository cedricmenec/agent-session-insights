## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-07 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-07-support-planning-events`

## 2. Fixtures synthétiques

- [x] 2.1 Créer `fixtures/edge/planning-events.jsonl` (contenus fictifs marqués, jamais de trace réelle) : `TodoWrite` (bien formé avec trois statuts, items sans statut ou de statut non conforme, douze statuts distincts, `todos` en chaîne, `input` en tableau, deux appels successifs de répartitions différentes) ; `TaskCreate` ; `TaskUpdate` (avec et sans `taskId`, avec et sans `status`, avec un `subject` fictif) ; `TaskGet` ; `TaskList` ; sept appels de suivi au total pour la limite de cinq références ; chaque appel suivi de son `tool_result` ; un `ExitPlanMode` avec résultat ; des attachements `plan_mode`, `task_status` et `todo_reminder` ; un appel `Read` ordinaire
- [x] 2.2 Vérifier que `test/fixtures.test.js` couvre automatiquement la nouvelle fixture (invariants, absence d'erreur)

## 3. Normalisation (`src/normalize.js`)

- [x] 3.1 Ajouter le calcul de `observed_payload.tracking` sur le `tool.requested` des cinq outils de suivi (`TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`), clé absente pour tout autre outil, sans modifier `canonical_kind`, corrélation, acteur, confiance, `outcome`, rétention ni nombre d'événements
- [x] 3.2 `TodoWrite` : `item_count`, `status_counts` (statuts conformes, dix distincts au plus), `unclassified_items` ; `TaskUpdate` : `task_id`, `declared_status` ; `TaskGet` : `task_id` ; `TaskCreate` et `TaskList` : `tool` et `metadata_omitted` seulement ; valeurs via `safeValue`, jamais de sujet, description, contenu d'item ni dépendance
- [x] 3.3 Statut `partially_recognized` (événement et ligne) et `metadata_omitted` pour `input` non objet, `todos` non tableau, `taskId` absent ou non conforme ; `declared_status` absent sans lacune ; `TaskCreate` et `TaskList` toujours `recognized`
- [x] 3.4 Vérifier que `input` reste repris intégralement, que `coverage` et les invariants lignes/blocs restent cohérents, que `schema_version` reste `1`, qu'aucun état, transition ni lien entre appels n'est produit et que `plan_mode`, `task_status`, `todo_reminder`, `EnterPlanMode` et `ExitPlanMode` restent non interprétés

## 4. Rendu (`src/render-pack.js`)

- [x] 4.1 Indication « Suivi de tâches : … » sur le `tool.requested` concerné (outil, compte et répartition, tâche et statut déclaré, « non classés », « (forme non reconnue) »), valeurs en code en ligne protégé, contenu intégral inchangé, aucun libellé affirmant « terminée » ou « validée »
- [x] 4.2 Compte « Appels de suivi de tâches » dans « Événements » et rubrique « Planification » après « Skills » : nombre et au plus cinq références `E` (+N autres), ventilation par outil, répartition de chaque `TodoWrite` (cinq au plus, sans total), « aucun » si vide
- [x] 4.3 Limites : les deux conditionnelles (statut déclaré ; pas d'addition ni de transition) et la limite toujours affichée sur les plans et attachements non extraits
- [x] 4.4 Remplacer « planification » par « plans et attachements de planification » dans `UNSUPPORTED_CAPABILITIES`

## 5. Tests

- [x] 5.1 `test/normalize.test.js` : `tracking` de chacun des cinq outils (bien formé, champs manquants, formes inattendues, douze statuts, items non classés), `partially_recognized` et `metadata_omitted`, `input` conservé, absence de `tracking` pour un autre outil, aucun sujet ni contenu fictif dans `tracking`, corrélation et `outcome` inchangés, aucun événement supplémentaire, aucun état ni lien déduit, attachements et outils de plan non interprétés, couverture, invariants sur toutes les fixtures, déterminisme
- [x] 5.2 `test/render-pack.test.js` : indication par outil, forme non reconnue, rubrique « Planification » (vide, remplie, plus de cinq appels), limites conditionnelles et permanente, répartitions sans total, statut atypique non reproduit, aucune affirmation « validée », mention des capacités non extraites mise à jour, nombre d'entrées égal au nombre d'événements
- [x] 5.3 Mettre à jour les assertions existantes touchées par le nouveau libellé des capacités non extraites ou par la nouvelle rubrique (`test/render-pack.test.js`, `test/export.test.js`)
- [x] 5.4 Exécuter la suite complète (`npm test`)

## 6. Documentation et exemple (obligatoire)

- [x] 6.1 Mettre à jour `README.md` : section ASI-07 (appels de suivi reconnus, `tracking` dérivé en métadonnées seulement, ce que cela établit et n'établit pas, « terminée » = déclarée terminée, `input` brut toujours repris, plans et attachements de planification non extraits, formes à confirmer), état du projet mis à jour, procédure pour tester sur une session réelle (demander à l'agent de créer puis mettre à jour une liste de tâches, lancer `asi export`, lire « Planification » et « Types de blocs à traiter »)
- [x] 6.2 Annoter `docs/reference/claude-code-event-catalog.md` : §3 « Implémenté (ASI-07) » pour `TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList` et `TaskGet` (clé `tracking`, formes d'`input` à confirmer, métadonnées seulement) ; §2.2, §2.4 et §3 laissent `interaction.plan_submitted`, `interaction.plan_decision`, `plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status`, `todo_reminder`, `EnterPlanMode`, `ExitPlanMode` marqués « Non implémenté (ASI-07) » ; mettre à jour la phrase de §2.4 qui renvoie ces attachements à ASI-07
- [x] 6.3 Régénérer `examples/session-evidence-01-r.md` par `asi export` et relire (nouvelle rubrique « Planification » à « aucun », limite permanente, capacités non extraites) ; vérifier que le test d'identité avec la sortie de la CLI passe
- [x] 6.4 Actualiser `backlog/index.md` (statut, change) ; vérifier les références croisées (ASI-08, ASI-11) ; l’item pour les plans et attachements de planification est proposé à l’humain dans le compte rendu, sans être créé (ASI-11 couvre déjà la rétention de l’`input` brut)
- [x] 6.5 Relire la documentation produite : chaque affirmation du README et du catalogue correspond au comportement implémenté, aucun exemple ne contient de contenu réel

## 7. Clôture

- [x] 7.1 Après validation : archiver le change OpenSpec (synchroniser les delta specs), déplacer `backlog/asi-07-support-planning-events.md` vers `backlog/archive/` (date et référence du change archivé, liens relatifs ajustés) et retirer sa ligne de l'index
