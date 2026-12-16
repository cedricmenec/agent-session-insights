# cli-bootstrap Specification

## Purpose
Socle exécutable de la CLI `asi` : aide, version, absence de dépendance d'exécution, tests exécutables et fixture JSONL synthétique valide (ASI-00).
## Requirements
### Requirement: La CLI asi est exécutable et affiche son aide
Le système SHALL fournir une commande `asi` exécutable localement depuis un clone du dépôt. Lorsqu'elle est lancée avec `--help`, elle SHALL afficher une aide sur la sortie standard et se terminer avec le code 0. L'aide SHALL présenter les commandes disponibles, dont `normalize` et `export`, et SHALL ne pas affirmer qu'aucune commande d'analyse n'est disponible.

#### Scenario: Affichage de l'aide
- **WHEN** l'utilisateur exécute `asi --help`
- **THEN** une aide mentionnant le nom `asi` est écrite sur la sortie standard
- **AND** l'aide mentionne les commandes `normalize` et `export`
- **AND** l'aide ne contient pas l'affirmation qu'aucune commande d'analyse n'est disponible
- **AND** le code de sortie est 0

### Requirement: La CLI asi expose sa version
Le système SHALL afficher la version du paquet lorsque la commande `asi` est lancée avec `--version`, puis se terminer avec le code 0.

#### Scenario: Affichage de la version
- **WHEN** l'utilisateur exécute `asi --version`
- **THEN** la sortie standard contient la version déclarée dans `package.json`
- **AND** le code de sortie est 0

### Requirement: Le socle n'a aucune dépendance d'exécution
Le paquet SHALL ne déclarer aucune dépendance d'exécution (`dependencies`) et SHALL déclarer la version minimale de Node.js requise (`engines`). Les tests SHALL s'exécuter avec le lanceur de tests intégré à Node.js.

#### Scenario: Absence de dépendances d'exécution
- **WHEN** le contenu de `package.json` est inspecté
- **THEN** il ne contient aucune entrée `dependencies`
- **AND** il déclare une version minimale de Node.js dans `engines`

### Requirement: Les tests sont exécutables depuis un clone
Le système SHALL permettre d'exécuter l'ensemble des tests par `npm test` à partir d'un clone du dépôt, sans accès réseau autre que l'installation éventuelle des dépendances.

#### Scenario: Exécution des tests
- **WHEN** un contributeur exécute `npm test` à la racine d'un clone
- **THEN** les tests s'exécutent et se terminent avec le code 0 si tous réussissent

### Requirement: La fixture synthétique est du JSONL valide
Le dépôt SHALL maintenir `fixtures/session-01-r.jsonl` sous forme de JSONL valide : chaque ligne non vide SHALL être un objet JSON. Cette vérification SHALL être couverte par un test automatisé.

#### Scenario: Fixture valide
- **WHEN** le test de la fixture lit chacune des lignes non vides de `fixtures/session-01-r.jsonl`
- **THEN** chaque ligne est analysée comme un objet JSON sans erreur

#### Scenario: Ligne invalide détectée
- **WHEN** une ligne de la fixture n'est pas un objet JSON valide
- **THEN** le test échoue en indiquant le numéro de la ligne concernée

