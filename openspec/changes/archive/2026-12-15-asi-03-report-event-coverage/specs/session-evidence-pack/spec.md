## ADDED Requirements

### Requirement: Le bilan distingue les lignes comptabilisées des événements reconnus
La section « Couverture et limites » SHALL comporter, après la rubrique « Lignes », une rubrique « Lecture du bilan » et une rubrique « Événements par statut ». « Lecture du bilan » SHALL indiquer que les lignes comptabilisées sont toutes les lignes non vides quel que soit leur statut, que « reconnu » désigne une structure interprétée sans évaluer le sens du contenu, qu'une attribution heuristique reste une hypothèse, qu'un type « à traiter » compte au moins une ligne ou un bloc inconnu, partiellement reconnu ou malformé, et que les types atypiques ne sont pas reproduits. « Événements par statut » SHALL indiquer le nombre d'événements (en précisant qu'une ligne peut en produire plusieurs) reconnus, partiellement reconnus, inconnus, exclus volontairement et malformés, tels que publiés par `coverage.events`. Le bilan SHALL ne contenir ni pourcentage ni jugement de qualité.

#### Scenario: Fixture nominale
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Événements par statut » indique 19 événements, 19 reconnus et 0 pour les autres statuts
- **AND** « Lecture du bilan » précise que « reconnu » n'évalue pas le sens du contenu

#### Scenario: Ligne comptabilisée mais non comprise
- **WHEN** la source contient une ligne `attachment`
- **THEN** « Lignes inconnues » la compte
- **AND** « Événements par statut » compte un événement inconnu

#### Scenario: Pas de jugement
- **WHEN** n'importe quel pack est produit
- **THEN** la section ne contient aucun symbole `%` ni qualificatif de qualité (« bonne », « complète », « suffisante »)

### Requirement: Le bilan désigne les types restant à traiter
La section « Couverture et limites » SHALL comporter, après « Événements par statut », les rubriques « Types d'enregistrements reconnus ou exclus », « Types d'enregistrements à traiter », « Types de blocs reconnus ou exclus » et « Types de blocs à traiter ». Chaque entrée SHALL indiquer le type, pour un enregistrement son appartenance au catalogue (« catalogue : oui » ou « catalogue : non »), le nombre de lignes ou de blocs par statut non nul, et, pour les entrées à traiter, les motifs avec leur nombre et au plus cinq références `E` suivies de « +N autres » lorsqu'il en reste. Les types à traiter SHALL être triés par nombre de lacunes décroissant puis par type croissant, `null` en dernier, affiché « (sans type exploitable) ». Un type est « à traiter » dès qu'il compte une ligne ou un bloc `unknown`, `partially_recognized` ou `malformed`. Les blocs exclus volontairement (raisonnement) SHALL figurer dans la rubrique « reconnus ou exclus ». Une rubrique vide SHALL afficher « aucun ». Ces rubriques SHALL être calculées à partir de `coverage` et des événements de la trace uniquement.

#### Scenario: Type catalogué non pris en charge
- **WHEN** la source contient deux lignes `attachment` (lignes 2 et 5)
- **THEN** « Types d'enregistrements à traiter » contient une entrée `attachment` avec « catalogue : oui », 2 lignes inconnues, le motif `not_supported_yet` ×2 et les références `E` des deux événements

#### Scenario: Type hors catalogue
- **WHEN** la source contient une ligne de type `nouveau-type`
- **THEN** son entrée indique « catalogue : non » et le motif `unrecognized_type`

#### Scenario: Ligne invalide ou sans type
- **WHEN** la source contient une ligne `invalid_json` et une ligne sans `type`
- **THEN** l'entrée « (sans type exploitable) » indique 1 ligne malformée, 1 ligne inconnue et les motifs `invalid_json` et `missing_type`

#### Scenario: Bloc inconnu et résultat partiel
- **WHEN** une ligne `assistant` contient un bloc `server_tool_use` et qu'un `tool_result` contient un bloc `image`
- **THEN** « Types de blocs à traiter » liste `server_tool_use` (assistant) comme inconnu et `tool_result` (user) comme partiellement reconnu, avec leurs références `E`

#### Scenario: Raisonnement exclu
- **WHEN** une ligne `assistant` contient un bloc `thinking`
- **THEN** « Types de blocs reconnus ou exclus » indique `thinking` avec un bloc exclu volontairement
- **AND** « Types de blocs à traiter » ne le liste pas

#### Scenario: Références bornées
- **WHEN** la source contient sept lignes `attachment`
- **THEN** l'entrée `attachment` liste cinq références suivies de « +2 autres »

#### Scenario: Rubriques vides
- **WHEN** aucune ligne ni bloc n'est à traiter
- **THEN** « Types d'enregistrements à traiter » et « Types de blocs à traiter » indiquent « aucun »

### Requirement: Les types bruts affichés dans le bilan sont bornés
Dans la section « Couverture et limites », une valeur de type brut issue de la trace (type d'enregistrement ou de bloc, y compris dans les rubriques « Enregistrements non interprétés » et « Blocs non interprétés ») SHALL être reproduite, en code en ligne protégé, uniquement si elle correspond à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$`. Sinon le pack SHALL afficher « (type non affiché : N caractères) », N étant la longueur en points de code, et SHALL conserver les références `E`. Le bilan SHALL ne reproduire ni les clés de premier niveau ni le contenu des lignes ou blocs non interprétés.

#### Scenario: Type long
- **WHEN** une ligne a pour `type` une chaîne de 200 caractères
- **THEN** le bilan affiche « (type non affiché : 200 caractères) » avec la référence de l'événement
- **AND** la chaîne n'apparaît pas dans la section « Couverture et limites »

#### Scenario: Type contenant des caractères atypiques
- **WHEN** une ligne a pour `type` `sk-secret\n## Injection`
- **THEN** le bilan affiche « (type non affiché : 22 caractères) »
- **AND** la section ne contient pas `## Injection`

#### Scenario: Type usuel
- **WHEN** une ligne a pour `type` `file-history-snapshot`
- **THEN** le bilan reproduit `file-history-snapshot` en code en ligne

#### Scenario: Clés non reprises
- **WHEN** une ligne inconnue contient la clé `apiKey`
- **THEN** la section « Couverture et limites » ne contient pas `apiKey`
