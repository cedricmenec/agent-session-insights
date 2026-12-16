# normalize-command Specification

## Purpose
TBD - created by archiving change asi-01-normalize-session-trace. Update Purpose after archive.
## Requirements
### Requirement: asi normalize écrit la trace canonique sur la sortie standard
Le système SHALL fournir la commande `asi normalize <fichier>` qui lit le transcript JSONL désigné et écrit sur la sortie standard la trace canonique (document JSON UTF-8 terminé par un saut de ligne), sans autre sortie sur ce flux, puis se termine avec le code 0, y compris lorsque la trace déclare des lignes malformées ou inconnues.

#### Scenario: Normalisation de la fixture
- **WHEN** l'utilisateur exécute `asi normalize fixtures/session-01-r.jsonl`
- **THEN** la sortie standard est un document JSON valide contenant `schema_version`, `source`, `sessions`, `coverage` et `events`
- **AND** `events` contient 19 événements
- **AND** le code de sortie est 0

#### Scenario: Fichier avec lignes invalides
- **WHEN** le fichier contient une ligne JSON invalide
- **THEN** la trace est produite et déclare cette ligne dans `coverage`
- **AND** le code de sortie est 0

### Requirement: --output écrit la trace dans un fichier
Lorsque `--output <fichier>` est fourni, le système SHALL écrire la trace dans ce fichier au lieu de la sortie standard, après la réussite de la lecture et de la normalisation, et SHALL écrire un contenu identique à celui qu'aurait reçu la sortie standard. La sortie standard SHALL alors ne contenir aucune trace.

#### Scenario: Écriture dans un fichier
- **WHEN** l'utilisateur exécute `asi normalize fixtures/session-01-r.jsonl --output trace.json`
- **THEN** `trace.json` contient la trace
- **AND** la sortie standard ne contient pas la trace
- **AND** le code de sortie est 0

#### Scenario: Aucune écriture en cas d'échec de lecture
- **WHEN** le fichier source est introuvable et `--output trace.json` est fourni
- **THEN** `trace.json` n'est pas créé

### Requirement: La source n'est jamais modifiée
Le système SHALL ouvrir la source en lecture seule, SHALL ne jamais écrire dans le fichier source et SHALL refuser (code 2, aucune écriture) un `--output` qui désigne la source, qu'il soit exprimé par un chemin relatif, absolu ou différant seulement par la casse sous Windows.

#### Scenario: Source inchangée
- **WHEN** `asi normalize` est exécuté sur un fichier
- **THEN** la taille et le SHA-256 de ce fichier sont identiques avant et après

#### Scenario: Sortie identique à la source
- **WHEN** l'utilisateur exécute `asi normalize trace.jsonl --output ./trace.jsonl`
- **THEN** le code de sortie est 2 et un message d'erreur est écrit sur la sortie d'erreur
- **AND** `trace.jsonl` est inchangé

### Requirement: Les erreurs d'usage et de lecture ont des codes distincts
Le système SHALL se terminer avec le code 2 et un message sur la sortie d'erreur en cas d'erreur d'usage (fichier manquant, option inconnue, argument en trop, `--output` sans valeur). Il SHALL se terminer avec le code 1 et un message sur la sortie d'erreur lorsque la source est absente, illisible ou est un répertoire, ou lorsque l'écriture de `--output` est impossible. Les messages d'erreur ne SHALL reproduire aucun contenu du transcript.

#### Scenario: Fichier non fourni
- **WHEN** l'utilisateur exécute `asi normalize`
- **THEN** le code de sortie est 2
- **AND** la sortie d'erreur indique l'usage attendu
- **AND** la sortie standard est vide

#### Scenario: Option inconnue
- **WHEN** l'utilisateur exécute `asi normalize fixtures/session-01-r.jsonl --bidon`
- **THEN** le code de sortie est 2 et la sortie standard est vide

#### Scenario: Source introuvable
- **WHEN** l'utilisateur exécute `asi normalize inexistant.jsonl`
- **THEN** le code de sortie est 1
- **AND** la sortie standard est vide et la sortie d'erreur décrit le problème

#### Scenario: Source répertoire
- **WHEN** l'utilisateur exécute `asi normalize fixtures`
- **THEN** le code de sortie est 1

### Requirement: La commande est locale et déterministe
Le système SHALL réaliser la normalisation sans accès réseau, sans exécuter ni interpréter le contenu du transcript et sans lire aucun fichier autre que la source. Deux exécutions successives sur la même source SHALL produire des sorties identiques octet pour octet.

#### Scenario: Reproductibilité de la CLI
- **WHEN** `asi normalize fixtures/session-01-r.jsonl` est exécuté deux fois
- **THEN** les deux sorties standard sont identiques

#### Scenario: Aucune dépendance d'exécution ajoutée
- **WHEN** `package.json` est inspecté après le change
- **THEN** il ne contient toujours aucune entrée `dependencies`

