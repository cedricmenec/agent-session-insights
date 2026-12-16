## Why

Backlog item **ASI-07** : les actions de planification et de suivi de tâches aident à comprendre l'organisation du travail. Aujourd'hui, un appel `TodoWrite` ou `Task*` n'est qu'un `tool.requested` indifférencié dont l'`input` brut est repris intégralement, et « planification » figure parmi les capacités non extraites. Une rétrospective ne peut pas lire « combien de tâches, dans quel état déclaré » sans relire des entrées brutes, ni distinguer une tâche déclarée terminée d'une mission validée.

Intention : identifier les événements de planification et les états de tâches explicitement observés. Signal de réussite : un lecteur retrouve les changements de plan ou d'état enregistrés sans confondre tâche terminée et mission validée.

Aucune forme de ces appels n'est observée sur trace réelle dans le dépôt : l'export de la session d'Explore ne contient ni `TodoWrite`, ni `Task*`, ni `ExitPlanMode`, ni attachement de planification. Les formes viennent du catalogue (§3, source documentaire des noms d'outils) et sont à confirmer. D'où une voie prudente : discriminant par nom d'outil, champs facultatifs, `partially_recognized` plutôt que rejet, **métadonnées seulement**.

## What Changes

Périmètre **A** (décidé en Explore) : appels d'outils de suivi.

- **Outils couverts** : `TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`. Pas de nouveau `canonical_kind` : le `tool.requested` correspondant reçoit un `observed_payload.tracking` dérivé et borné (comme `skill_name` pour `Skill`). Corrélation, provenance et statut du `tool.result` inchangés.
- **Contenu du `tracking`** : nom de l'outil, métadonnées seulement. `TodoWrite` : nombre d'items et répartition par statut déclaré. `TaskCreate` : présence d'un identifiant ou d'un statut initial si rapportés, sans sujet. `TaskUpdate` : identifiant de tâche et statut cible déclaré. `TaskList` et `TaskGet` : identifiant ou compte, jamais recomptés comme des créations. **Ni sujet, ni description, ni texte d'item dans la couche dérivée** : ces valeurs ne sont ni extraites, ni rendues dans le bilan.
- **`input` brut inchangé** : comme pour tout `tool.requested` (rétention `full`, contenu intégral dans le pack), l'entrée de l'appel reste reprise telle quelle. « Métadonnées seulement » borne ce que ce change **dérive et met en avant**, pas la politique de rétention des appels d'outils, qui relève d'ASI-11.
- **Statuts** : valeurs reprises seulement si elles passent la regex bornée `safeValue`, sans ensemble fermé. Valeur absente ou non conforme, ou `input` de forme inattendue : `partially_recognized` avec `metadata_omitted`, jamais un rejet.
- **Aucun changement d'état déduit** entre deux `TodoWrite` successifs : les états sont listés en ordre de ligne.
- **Pack** : rubrique « Planification » dans le bilan (appels de suivi, répartition des statuts déclarés, références `E`) ; indication « Suivi de tâches » sur l'appel concerné. Limite **toujours affichée** : un statut de tâche est déclaratif, il ne prouve ni l'exécution ni la validation de la mission ; « terminée » se lit « déclarée terminée ». Limite sur les plans et attachements non extraits. La mention « planification » de la liste des capacités non extraites est remplacée par une mention précise.
- Fixtures synthétiques, régénération de `examples/session-evidence-01-r.md` si la fixture nominale change.
- **Tâche de documentation** : `README.md` (section ASI-07 avec « essayer sur une session réelle »), catalogue d'événements (§3 annoté « Implémenté (ASI-07) », §2.4 inchangé et précisé), index du backlog.

**Hors périmètre** :
- `EnterPlanMode`, `ExitPlanMode` et les kinds `interaction.plan_submitted` / `interaction.plan_decision` (aucune approbation n'est déduite) ;
- attachements `plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status`, `todo_reminder` : restent `unsupported_attachment_type` ;
- `TaskStop`, `TaskOutput`, outils `Cron*`/`ScheduleWakeup`/`RemoteTrigger`, `interaction.task_notification` ;
- sujets, descriptions et textes de tâches ; dépendances entre tâches ;
- transitions d'état dérivées, compte de tâches « ouvertes » ou « terminées » à l'échelle de la session ;
- jugement sur la complétude du travail ou la validation de la mission ;
- nouvelle commande ou option CLI.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `session-trace-normalization`: `tool.requested` des cinq outils de suivi enrichi d'un `observed_payload.tracking` borné (métadonnées seulement) ; `partially_recognized` si la forme est inattendue ; aucun état déduit. Exigences ajoutées ; aucune exigence existante modifiée (`plan_mode` reste non pris en charge).
- `session-evidence-pack`: indication sur l'appel de suivi, rubrique « Planification » du bilan avec ses limites ; la liste des capacités non extraites et les comptes d'événements de l'exigence de couverture sont modifiés.

## Impact

- Fichiers modifiés : `src/normalize.js`, `src/render-pack.js`, `test/normalize.test.js`, `test/render-pack.test.js`, `examples/session-evidence-01-r.md` (si la fixture nominale change), `README.md`, `docs/reference/claude-code-event-catalog.md`, `backlog/index.md`.
- Fixtures : nouvelle `fixtures/edge/planning-events.jsonl` (synthétique). Les tests et fixtures utilisant `plan_mode` comme attachement inconnu restent valides.
- Dépendances : aucune. `schema_version` reste `1` (ajout non destructif d'une clé de payload).
- Garde-fous : local, déterministe, lecture seule, sans LLM ni réseau ; aucun sujet ni texte de tâche repris ; valeurs issues de la trace bornées ; un statut de tâche est une déclaration, jamais une preuve. Formes non confirmées sur trace réelle : reconnaissance par nom d'outil, champs facultatifs.
