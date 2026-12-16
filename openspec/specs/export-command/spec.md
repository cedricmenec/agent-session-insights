# export-command Specification

## Purpose
Commande `asi export` : écrit le Session Evidence Pack sur la sortie standard ou dans `--output`, codes de sortie, source en lecture seule, déterminisme (ASI-02).
## Requirements
### Requirement: asi export écrit l'Evidence Pack sur la sortie standard
Le système SHALL fournir la commande `asi export <fichier>` qui lit le transcript JSONL désigné, le normalise et écrit sur la sortie standard l'Evidence Pack (Markdown UTF-8 terminé par un saut de ligne), sans autre sortie sur ce flux, puis se termine avec le code 0, y compris lorsque la source contient des lignes malformées ou inconnues.

#### Scenario: Export de la fixture
- **WHEN** l'utilisateur exécute `asi export fixtures/session-01-r.jsonl`
- **THEN** la sortie standard est un document Markdown commençant par le titre « Session Evidence Pack »
- **AND** elle contient les références `E01` à `E19`
- **AND** le code de sortie est 0

#### Scenario: Fichier avec lignes invalides
- **WHEN** le fichier contient une ligne JSON invalide
- **THEN** le pack est produit et signale cette ligne dans « Couverture et limites »
- **AND** le code de sortie est 0

### Requirement: --output persiste le pack dans un fichier
Lorsque `--output <fichier>` est fourni, le système SHALL écrire le pack dans ce fichier, après la réussite de la lecture et du rendu, avec un contenu identique à celui qu'aurait reçu la sortie standard. La sortie standard SHALL alors ne contenir aucun pack. Sans `--output`, aucun fichier ne SHALL être écrit.

#### Scenario: Écriture dans un fichier
- **WHEN** l'utilisateur exécute `asi export fixtures/session-01-r.jsonl --output pack.md`
- **THEN** `pack.md` contient le pack
- **AND** la sortie standard est vide
- **AND** le code de sortie est 0

#### Scenario: Aucune écriture implicite
- **WHEN** l'utilisateur exécute `asi export fixtures/session-01-r.jsonl` sans `--output`
- **THEN** aucun fichier n'est créé

#### Scenario: Aucune écriture en cas d'échec de lecture
- **WHEN** la source est introuvable et `--output pack.md` est fourni
- **THEN** `pack.md` n'est pas créé

### Requirement: La source n'est jamais modifiée par l'export
Le système SHALL ouvrir la source en lecture seule et SHALL refuser (code 2, aucune écriture) un `--output` qui désigne la source, qu'il soit exprimé par un chemin relatif, absolu ou différant seulement par la casse sous Windows.

#### Scenario: Source inchangée
- **WHEN** `asi export` est exécuté sur un fichier
- **THEN** la taille et le SHA-256 de ce fichier sont identiques avant et après

#### Scenario: Sortie identique à la source
- **WHEN** l'utilisateur exécute `asi export trace.jsonl --output ./trace.jsonl`
- **THEN** le code de sortie est 2 et un message d'erreur est écrit sur la sortie d'erreur
- **AND** `trace.jsonl` est inchangé

### Requirement: Les erreurs d'usage et de lecture de export ont des codes distincts
Le système SHALL se terminer avec le code 2 et un message sur la sortie d'erreur en cas d'erreur d'usage (fichier manquant, option inconnue, argument en trop, `--output` sans valeur ou répété), et avec le code 1 lorsque la source est absente, illisible ou est un répertoire, ou lorsque l'écriture de `--output` est impossible. La sortie standard SHALL être vide en cas d'erreur. Les messages d'erreur ne SHALL reproduire aucun contenu du transcript.

#### Scenario: Fichier non fourni
- **WHEN** l'utilisateur exécute `asi export`
- **THEN** le code de sortie est 2
- **AND** la sortie d'erreur indique l'usage de `asi export`
- **AND** la sortie standard est vide

#### Scenario: Option inconnue
- **WHEN** l'utilisateur exécute `asi export fixtures/session-01-r.jsonl --bidon`
- **THEN** le code de sortie est 2 et la sortie standard est vide

#### Scenario: Source introuvable
- **WHEN** l'utilisateur exécute `asi export inexistant.jsonl`
- **THEN** le code de sortie est 1
- **AND** la sortie standard est vide

#### Scenario: Source répertoire
- **WHEN** l'utilisateur exécute `asi export fixtures`
- **THEN** le code de sortie est 1

### Requirement: La commande export est locale et déterministe
Le système SHALL réaliser l'export sans accès réseau, sans exécuter ni interpréter le contenu du transcript, sans lire aucun fichier autre que la source et sans ajouter de dépendance d'exécution. Deux exécutions successives sur la même source SHALL produire des sorties identiques octet pour octet.

#### Scenario: Reproductibilité de la CLI
- **WHEN** `asi export fixtures/session-01-r.jsonl` est exécuté deux fois
- **THEN** les deux sorties standard sont identiques

#### Scenario: Aucune dépendance d'exécution
- **WHEN** `package.json` est inspecté après le change
- **THEN** il ne contient aucune entrée `dependencies`

### Requirement: normalize n'est pas modifiée
Le système SHALL conserver le comportement observable de `asi normalize` : mêmes sorties, mêmes codes de sortie et mêmes messages d'usage.

#### Scenario: Non-régression de normalize
- **WHEN** les tests de `asi normalize` existants sont exécutés après le change
- **THEN** ils réussissent sans modification de leurs attentes
