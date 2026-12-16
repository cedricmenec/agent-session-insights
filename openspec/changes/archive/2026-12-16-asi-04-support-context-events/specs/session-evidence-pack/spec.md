## ADDED Requirements

### Requirement: Les événements de contexte sont rendus avec leur provenance et leurs limites
Le pack SHALL rendre `context.compacted` sous le libellé « Frontière de compaction », `context.compaction_summary` sous « Résumé de compaction (texte généré par le harnais) » et `context.injected` sous « Contexte injecté par le harnais », chacun avec l'identifiant d'événement et l'origine « harnais ». Une frontière SHALL indiquer le déclencheur, les tokens avant et après (présentés comme « rapportés par la source ») et le parent logique lorsqu'ils existent, et lister les champs de `metadata_omitted` ; elle SHALL ne comporter aucun corps. Un résumé de compaction SHALL reprendre son texte dans un bloc encadré comme donnée non fiable et indiquer « Nature : texte généré, non vérifié ». Un contexte injecté SHALL indiquer le type d'attachement, la taille, le nom et l'événement de hook et l'identifiant d'appel lorsqu'ils existent, et la mention « Contenu non repris : contexte injecté (métadonnées seulement) », sans corps. Les valeurs issues de la trace SHALL être rendues en code en ligne protégé.

#### Scenario: Frontière
- **WHEN** l'événement est un `context.compacted` de déclencheur `auto`, de 1200 tokens avant et de 300 après
- **THEN** son entrée porte le libellé « Frontière de compaction », le déclencheur `auto` et les tokens « rapportés par la source »
- **AND** elle ne comporte aucun bloc de contenu

#### Scenario: Frontière à métadonnées malformées
- **WHEN** l'événement `context.compacted` a `metadata_omitted = ["trigger"]`
- **THEN** son entrée liste le champ `trigger` comme non repris

#### Scenario: Résumé de compaction
- **WHEN** l'événement est un `context.compaction_summary`
- **THEN** son entrée porte le libellé « Résumé de compaction (texte généré par le harnais) », « Origine : harnais », « Nature : texte généré, non vérifié » et le texte encadré
- **AND** il n'est pas présenté comme message humain

#### Scenario: Contexte injecté sans contenu
- **WHEN** l'événement est un `context.injected` de type `hook_additional_context`
- **THEN** son entrée indique le type, la taille et « Contenu non repris : contexte injecté (métadonnées seulement) »
- **AND** elle ne comporte aucun bloc de contenu

### Requirement: Le bilan présente le contexte et la compaction avec leurs limites
La section « Couverture et limites » SHALL comporter, après la rubrique « Raisonnement non repris », une rubrique « Contexte et compaction » indiquant le nombre et les références `E` des frontières de compaction, des résumés de compaction et des contextes injectés, ainsi que le nombre de contextes injectés par type d'attachement. Une rubrique sans élément SHALL afficher « aucun ». La rubrique SHALL contenir, uniquement lorsque l'événement correspondant existe, les limites suivantes : « Un résumé de compaction est un texte généré par le harnais : ce n'est ni un fait vérifié ni un message humain. » ; « L'historique antérieur à une frontière de compaction peut être absent ou partiel dans la source. » ; « Un contexte injecté prouve que le harnais l'a ajouté, pas que l'agent l'a lu ou utilisé ; son contenu n'est pas repris. ». Elle SHALL aussi indiquer qu'aucun lien entre frontière et résumé n'est déduit de leur proximité lorsque les deux existent. La section « Événements » SHALL compter séparément les frontières, les résumés et les contextes injectés ; « Messages synthétiques » SHALL ne pas compter les résumés de compaction.

#### Scenario: Session sans contexte
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Contexte et compaction » indique « aucun » pour les frontières, les résumés et les contextes injectés
- **AND** aucune limite n'est affichée

#### Scenario: Session avec compaction et injections
- **WHEN** la source contient une frontière, un résumé et trois attachements `file`
- **THEN** la rubrique indique 1 frontière, 1 résumé et 3 contextes injectés dont `file` ×3, avec leurs références `E`
- **AND** les trois limites correspondantes et l'absence de lien déduit sont affichées

#### Scenario: Comptes d'événements
- **WHEN** la source contient un résumé de compaction et un `isMeta`
- **THEN** « Messages synthétiques » vaut 1

