## ADDED Requirements

### Requirement: Les contextes injectés étendus sont rendus sans contenu ni valeur
Le pack SHALL rendre les événements `context.injected` de type `instructions`, `date`, `model`, `deferred_tools_delta` et `agent_listing_delta` comme les autres contextes injectés : libellé « Contexte injecté par le harnais », type d'attachement, taille et « Contenu non repris : contexte injecté (métadonnées seulement) », sans bloc de contenu ni valeur (identifiant de modèle, date, noms d'outils ou d'agents, texte). La rubrique « Contexte et compaction » SHALL compter ces événements par type d'attachement avec leurs références `E`. Un attachement `silent_turn_reminder` SHALL apparaître dans « Sous-types (système, attachement) » comme `unknown` avec sa référence `E`.

#### Scenario: Types ajoutés dans le pack
- **WHEN** la source contient un attachement de chacun des cinq types, avec des valeurs fictives
- **THEN** le pack contient cinq entrées « Contexte injecté par le harnais » indiquant le type, la taille et « Contenu non repris »
- **AND** aucune valeur fictive n'apparaît dans le pack
- **AND** « Contexte et compaction » indique chacun des cinq types ×1 avec sa référence `E`

#### Scenario: Type écarté visible
- **WHEN** la source contient un attachement `silent_turn_reminder`
- **THEN** « Sous-types (système, attachement) » liste `attachment` / `silent_turn_reminder` comme inconnu avec sa référence `E`
