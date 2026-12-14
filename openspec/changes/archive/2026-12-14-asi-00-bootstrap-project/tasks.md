## 1. Paquet et structure

- [x] 1.1 Créer `package.json` : `name`, `version`, `private`, `type: module`, `engines.node >= 20.19`, `bin.asi` vers `src/cli.js`, scripts `start` et `test` (`node --test`), sans `dependencies`
- [x] 1.2 Vérifier que `npm install` s'exécute sans erreur et n'installe aucun paquet

## 2. CLI minimale

- [x] 2.1 Créer `src/cli.js` (shebang) gérant `--help` (aide, mention « aucune commande d'analyse disponible », code 0) et `--version` (version lue depuis `package.json`, code 0)
- [x] 2.2 Vérifier manuellement `node src/cli.js --help`, `--version` et `npm start -- --help`

## 3. Tests

- [x] 3.1 Créer `test/cli.test.js` : tests de `--help` et `--version` via processus enfant (sortie et code de sortie)
- [x] 3.2 Créer `test/package.test.js` : absence de `dependencies` et présence de `engines.node`
- [x] 3.3 Créer `test/fixtures.test.js` : chaque ligne non vide de `fixtures/session-01-r.jsonl` est un objet JSON, erreur citant le numéro de ligne
- [x] 3.4 Exécuter `npm test` et vérifier le succès ; exécuter la suite sous Node 20.19 si disponible (non disponible : seul Node 24.12 est installé ; vérification sous 20.19 à faire par CI ou un contributeur)

## 4. Documentation et suivi

- [x] 4.1 Mettre à jour le README : prérequis effectifs, `npm install`, `npm test`, lancement de `asi`, état du projet
- [x] 4.2 Vérifier `openspec validate asi-00-bootstrap-project` et `openspec instructions` (contexte et règles bien chargés)
- [x] 4.3 Contrôler le backlog : ASI-00 `En cours`, change `asi-00-bootstrap-project` (l'archivage final suit les instructions de `backlog/index.md`)