### Requirement: Le bilan liste les sous-types des enregistrements system et attachment
La section « Couverture et limites » SHALL comporter une rubrique « Sous-types (système, attachement) » issue de `coverage.subtypes`, listant pour chaque couple le type d'enregistrement, le sous-type (« (sans sous-type) » si `null`), le nombre d'événements par statut non nul et, pour les entrées comptant un événement `unknown`, `partially_recognized` ou `malformed`, au plus cinq références `E` suivies de « +N autres ». Les entrées SHALL être triées par nombre de lacunes décroissant puis par type et sous-type croissants. Les sous-types issus de la trace SHALL être bornés selon la règle des types bruts du bilan. Une rubrique vide SHALL afficher « aucun ».

#### Scenario: Sous-types de la fixture de contexte
- **WHEN** `fixtures/edge/context-events.jsonl` est exportée
- **THEN** la rubrique liste `attachment` / `file` comme reconnu et `system` / `turn_duration` comme inconnu avec sa référence `E`

#### Scenario: Sous-type atypique
- **WHEN** un `attachment` porte un `attachment.type` de 200 caractères
- **THEN** la rubrique affiche « (type non affiché : 200 caractères) » avec la référence de l'événement
- **AND** la chaîne n'apparaît pas dans la section « Couverture et limites »

#### Scenario: Aucun sous-type
- **WHEN** le pack est produit à partir de la fixture nominale
- **THEN** la rubrique indique « aucun »

## MODIFIED Requirements

### Requirement: Les événements non interprétés ou non repris sont rendus sans contenu et signalés
Pour un `unknown.record`, le pack SHALL indiquer le motif, le type brut, le sous-type brut lorsque `source.discriminator` existe (borné selon la règle des types bruts), les clés de premier niveau lorsqu'elles existent et la taille de la ligne, sans contenu. Pour un `unknown.content_block`, il SHALL indiquer le type et l'index du bloc, sans contenu. Pour un `model.thinking_present`, il SHALL indiquer que le raisonnement est présent et non repris. Un résultat dont des blocs ont été omis SHALL lister leur index et leur type.

#### Scenario: Ligne JSON invalide
- **WHEN** la ligne 3 est du JSON invalide
- **THEN** son entrée indique le motif `invalid_json` et la taille de la ligne
- **AND** le texte de la ligne n'est pas reproduit

#### Scenario: Type non pris en charge
- **WHEN** la ligne est `{"type":"progress", ...}`
- **THEN** l'entrée indique le type `progress` et le motif `not_supported_yet`

#### Scenario: Sous-type non pris en charge
- **WHEN** la ligne est `{"type":"system","subtype":"turn_duration", ...}`
- **THEN** l'entrée indique le type `system`, le sous-type `turn_duration` et le motif `unsupported_subtype`
- **AND** le contenu de la ligne n'est pas reproduit

#### Scenario: Raisonnement
- **WHEN** une ligne `assistant` contient un bloc `thinking`
- **THEN** son entrée indique qu'il est présent et non repris
- **AND** ni le texte ni la signature ne sont reproduits

#### Scenario: Média omis
- **WHEN** un résultat contient un bloc `text` et un bloc `image`
- **THEN** son entrée reprend le texte et indique le bloc omis `image` à l'index 1

### Requirement: La section Couverture et limites est mécanique et exhaustive
La section « Couverture et limites » SHALL n'être calculée qu'à partir de la trace : comptes par type d'événement (dont frontières de compaction, résumés de compaction et contextes injectés), comptes de lignes par disposition, enregistrements et blocs non interprétés (référence, type, motif), raisonnement non repris, contexte et compaction, corrélation des outils (appariés, sans résultat, orphelins, ambigus, avec les références concernées), blocs omis, dernière ligne incomplète, nombre de messages humains à attribution heuristique, absence de troncature et capacités non extraites par cette version (coût et usage, permissions, planification, délégation, temps actif), formulées comme « non extraites » et non comme « absentes de la session ». Elle SHALL aussi préciser que, pour le contexte, seuls la compaction et les types d'attachement d'injection de contexte listés dans « Sous-types » sont extraits et que les autres attachements et sous-types `system` ne sont pas interprétés. Une rubrique sans élément SHALL être affichée avec la mention « aucun ». La section SHALL ne contenir aucune remarque éditoriale.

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
- **THEN** la section indique que le coût et l'usage, les permissions, la planification, la délégation et le temps actif ne sont pas extraits par cette version
- **AND** elle précise que, pour le contexte, seuls la compaction et les attachements d'injection listés sont extraits
- **AND** elle n'affirme pas leur absence de la session

