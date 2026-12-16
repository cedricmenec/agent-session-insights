## Context

ASI-06 a montré le schéma qui convient quand le lien appel/résultat existe déjà : l'outil `Skill` reste un `tool.requested` apparié à son `tool.result`, enrichi d'une clé dérivée `skill_name`. Les outils de suivi (`TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`) se trouvent dans la même situation : le catalogue (§3) les décrit comme des outils (« ID, sujet, état ; ne prouve pas l'exécution », « déclaratif, pas preuve de test »), sans type JSONL dédié.

Constat de l'Explore : l'export de la session de travail ne contient ni appel de suivi, ni `ExitPlanMode`, ni attachement de planification. **Aucune forme n'est confirmée sur trace réelle** ; les noms d'outils viennent du catalogue (source documentaire S8) et les noms de champs d'`input` (`todos`, `status`, `taskId`) sont une hypothèse. Aujourd'hui, `tool.requested` reprend l'`input` en entier (rétention `full`) et le pack le restitue intégralement ; « planification » est listée parmi les capacités non extraites.

## Goals / Non-Goals

**Goals :**
- rendre lisibles les appels de suivi de tâches et les états **déclarés** (compte, répartition) sans relire l'`input` brut ;
- empêcher de lire « tâche terminée » comme « mission validée » ;
- rester robuste à une forme inattendue : lacune visible, jamais un rejet ni un faux état.

**Non-Goals :** plans (`EnterPlanMode`, `ExitPlanMode`) et kinds `interaction.plan_*` ; attachements `plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status`, `todo_reminder` ; `TaskStop`, `TaskOutput`, `Cron*`, `ScheduleWakeup`, `RemoteTrigger` ; sujets et descriptions de tâches ; transitions dérivées ; changement de la rétention de l'`input` brut (ASI-11).

## Decisions

### D1. Pas de nouveau `canonical_kind` : un `tracking` sur `tool.requested`
Le `tool.requested` dont `name` ∈ {`TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`} reçoit `observed_payload.tracking`, clé absente pour tout autre outil. `canonical_kind`, corrélation, acteur, confiance, `outcome` et rétention restent inchangés ; aucun événement supplémentaire. `schema_version` reste `1`.

Alternative écartée : un kind `plan.state_declared` ou `task.*`. Il dupliquerait l'appel (deux événements par `tool_use`), compliquerait les invariants lignes/blocs et le décompte « appels d'outils », pour un gain de lisibilité que la rubrique du pack apporte déjà. Un kind dédié reste possible plus tard si une forme confirmée l'exige.

### D2. Contenu du `tracking` : métadonnées bornées, par outil
`tracking.tool` vaut le nom de l'outil. Les autres clés dépendent de l'outil ; toute valeur textuelle issue de la trace passe par `safeValue` (regex bornée d'ASI-04), sinon `null` et le champ entre dans `metadata_omitted`.

| Outil | Clés | Forme attendue (à confirmer) |
| --- | --- | --- |
| `TodoWrite` | `item_count`, `status_counts` | `input.todos` : tableau d'objets portant `status` |
| `TaskCreate` | aucune | aucun champ requis |
| `TaskUpdate` | `task_id`, `declared_status` | `input.taskId`, `input.status` |
| `TaskGet` | `task_id` | `input.taskId` |
| `TaskList` | aucune | aucun champ requis |

`status_counts` : objet `{ statut: n }` des statuts conformes, au plus 10 statuts distincts ; au-delà ou pour un statut absent ou non conforme, les items sont comptés dans `unclassified_items`. Aucun ensemble fermé de valeurs : le catalogue n'en liste pas, en figer un affirmerait un fait non vérifié. Un statut non reconnu est donc repris tel quel s'il est conforme, jamais interprété.

**Ni sujet, ni description, ni contenu d'item, ni dépendance** : ces valeurs ne sont ni lues par la couche dérivée ni rendues dans le bilan.

### D3. `input` brut inchangé : « métadonnées seulement » borne la couche dérivée
La rétention des appels d'outils est `full` pour tous les outils, et le pack restitue l'`input` intégralement (exigence existante). Le retirer pour cinq outils serait incohérent, détruirait une observation et empiéterait sur ASI-11 (protection des exports). Décision : l'`input` brut reste tel quel ; ce change ne dérive, n'agrège et ne met en avant que des métadonnées. **Conséquence à connaître** : les sujets de tâches restent visibles dans la chronologie du pack, comme tout autre argument d'outil ; ASI-11 traitera la minimisation.

Alternative écartée : omettre l'`input` de ces outils (`retention: metadata_only`). Cela contredirait « le pack reprend le contenu intégral », ferait de ces outils une exception silencieuse et anticiperait ASI-11.

### D4. Forme inattendue : `partially_recognized`, jamais un rejet
Reconnaissance par le nom d'outil seul. Si `input` n'est pas un objet, ou si un champ attendu manque ou n'est pas conforme (`todos` non tableau, `taskId` absent ou non conforme pour `TaskUpdate`/`TaskGet`), l'événement est `partially_recognized`, le champ correspondant vaut `null` et `metadata_omitted` le nomme. `TaskCreate` et `TaskList`, sans champ requis, restent `recognized`. Le statut `declared_status` absent n'est pas une lacune (une mise à jour peut ne pas changer le statut) : `null` sans `partially_recognized`.

Alternative écartée : laisser `recognized` quel que soit le contenu. On masquerait une forme réelle différente de l'hypothèse : l'écart doit se voir dans « Types de blocs à traiter ».

### D5. Aucun état déduit, aucune addition
Chaque `TodoWrite` redéclare la liste : additionner les `status_counts` de plusieurs appels serait faux. Le bilan liste les appels en ordre de ligne avec leur propre répartition ; aucune transition, aucun « tâches terminées » à l'échelle de la session, aucun lien déduit entre un `TaskCreate`, un `TaskUpdate` et un `TodoWrite`. Un `TaskList`/`TaskGet` est une consultation, jamais comptée comme création.

### D6. Pack : rubrique « Planification » et limites
- **Chronologie** : le `tool.requested` concerné reçoit une ligne « Suivi de tâches : `TodoWrite` · 3 items (`completed` ×1, `in_progress` ×1, `pending` ×1) » (ou, selon l'outil, tâche et statut déclaré ; « (forme non reconnue) » si `partially_recognized`). Valeurs en code en ligne protégé ; contenu intégral inchangé.
- **Événements** : un compte « Appels de suivi de tâches ».
- **Rubrique « Planification »**, après « Skills » : nombre d'appels de suivi et au plus cinq références `E` (+N autres) ; ventilation par outil ; pour `TodoWrite`, la répartition de chaque appel (au plus cinq) sans total ; « aucun » si vide.
- **Limites conditionnelles** (si au moins un appel de suivi) : « Un statut de tâche est déclaré par l'agent : `completed` se lit « déclarée terminée », pas validée ni vérifiée, et ne prouve pas l'exécution. » ; « Les répartitions ne sont pas additionnées et aucune transition d'état n'est déduite entre deux appels. ».
- **Limite toujours affichée** : « Les plans (`EnterPlanMode`, `ExitPlanMode`), leur approbation et les attachements de planification ne sont pas extraits ; aucune décision sur un plan n'est déduite. ».
- **Capacités non extraites** : « planification » devient « plans et attachements de planification », conformément à la limite ci-dessus.

Les valeurs de statut proviennent de la trace : regex bornée, code en ligne protégé, jamais interprétées. Un statut atypique n'est pas reproduit.

### D7. `plan_mode` reste non reconnu
`plan_mode` et les autres attachements de planification restent `unsupported_attachment_type` ; les tests et fixtures qui les utilisent comme exemple d'inconnu restent valides, sans migration.

### D8. Documentation (tâche obligatoire)
README (signaux reconnus, ce qu'ils établissent et n'établissent pas, limites, procédure pour tester sur une session réelle), catalogue (§3 annoté « Implémenté (ASI-07) » pour les cinq outils, formes à confirmer ; §2.4 et §2.2 laissés « non implémenté » pour plans et attachements), index du backlog, exemple régénéré. Elle est vérifiée en fin de change, pas laissée implicite.

## Risks / Trade-offs

- [Formes de `TodoWrite`/`Task*` non observées ; noms de champs hypothétiques] → reconnaissance par nom d'outil, champs facultatifs, `partially_recognized` et `metadata_omitted` ; annotation « à confirmer » partout ; procédure de test sur session réelle dans le README.
- [Le lecteur lit « completed » comme « mission validée »] → libellé « déclarée terminée », limite conditionnelle affichée, aucun total de session.
- [Les sujets de tâches restent visibles via l'`input` brut malgré « métadonnées seulement »] → assumé et documenté (D3) ; minimisation renvoyée à ASI-11.
- [Additionner des `TodoWrite` successifs fausserait les comptes] → aucune addition, répartition par appel.
- [Valeurs de statut contrôlées par la trace] → `safeValue`, au plus 10 statuts distincts, code en ligne protégé.
- [Un `tool.requested` `partially_recognized` apparaît dans « Types de blocs à traiter »] → voulu : l'écart de forme doit être visible.
- [Le périmètre A ne livre ni plan ni décision sur un plan] → l'explicite « non extrait » plutôt que l'inférence ; plans et attachements restent au backlog.

## Migration Plan

Ajout non destructif d'une clé de payload et d'une rubrique ; `schema_version` inchangé. Aucun test existant à migrer (les exemples `plan_mode` restent inconnus). L'exemple `examples/session-evidence-01-r.md` est régénéré (nouvelle rubrique « Planification » « aucun », nouvelle limite toujours affichée, libellé des capacités non extraites). Retour arrière : retirer le calcul de `tracking` et la rubrique.

## Open Questions

- Noms réels des champs d'`input` de `TodoWrite`, `TaskCreate`, `TaskUpdate` et `TaskGet`, et forme de leurs `tool_result` : à confirmer sur une trace réelle autorisée.
- Valeurs réelles de statut (`pending`, `in_progress`, `completed`, `deleted` ?) : non figées.
- Faut-il un item dédié aux plans (`ExitPlanMode`, `plan_mode*`) et aux attachements `task_status` / `todo_reminder` ? À proposer au backlog après confirmation des formes.
