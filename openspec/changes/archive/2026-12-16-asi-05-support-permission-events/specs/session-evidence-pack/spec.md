## ADDED Requirements

### Requirement: Les événements de permission sont rendus comme des observations, non comme des décisions
Le pack SHALL rendre `permission.mode_observed` sous le libellé « Mode de permission déclaré » et `permission.rules_observed` sous « Règles de commande observées », chacun avec l'identifiant d'événement et l'origine « harnais ». Le mode SHALL indiquer la valeur en code en ligne protégé, ou « (non repris) » lorsque `permission_mode` est `null`. Les règles SHALL indiquer la taille et le nombre de règles autorisées lorsqu'il existe, avec la mention « Contenu non repris : règles de commande (métadonnées seulement) ». Aucune de ces entrées ne SHALL comporter de corps ni être présentée comme une décision ou une action humaine.

#### Scenario: Mode déclaré
- **WHEN** l'événement est un `permission.mode_observed` de valeur `default`
- **THEN** son entrée porte le libellé « Mode de permission déclaré » et la valeur `default`
- **AND** elle indique « Origine : harnais » et ne comporte aucun bloc de contenu

#### Scenario: Mode non repris
- **WHEN** l'événement a `permission_mode = null`
- **THEN** son entrée indique « (non repris) » et liste `permissionMode` parmi les champs non repris

#### Scenario: Règles sans contenu
- **WHEN** l'événement est un `permission.rules_observed` de `allowed_tools_count = 3`
- **THEN** son entrée indique le nombre 3 et « Contenu non repris : règles de commande (métadonnées seulement) »
- **AND** aucun nom de règle n'est reproduit

### Requirement: Le bilan présente les permissions avec leurs limites
La section « Couverture et limites » SHALL comporter, après la rubrique « Contexte et compaction », une rubrique « Permissions » indiquant le nombre et les références `E` des modes de permission déclarés, avec leur valeur bornée et en ordre de ligne, et des règles de commande observées. Une rubrique sans élément SHALL afficher « aucun ». Les limites suivantes SHALL s'afficher uniquement lorsque l'événement correspondant existe : « Un mode de permission est un état déclaré, pas une décision sur un outil ni une action humaine. » et « Aucun changement de mode n'est déduit entre deux enregistrements. » (modes), « Les règles de commande observées ne sont pas reprises. » (règles). La limite suivante SHALL toujours s'afficher : « Les demandes et décisions de permission ne sont pas extraites ; un refus d'outil apparaît seulement comme résultat d'outil avec son statut déclaré. Refus de permission, refus de hook et refus du modèle ne sont pas distingués par cette version. ». La section « Événements » SHALL compter séparément les deux kinds.

#### Scenario: Session sans permission
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Permissions » indique « aucun » pour les modes et les règles
- **AND** seule la limite toujours affichée est présente

#### Scenario: Session avec modes et règles
- **WHEN** la source contient deux lignes `permission-mode` (`default` puis `plan`) et un attachement `command_permissions`
- **THEN** la rubrique indique 2 modes déclarés avec leurs valeurs et références `E` en ordre de ligne et 1 règle observée
- **AND** les limites des modes, des règles et la limite toujours affichée sont présentes
- **AND** aucun changement de mode n'est affirmé

## MODIFIED Requirements

### Requirement: La section Couverture et limites est mécanique et exhaustive
La section « Couverture et limites » SHALL n'être calculée qu'à partir de la trace : comptes par type d'événement (dont frontières de compaction, résumés de compaction, contextes injectés, modes de permission déclarés et règles de commande observées), comptes de lignes par disposition, enregistrements et blocs non interprétés (référence, type, motif), raisonnement non repris, contexte et compaction, permissions, corrélation des outils (appariés, sans résultat, orphelins, ambigus, avec les références concernées), blocs omis, dernière ligne incomplète, nombre de messages humains à attribution heuristique, absence de troncature et capacités non extraites par cette version (coût et usage, planification, délégation, temps actif, demandes et décisions de permission), formulées comme « non extraites » et non comme « absentes de la session ». Elle SHALL aussi préciser que, pour le contexte, seuls la compaction et les types d'attachement d'injection de contexte listés dans « Sous-types » sont extraits et que les autres attachements et sous-types `system` ne sont pas interprétés. Une rubrique sans élément SHALL être affichée avec la mention « aucun ». La section SHALL ne contenir aucune remarque éditoriale.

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
- **THEN** la section indique que le coût et l'usage, la planification, la délégation, le temps actif ainsi que les demandes et décisions de permission ne sont pas extraits par cette version
- **AND** elle précise que, pour le contexte, seuls la compaction et les attachements d'injection listés sont extraits
- **AND** elle n'affirme pas leur absence de la session
