## ADDED Requirements

### Requirement: Les événements de skill sont rendus comme des observations, non comme des usages
Le pack SHALL rendre `skill.mentioned` sous le libellé « Mention de skill » et `skill.state_observed` sous « État des skills invoquées (rapporté par le harnais) », chacun avec l'identifiant d'événement et l'origine « harnais », sans corps. Une mention SHALL indiquer le nom de la skill en code en ligne protégé, ou « (non repris) » lorsque `skill_name` est `null`, et lister les champs de `metadata_omitted`. Un état SHALL indiquer le nombre de skills, leurs noms en code en ligne protégé lorsqu'ils existent et les champs de `metadata_omitted`, avec la mention « Contenu non repris : contenu et chemins des skills (métadonnées seulement) ». Un `context.injected` de type `skill_listing` SHALL rester rendu comme un contexte injecté (type, taille, « Contenu non repris : contexte injecté (métadonnées seulement) ») et indiquer en plus « Skills listées : N (rapportées par la source) » lorsque `skill_count` n'est pas `null`. Aucune de ces entrées ne SHALL être présentée comme une activation, une invocation ou une action humaine.

#### Scenario: Mention
- **WHEN** l'événement est un `skill.mentioned` de nom `fictive:demo`
- **THEN** son entrée porte le libellé « Mention de skill », « Origine : harnais » et le nom `fictive:demo`
- **AND** elle ne comporte aucun bloc de contenu

#### Scenario: Mention sans nom
- **WHEN** l'événement a `skill_name = null`
- **THEN** son entrée indique « (non repris) » et liste `skillName` parmi les champs non repris

#### Scenario: État des skills invoquées
- **WHEN** l'événement est un `skill.state_observed` de deux skills
- **THEN** son entrée indique 2 skills, leurs noms et « Contenu non repris : contenu et chemins des skills (métadonnées seulement) »
- **AND** aucun chemin ni contenu fictif n'apparaît dans le pack

#### Scenario: Inventaire de skills
- **WHEN** l'événement est un `context.injected` de type `skill_listing` et de `skill_count = 65`
- **THEN** son entrée indique le type, la taille, « Skills listées : 65 (rapportées par la source) » et « Contenu non repris : contexte injecté (métadonnées seulement) »
- **AND** aucun nom de skill n'est reproduit

### Requirement: L'appel Skill et la slash command sont signalés sans changer leur contenu
Pour un `tool.requested` dont `observed_payload.skill_name` n'est pas `null`, le pack SHALL ajouter à la ligne de métadonnées « Skill invoquée par l'outil : `nom` » (code en ligne protégé) ; si `skill_name` vaut `null` pour l'outil `Skill`, il SHALL indiquer « Skill invoquée par l'outil : (nom non repris) ». Pour un `interaction.human_message` portant `observed_payload.slash_command`, le pack SHALL ajouter « Slash command : `/nom` (repérée par balises ; nature non établie) » et « Arguments : présents » lorsque `args_present` est vrai. Le contenu intégral (entrée JSON de l'appel, texte du message) SHALL rester repris sans modification ni troncature, et l'attribution (« Origine ») SHALL rester inchangée.

#### Scenario: Appel Skill
- **WHEN** l'événement est un `tool.requested` `Skill` de `skill_name = "fictive:demo"`
- **THEN** son entrée indique l'outil `Skill`, l'identifiant d'appel, « Skill invoquée par l'outil : `fictive:demo` » et l'entrée JSON complète
- **AND** le résultat associé conserve son statut déclaré par l'outil

#### Scenario: Slash command humaine
- **WHEN** l'événement est un `interaction.human_message` de `slash_command = { name: "fictive:demo", args_present: true }`
- **THEN** son entrée indique « Origine : humain », « Slash command : `/fictive:demo` (repérée par balises ; nature non établie) » et « Arguments : présents »
- **AND** le texte complet est repris dans son bloc encadré

#### Scenario: Message humain ordinaire
- **WHEN** un message humain n'a pas de `slash_command`
- **THEN** son entrée ne comporte aucune indication de slash command

### Requirement: Le bilan présente les skills avec leurs limites
La section « Couverture et limites » SHALL comporter, après la rubrique « Permissions », une rubrique « Skills » indiquant, chacun avec son nombre et au plus cinq références `E` suivies de « +N autres » : les inventaires de skills (avec le `skill_count` rapporté), les mentions de skill (noms bornés ×n), les invocations par l'outil `Skill` (noms bornés ×n), les slash commands (noms bornés ×n) et les états de skills invoquées. Une rubrique sans élément SHALL afficher « aucun » ; ces quatre familles SHALL être présentées séparément et ne SHALL jamais être additionnées dans un total unique. Les limites suivantes SHALL s'afficher uniquement lorsque l'événement correspondant existe : « Une skill listée est disponible, pas utilisée. » (inventaire) ; « Une mention de skill n'est ni une activation ni une invocation. » (mention) ; « Une invocation par l'outil prouve que l'appel a été demandé ; le statut du résultat est celui déclaré par l'outil et n'établit pas que la skill a été suivie. » (appel) ; « Une slash command est repérée par ses balises ; sa nature (skill, commande personnalisée ou intégrée) n'est pas établie. » (slash command) ; « L'état des skills invoquées est rapporté par le harnais ; il n'est pas additionné aux invocations. » (état). La limite suivante SHALL toujours s'afficher : « Aucun lien n'est déduit entre inventaire, mention, invocation, slash command et message portant le corps de la skill ; les signaux de skills dynamiques ne sont pas extraits. ». La section « Événements » SHALL compter séparément les mentions de skill, les états de skills invoquées, les appels `Skill` et les slash commands. Les noms issus de la trace SHALL être bornés selon la règle des types bruts du bilan.

#### Scenario: Session sans skill
- **WHEN** le pack est produit à partir de `fixtures/session-01-r.jsonl`
- **THEN** « Skills » indique « aucun » pour chaque famille
- **AND** seule la limite toujours affichée est présente

#### Scenario: Session avec les cinq signaux
- **WHEN** la source contient un `skill_listing`, deux `skill_mention`, un appel `Skill`, une slash command humaine et un `invoked_skills`
- **THEN** la rubrique indique chaque famille avec son nombre, ses noms bornés et ses références `E`, sans total unique
- **AND** les cinq limites conditionnelles et la limite toujours affichée sont présentes

#### Scenario: Slash command seule
- **WHEN** la source contient seulement une slash command humaine
- **THEN** « invocations par l'outil » indique « aucun » et la limite de nature non établie est affichée
- **AND** la limite sur l'appel par l'outil n'est pas affichée

#### Scenario: Nom atypique
- **WHEN** une mention porte un `skill_name` de 200 caractères
- **THEN** ce nom n'a pas pu être repris par la normalisation, la mention est comptée avec « (non repris) » et la chaîne n'apparaît nulle part dans le pack
