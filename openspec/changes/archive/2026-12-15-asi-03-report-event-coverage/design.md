## Context

ASI-01/02 produisent une trace avec `coverage = { lines, blocks, tool_correlation, line_dispositions }` et un pack dont la section « Couverture et limites » liste les enregistrements et blocs non interprétés *événement par événement*. Il manque une vue **agrégée par type** et une distinction explicite entre **ligne comptabilisée** et **événement compris**. Les types connus du catalogue (§2.1) hors `user`/`assistant` sont tous `unknown` avec le motif `not_supported_yet` ; les autres `unrecognized_type` ; ce signal existe sur chaque événement mais n'est pas agrégé.

Contraintes (AGENTS.md) : local, déterministe, source en lecture seule, sans LLM, zéro dépendance, contenu de trace = donnée non fiable, rien d'ignoré en silence.

## Goals / Non-Goals

**Goals :** un contributeur lit, dans le pack ou la trace, quels types (enregistrements et blocs) sont à traiter, pourquoi, et où les retrouver (`E`) ; il distingue les lignes comptabilisées des événements reconnus ; aucune fuite de contenu sensible dans cette vue.

**Non-Goals :** nouveaux types reconnus, nouvelle commande CLI, métriques, masquage (ASI-11), jugement qualitatif.

## Decisions

### D1. Agrégation dans la trace, rendu dans le pack
`normalizeTranscript` calcule les agrégats (fonction pure) et `coverage` les publie ; le rendu les met en forme et ne retraite que les références `E` (dérivées des événements). Ainsi `asi normalize` et `asi export` partagent la même vérité, et le pack reste une fonction de la seule trace.

Alternative écartée : tout calculer dans le rendu à partir des événements. Le bilan resterait inaccessible aux consommateurs de la trace JSON et dupliquerait la logique des statuts.

### D2. Forme des ajouts à `coverage`
```
events:       { total, recognized, partially_recognized, unknown, malformed, intentionally_excluded }
record_types: [ { record_type, catalogued, lines, recognized, partially_recognized,
                  unknown, intentionally_excluded, malformed, reasons: { <motif>: n } } ]
block_types:  [ { role, block_type, events, recognized, partially_recognized,
                  unknown, intentionally_excluded } ]
```
- `events` compte `mapping_status` ; `total = events.length`, somme des statuts = `total`.
- `record_types` : une entrée par type brut observé (`null` pour une ligne sans type chaîne exploitable ou malformée). `lines` = somme des cinq statuts ; `catalogued` vaut `true` pour `user`, `assistant` et les types du catalogue, `false` pour un autre type chaîne, `null` pour `record_type = null`. `reasons` agrège les motifs des événements `unknown.record` de la ligne. Tri : `record_type` croissant, `null` en dernier ; clés de `reasons` triées.
- `block_types` : une entrée par (`role` = `source.record_type`, `block_type`). Le type est déduit du `canonical_kind` (`text`, `tool_use`, `tool_result`, `thinking`/`redacted_thinking` via `source.discriminator`, ou `payload.block_type` pour un bloc inconnu, `null` s'il est absent). Somme des entrées = `coverage.blocks` ; les `unknown.record` n'y figurent pas.
- Rétrocompatibilité : clés ajoutées uniquement ; `schema_version` reste `1` (aucune clé existante n'est modifiée ou retirée).

Les listes ne portent pas de numéros de ligne : les références vivent dans le pack (`E`) et dans `line_dispositions`/`events` de la trace.

### D3. « Compris » n'est pas affirmé
Le vocabulaire du pack reste « reconnu » (structure interprétée). La rubrique « Lecture du bilan » le dit explicitement : une ligne comptabilisée n'est pas un événement compris ; le sens du contenu n'est pas évalué ; une attribution heuristique reste une hypothèse. La distinction demandée par l'item est rendue par trois niveaux visibles : lignes (comptabilisées → statut), événements (par statut) et types (reconnus / à traiter). Aucun pourcentage ni jugement.

### D4. « À traiter » = tout ce qui n'est pas pleinement reconnu
Un type est « à traiter » si au moins une ligne ou un bloc est `unknown`, `partially_recognized` ou `malformed`. Les types `intentionally_excluded` (raisonnement) vont avec les reconnus (rubrique « reconnus ou exclus ») : c'est un choix de conception, pas une lacune. Le motif porte la nature de la lacune : `not_supported_yet` (catalogué, à implémenter), `unrecognized_type` (hors catalogue : candidat à enrichir le catalogue), `missing_type`, `unexpected_content_shape`, `invalid_json`, `not_an_object`, `incomplete_last_line`. Chaque entrée indique aussi `catalogue : oui/non`.

Tri d'affichage (déterministe) : lacunes décroissantes, puis type croissant (`null` en dernier).

### D5. Références bornées, reste signalé
Chaque entrée « à traiter » liste au plus 5 références `E` (événements `unknown.record` pour les enregistrements ; événements non reconnus ou partiels pour les blocs), suivies de « +N autres » s'il en reste. C'est la seule troncature du bilan ; elle est signalée, et les listes exhaustives (« Enregistrements non interprétés », « Blocs non interprétés », « Blocs omis dans les résultats ») restent présentes.

### D6. Pas de contenu sensible : types bornés
Un type brut est une donnée non fiable (un attaquant ou une fuite peut y placer un secret ou une instruction). Dans la section « Couverture et limites » (rubriques nouvelles **et** existantes), un type n'est reproduit que s'il correspond à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$` ; sinon l'affichage est `(type non affiché : N caractères)`, la longueur étant comptée en points de code, et les références restent indiquées. Les motifs sont un vocabulaire fixe de la CLI ; les clés de premier niveau et le contenu ne sont pas repris dans les agrégats. La chronologie conserve ses règles d'encadrement existantes (code en ligne protégé) : seule la vue de bilan est durcie.

Alternative écartée : masquer tout type hors catalogue. Cela cacherait précisément le signal recherché (nouveaux types à traiter).

### D7. Pas de nouvelle commande
Le bilan est consultable via `asi export` (pack) et `asi normalize` (trace). Une commande dédiée relève d'ASI-10 ; elle n'est pas nécessaire à la valeur attendue.

## Risks / Trade-offs

- Pack plus long : quatre rubriques ajoutées. Atténué par des rubriques vides « aucun » et un ordre stable.
- Redondance partielle avec les listes exhaustives existantes : voulue (vue agrégée vs détail).
- Un type légitime atypique (≥ 65 caractères) n'est pas affiché : son identification passe par la référence `E` et la trace.
