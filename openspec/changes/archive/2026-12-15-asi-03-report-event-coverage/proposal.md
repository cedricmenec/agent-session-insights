## Why

Backlog item **ASI-03** : la prise en charge des événements est volontairement limitée (`user` et `assistant` seulement) et doit évoluer à partir de lacunes **observables**. Aujourd'hui le bilan liste les enregistrements et blocs non interprétés un par un, mais ne répond pas à deux questions de contributeur : *quels types restent à traiter ?* et *que représentent les lignes comptabilisées par rapport aux événements réellement compris ?* Un « 19 lignes reconnues » peut être lu à tort comme « 19 lignes comprises », alors que « reconnu » n'établit que la structure.

Intention : rendre les types **inconnus, partiellement reconnus, exclus et invalides** faciles à identifier, **sans exposer de contenu sensible**. Signal de réussite : un contributeur sait quels types restent à traiter et distingue les lignes comptabilisées des événements compris.

## What Changes

- **Trace canonique** (`coverage`, ajouts non destructifs, `schema_version` inchangée) :
  - `coverage.events` : nombre d'événements par `mapping_status` (reconnu, partiellement reconnu, inconnu, malformé, exclu volontairement) et total ;
  - `coverage.record_types` : agrégat par type brut d'enregistrement (lignes par statut, motifs, présence dans le catalogue §2.1) ;
  - `coverage.block_types` : agrégat par rôle et type de bloc de contenu (blocs par statut).
- **Pack** (section « Couverture et limites », rubriques ajoutées, rubriques existantes conservées) :
  - « Lecture du bilan » : définit lignes comptabilisées, « reconnu » (structure interprétée, sens non évalué) et « à traiter » ;
  - « Événements par statut » : distingue les événements reconnus, partiels, inconnus, malformés et exclus ;
  - « Types d'enregistrements reconnus ou exclus » / « à traiter » et « Types de blocs reconnus ou exclus » / « à traiter » : comptes par statut, motifs, catalogue (catalogué non pris en charge / hors catalogue), premières références `E` (liste bornée, reste signalé) ;
  - les types bruts affichés dans le bilan sont **bornés** : un type long ou aux caractères atypiques n'est pas reproduit (longueur et références indiquées).
- Régénération de `examples/session-evidence-01-r.md`, mise à jour du `README.md`, de l'index du backlog (ASI-03 `En cours`, change associé).

**Hors périmètre** :
- reconnaître de nouveaux types d'événements (ASI-04 à ASI-08) ; le bilan *signale* seulement les lacunes ;
- nouvelle commande ou option CLI (`asi coverage`, filtres, ergonomie : ASI-10) ;
- métriques de session (ASI-09), protection ou masquage de contenus (ASI-11) ;
- changement de format de la chronologie, de la table de correspondance ou de `schema_version` ;
- jugement de qualité (« bonne couverture », seuils, pourcentages interprétatifs) : le bilan reste mécanique.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `session-trace-normalization`: la trace SHALL publier un bilan de couverture agrégé (événements par statut, types d'enregistrements, types de blocs).
- `session-evidence-pack`: la section « Couverture et limites » SHALL distinguer lignes comptabilisées et événements, désigner les types à traiter et borner l'affichage des types bruts.

## Impact

- Fichiers modifiés : `src/normalize.js` (agrégation pure), `src/render-pack.js` (nouvelles rubriques), `test/normalize.test.js`, `test/render-pack.test.js`, `examples/session-evidence-01-r.md`, `README.md`, `backlog/index.md`.
- Fixtures : un fichier synthétique ajouté dans `fixtures/edge/` pour les types hors catalogue, atypiques et blocs partiels.
- Dépendances : aucune.
- Garde-fous : local, déterministe, source en lecture seule, sans LLM ni réseau ; aucun contenu de trace nouveau n'est exposé (uniquement types bornés, motifs fixes, comptes, références) ; contenu traité comme donnée.