### Requirement: Le bilan distingue les lignes comptabilisées des événements reconnus
La section « Couverture et limites » SHALL comporter, après la rubrique « Lignes », une rubrique « Lecture du bilan » et une rubrique « Événements par statut ». « Lecture du bilan » SHALL indiquer que les lignes comptabilisées sont toutes les lignes non vides quel que soit leur statut, que « reconnu » désigne une structure interprétée sans évaluer le sens du contenu, qu'une attribution heuristique reste une hypothèse, qu'un type « à traiter » compte au moins une ligne ou un bloc inconnu, partiellement reconnu ou malformé, et que les types atypiques ne sont pas reproduits. « Événements par statut » SHALL indiquer le nombre d'événements (en précisant qu'une ligne peut en produire plusieurs) reconnus, partiellement reconnus, inconnus, exclus volontairement et malformés, tels que publiés par `coverage.events`. Le bilan SHALL ne contenir ni pourcentage ni jugement de qualité.

#### Scenario: Fixture nominale
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Événements par statut » indique 19 événements, 19 reconnus et 0 pour les autres statuts
- **AND** « Lecture du bilan » précise que « reconnu » n'évalue pas le sens du contenu

#### Scenario: Ligne comptabilisée mais non comprise
- **WHEN** la source contient une ligne `progress`
- **THEN** « Lignes inconnues » la compte
- **AND** « Événements par statut » compte un événement inconnu

#### Scenario: Pas de jugement
- **WHEN** n'importe quel pack est produit
- **THEN** la section ne contient aucun symbole `%` ni qualificatif de qualité (« bonne », « complète », « suffisante »)

### Requirement: Le bilan désigne les types restant à traiter
La section « Couverture et limites » SHALL comporter, après « Événements par statut », les rubriques « Types d'enregistrements reconnus ou exclus », « Types d'enregistrements à traiter », « Types de blocs reconnus ou exclus » et « Types de blocs à traiter ». Chaque entrée SHALL indiquer le type, pour un enregistrement son appartenance au catalogue (« catalogue : oui » ou « catalogue : non »), le nombre de lignes ou de blocs par statut non nul, et, pour les entrées à traiter, les motifs avec leur nombre et au plus cinq références `E` suivies de « +N autres » lorsqu'il en reste. Les types à traiter SHALL être triés par nombre de lacunes décroissant puis par type croissant, `null` en dernier, affiché « (sans type exploitable) ». Un type est « à traiter » dès qu'il compte une ligne ou un bloc `unknown`, `partially_recognized` ou `malformed`. Les blocs exclus volontairement (raisonnement) SHALL figurer dans la rubrique « reconnus ou exclus ». Une rubrique vide SHALL afficher « aucun ». Ces rubriques SHALL être calculées à partir de `coverage` et des événements de la trace uniquement.

#### Scenario: Type catalogué non pris en charge
- **WHEN** la source contient deux lignes `progress` (lignes 2 et 5)
- **THEN** « Types d'enregistrements à traiter » contient une entrée `progress` avec « catalogue : oui », 2 lignes inconnues, le motif `not_supported_yet` ×2 et les références `E` des deux événements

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
- **WHEN** la source contient sept lignes `progress`
- **THEN** l'entrée `progress` liste cinq références suivies de « +2 autres »

#### Scenario: Rubriques vides
- **WHEN** aucune ligne ni bloc n'est à traiter
- **THEN** « Types d'enregistrements à traiter » et « Types de blocs à traiter » indiquent « aucun »

#### Scenario: Les événements de contexte ne figurent pas parmi les blocs
- **WHEN** la source contient une frontière de compaction et un attachement `file`
- **THEN** « Types de blocs reconnus ou exclus » ne liste aucun rôle `system` ou `attachment`
- **AND** « Types d'enregistrements reconnus ou exclus » liste `system` et `attachment`
