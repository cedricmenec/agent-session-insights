## ADDED Requirements

### Requirement: Les appels de suivi de tâches sont signalés comme des déclarations
Pour un `tool.requested` portant `observed_payload.tracking`, le pack SHALL ajouter à la ligne de métadonnées « Suivi de tâches : `outil` » (code en ligne protégé) suivi, selon l'outil : pour `TodoWrite`, « N items » et la répartition « (`statut` ×n, …) » ainsi que « non classés : n » lorsque `unclassified_items` est supérieur à 0 ; pour `TaskUpdate` et `TaskGet`, « tâche `id` » et, pour `TaskUpdate`, « statut déclaré `statut` » lorsqu'ils ne sont pas `null` ; « (forme non reconnue) » lorsque l'événement est `partially_recognized`. Les valeurs issues de la trace SHALL être rendues en code en ligne protégé et jamais interprétées. Le contenu intégral (entrée JSON de l'appel) SHALL rester repris sans modification ni troncature. Aucune entrée ne SHALL présenter un statut comme établi (« terminée », « validée »).

#### Scenario: TodoWrite
- **WHEN** l'événement est un `tool.requested` `TodoWrite` de `item_count = 3` et `status_counts = { completed: 1, pending: 2 }`
- **THEN** son entrée indique « Suivi de tâches : `TodoWrite` · 3 items (`completed` ×1, `pending` ×2) »
- **AND** l'entrée JSON complète de l'appel est reprise

#### Scenario: TaskUpdate
- **WHEN** l'événement est un `TaskUpdate` de `task_id = "fictive-1"` et `declared_status = "completed"`
- **THEN** son entrée indique « Suivi de tâches : `TaskUpdate` · tâche `fictive-1` · statut déclaré `completed` »

#### Scenario: Forme non reconnue
- **WHEN** l'événement est un `TodoWrite` `partially_recognized`
- **THEN** son entrée indique « Suivi de tâches : `TodoWrite` (forme non reconnue) »

#### Scenario: Autre outil
- **WHEN** l'événement est un `tool.requested` sans `tracking`
- **THEN** son entrée ne comporte aucune indication de suivi de tâches

### Requirement: Le bilan présente la planification avec ses limites
La section « Couverture et limites » SHALL comporter, après la rubrique « Skills », une rubrique « Planification » indiquant le nombre d'appels de suivi de tâches avec au plus cinq références `E` suivies de « +N autres », leur ventilation par outil, et, pour les `TodoWrite`, la répartition de chacun (au plus cinq, en ordre de ligne, référence `E` comprise), sans total ni addition. Une rubrique sans élément SHALL afficher « aucun ». Les limites suivantes SHALL s'afficher uniquement lorsqu'au moins un appel de suivi existe : « Un statut de tâche est déclaré par l'agent : `completed` se lit « déclarée terminée », pas validée ni vérifiée, et ne prouve pas l'exécution. » ; « Les répartitions ne sont pas additionnées et aucune transition d'état n'est déduite entre deux appels. ». La limite suivante SHALL toujours s'afficher : « Les plans (`EnterPlanMode`, `ExitPlanMode`), leur approbation et les attachements de planification ne sont pas extraits ; aucune décision sur un plan n'est déduite. ». La section « Événements » SHALL compter séparément les appels de suivi de tâches. Les valeurs issues de la trace SHALL être bornées selon la règle des types bruts du bilan.

#### Scenario: Session sans suivi
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Planification » indique « aucun »
- **AND** seule la limite toujours affichée est présente

#### Scenario: Session avec suivi
- **WHEN** la source contient deux `TodoWrite`, un `TaskCreate` et un `TaskUpdate`
- **THEN** la rubrique indique 4 appels avec leurs références, la ventilation par outil et la répartition de chaque `TodoWrite` sans total
- **AND** les deux limites conditionnelles et la limite toujours affichée sont présentes

#### Scenario: Plus de cinq appels
- **WHEN** la source contient sept appels de suivi
- **THEN** la rubrique indique 7 appels, cinq références et « +2 autres »

#### Scenario: Aucune validation affirmée
- **WHEN** un `TaskUpdate` de `declared_status = "completed"` est rendu
- **THEN** aucune ligne du pack n'affirme que la tâche ou la mission est terminée, validée ou vérifiée

## MODIFIED Requirements

### Requirement: La section Couverture et limites est mécanique et exhaustive
La section « Couverture et limites » SHALL n'être calculée qu'à partir de la trace : comptes par type d'événement (dont frontières de compaction, résumés de compaction, contextes injectés, modes de permission déclarés, règles de commande observées et appels de suivi de tâches), comptes de lignes par disposition, enregistrements et blocs non interprétés (référence, type, motif), raisonnement non repris, contexte et compaction, permissions, planification, corrélation des outils (appariés, sans résultat, orphelins, ambigus, avec les références concernées), blocs omis, dernière ligne incomplète, nombre de messages humains à attribution heuristique, absence de troncature et capacités non extraites par cette version (coût et usage, plans et attachements de planification, délégation, temps actif, demandes et décisions de permission), formulées comme « non extraites » et non comme « absentes de la session ». Elle SHALL aussi préciser que, pour le contexte, seuls la compaction et les types d'attachement d'injection de contexte listés dans « Sous-types » sont extraits et que les autres attachements et sous-types `system` ne sont pas interprétés. Une rubrique sans élément SHALL être affichée avec la mention « aucun ». La section SHALL ne contenir aucune remarque éditoriale.

#### Scenario: Comptes de la fixture
- **WHEN** la fixture est exportée
- **THEN** la section indique 2 messages humains, 5 messages assistant, 6 appels d'outils et 6 résultats
- **AND** 19 lignes reconnues, 0 inconnue, 0 malformée
- **AND** 6 appels appariés, 0 sans résultat, 0 orphelin, 0 ambigu

#### Scenario: Rubriques vides explicites
- **WHEN** aucune ligne n'est inconnue
- **THEN** la rubrique des enregistrements non interprétés indique « aucun »

#### Scenario: Limites déclarées
- **WHEN** un fichier contient une ligne inconnue, une ligne malformée et un appel sans résultat
- **THEN** la section les liste avec leurs références et leurs motifs

#### Scenario: Dernière ligne incomplète
- **WHEN** `source.incomplete_last_line` vaut `true`
- **THEN** la section signale que la dernière ligne du fichier est incomplète

#### Scenario: Capacités non extraites
- **WHEN** n'importe quel pack est produit
- **THEN** la section indique que le coût et l'usage, les plans et attachements de planification, la délégation, le temps actif ainsi que les demandes et décisions de permission ne sont pas extraits par cette version
- **AND** elle précise que, pour le contexte, seuls la compaction et les attachements d'injection listés sont extraits
- **AND** elle n'affirme pas leur absence de la session
