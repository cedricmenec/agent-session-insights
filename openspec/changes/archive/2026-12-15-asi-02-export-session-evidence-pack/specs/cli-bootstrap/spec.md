## MODIFIED Requirements

### Requirement: La CLI asi est exécutable et affiche son aide
Le système SHALL fournir une commande `asi` exécutable localement depuis un clone du dépôt. Lorsqu'elle est lancée avec `--help`, elle SHALL afficher une aide sur la sortie standard et se terminer avec le code 0. L'aide SHALL présenter les commandes disponibles, dont `normalize` et `export`, et SHALL ne pas affirmer qu'aucune commande d'analyse n'est disponible.

#### Scenario: Affichage de l'aide
- **WHEN** l'utilisateur exécute `asi --help`
- **THEN** une aide mentionnant le nom `asi` est écrite sur la sortie standard
- **AND** l'aide mentionne les commandes `normalize` et `export`
- **AND** l'aide ne contient pas l'affirmation qu'aucune commande d'analyse n'est disponible
- **AND** le code de sortie est 0
