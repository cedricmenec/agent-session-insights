## Context

Après ASI-01 à ASI-03, `normalizeTranscript` ne normalise que les enregistrements `user` et `assistant` ; tout autre `type` devient un `unknown.record`. `isCompactSummary` produit déjà un `interaction.synthetic_message` (acteur `harness`), donc jamais humain, mais sans nom canonique. Les `system/compact_boundary` et les `attachment` sont signalés comme `not_supported_yet`.

Le catalogue (§2.2, §2.3, §2.4) propose `context.compaction_summary`, `context.compacted` et des familles `context.*` pour les attachements. Ses formes sont **empiriques** ([C1][C2][C4]) : aucune trace réelle n'est versionnée et les fixtures sont synthétiques. La reconnaissance doit donc reposer sur des discriminants simples et ne pas dépendre de la forme complète des payloads.

ASI-04 est le premier item qui dispatche sur un **sous-type** (`system.subtype`, `attachment.type`). ASI-05 à ASI-08 réutiliseront le même mécanisme : il doit être extensible par simple ajout d'une entrée de table.

## Goals / Non-Goals

**Goals :**
- reconnaître la frontière de compaction, le résumé de compaction et un ensemble fermé d'attachements d'injection de contexte, distincts des messages humains ;
- exposer provenance (ligne, bloc, uuid, discriminant brut) et limites (contenu non repris, résumé non vérifié, historique possiblement absent) ;
- garder `coverage` cohérent (invariants lignes/blocs/événements) et rendre les sous-types non pris en charge visibles ;
- poser une table de dispatch par sous-type réutilisable.

**Non-Goals :** autres attachements et sous-types `system`, type racine `summary`, médias, graphe de parenté, lien frontière ↔ résumé par proximité, reproduction de contenu ou de chemins (ASI-11), nouvelle commande CLI.

## Decisions

### D1. Trois `canonical_kind`, un seul schéma de trace
- `context.compacted` : ligne `system` avec `subtype = "compact_boundary"`.
- `context.compaction_summary` : texte `user` avec `isCompactSummary === true` (remplace `interaction.synthetic_message` pour ce cas).
- `context.injected` : ligne `attachment` dont `attachment.type` appartient à `CONTEXT_ATTACHMENT_TYPES`.

`schema_version` reste `1` (décision validée) : les clés de `coverage` existantes ne changent pas ; seul le `canonical_kind` du résumé de compaction passe de `interaction.synthetic_message` à `context.compaction_summary`. C'est un changement de valeur d'un identifiant de conception (le catalogue précise qu'ils sont des propositions), documenté dans le spec ; un consommateur qui comptait les messages synthétiques les compte désormais sans les résumés de compaction.

Alternative écartée : conserver `interaction.synthetic_message` avec un discriminant `compact_summary`. Cela laisserait le résumé dans les comptes de messages et ne tiendrait pas la promesse « événements de contexte distingués des interventions ».

La précédence existante de `classifyUserText` est conservée : `origin.kind = "human"` l'emporte (attribution explicite) ; sinon `isCompactSummary` donne `context.compaction_summary`, avant `isMeta` et les origines non humaines. Le `source.discriminator` reste la valeur brute d'`origin.kind` lorsqu'elle existe.

### D2. Dispatch par sous-type : table de définitions
`src/normalize.js` définit :

```
SYSTEM_SUBTYPES      = { compact_boundary: normalizeCompactBoundary }
CONTEXT_ATTACHMENTS  = Set(hook_additional_context, nested_memory, file,
                           compact_file_reference, edited_text_file,
                           mcp_instructions_delta, session_context, environment)
```

Une ligne `system` : sous-type chaîne présent dans la table → fonction dédiée ; chaîne absente de la table → `unknown.record` motif `unsupported_subtype` ; absent ou non chaîne → `missing_subtype`. Une ligne `attachment` : `attachment` objet avec `type` chaîne dans l'ensemble → `context.injected` ; autre chaîne → `unsupported_attachment_type` ; absent → `missing_attachment_type`. Le sous-type brut est recopié dans `source.discriminator` des `unknown.record` correspondants (cela rend les sous-types inconnus visibles, sans contenu).

`system` et `attachment` restent « catalogués » (`catalogued = true`) mais ne sont plus `not_supported_yet` : le motif décrit désormais le sous-type. La constante exportée `CATALOGUED_UNSUPPORTED_TYPES` perd ces deux entrées ; un ensemble `SUPPORTED_TYPES` distinct sert à calculer `catalogued`.

Le choix de l'ensemble d'attachements est un périmètre, pas une affirmation sur Claude Code : les autres types (`skill_listing`, `plan_mode`, `command_permissions`, `hook_success`, `queued_command`, `task_status`, etc.) sont laissés `unknown` pour les items dédiés.

### D3. `context.compacted` : métadonnées facultatives et bornées
Le payload est `{ trigger, pre_tokens, post_tokens, logical_parent_uuid }`, chaque valeur `null` par défaut. Source : `compactMetadata` (`trigger`, `preTokens`, `postTokens`) et `logicalParentUuid` de la ligne. Règles :
- `trigger` n'est repris que si c'est une chaîne conforme à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$` ;
- `pre_tokens` et `post_tokens` ne sont repris que si ce sont des entiers positifs ou nuls finis ; ce sont des valeurs rapportées, jamais sommées ni recalculées ;
- `logical_parent_uuid` n'est repris que s'il s'agit d'une chaîne (copiée telle quelle) ;
- `compactMetadata` absent → `recognized` (rien à reprendre, rien de perdu) ; `compactMetadata` présent mais non objet, ou un champ présent de type inattendu → la ligne et l'événement sont `partially_recognized` et le payload porte `metadata_omitted: [noms de champs ignorés]` (noms fixes de la CLI, jamais de valeurs) ;
- tout autre contenu de la ligne (`content`, texte de message) est ignoré : rétention `metadata_only`.

Acteur `harness`, confiance `explicit`, `evidence_basis = "direct"`. Les identifiants (`uuid`, `parentUuid`, horodatage, session) sont recopiés comme pour les autres événements.

Alternative écartée : refuser (`unknown`) toute frontière dont `compactMetadata` est inattendu. On perdrait la frontière elle-même, alors que le discriminant suffit à l'établir.

### D4. `context.injected` : métadonnées seulement, jamais de contenu ni de chemin
Rétention `metadata_only`, statut `recognized`. Payload : `{ attachment_type, size_bytes, hook_name, hook_event, tool_use_id }` ; `attachment_type` est le type brut (déjà dans l'ensemble fermé, donc sûr) ; `size_bytes` est la taille en octets UTF-8 de l'objet `attachment` sérialisé en JSON compact (déterministe) ; `hook_name`, `hook_event` (depuis `hookName`, `hookEvent`) et `tool_use_id` (depuis `toolUseID`) ne sont repris que s'ils sont des chaînes conformes à la regex bornée de D3, sinon `null`. `source.discriminator = attachment.type`. Acteur `harness`, confiance `explicit`.

Un attachement injecté n'établit pas que l'agent l'a lu ou utilisé (catalogue §2.4) ; le pack le dit.

Alternative écartée : reprendre les chemins de fichiers (`file`, `edited_text_file`, `nested_memory`). Utile à l'analyse mais sensible (chemins personnels) ; le traitement de la protection des exports relève d'ASI-11. L'alternative d'un extrait de contenu est écartée pour la même raison et parce que le contenu injecté peut contenir des instructions complètes (mémoire, hooks).

### D5. Couverture : les événements non-message sortent de `block_types`, nouvel agrégat `coverage.subtypes`
`summarizeCoverage` n'ajoute à `block_types` que les événements dont `source.record_type` est `user` ou `assistant` (les `unknown.record` en étaient déjà exclus). L'invariant « somme des statuts de `block_types` = `coverage.blocks` » est conservé tel quel ; `coverage.blocks` ne compte toujours que les blocs de messages.

Nouvel agrégat :

```
subtypes: [ { record_type, subtype, events, recognized, partially_recognized,
              unknown, intentionally_excluded } ]
```

Il contient une entrée par couple (`record_type`, `subtype`) pour les lignes `system` et `attachment` valides (objets JSON), `subtype` étant `source.discriminator` (`null` si absent ou non chaîne). Chaque ligne `system` ou `attachment` produisant exactement un événement, la somme des `events` de `subtypes` pour un `record_type` égale `lines` de l'entrée correspondante de `record_types`. Tri : `record_type` puis `subtype` croissants, `null` en dernier. Pas de motif ici : les motifs restent agrégés dans `record_types.reasons`.

Alternative écartée : redéfinir `coverage.blocks` pour inclure les événements non-message. Cela changerait le sens d'une clé existante, contraire à la rétrocompatibilité annoncée.

### D6. Rendu du pack
- `KIND_LABELS` : « Frontière de compaction », « Résumé de compaction (texte généré par le harnais) », « Contexte injecté par le harnais ».
- `context.compacted` : métadonnées « Déclencheur », « Tokens avant » et « Tokens après » (« rapportés par la source »), « Parent logique » lorsqu'ils existent ; `metadata_omitted` est listé ; pas de corps.
- `context.compaction_summary` : texte encadré comme les autres messages ; métadonnée « Nature : texte généré, non vérifié ».
- `context.injected` : « Type d'attachement », « Taille », « Hook », « Événement de hook », « Appel » ; « Contenu non repris : contexte injecté (métadonnées seulement) » ; pas de corps.
- `unknown.record` : ajoute « Sous-type : … » (borné comme les autres types bruts) quand `source.discriminator` existe.
- Section « Couverture et limites » : nouveau compte d'événements (frontières, résumés, injections), rubrique « Contexte et compaction » (références ; injections par type ; limites présentes seulement si l'événement correspondant existe), rubrique « Sous-types (système, attachement) » dérivée de `coverage.subtypes` avec statuts et références, `UNSUPPORTED_CAPABILITIES` sans « compactage » ni « contexte injecté » mais accompagnée d'une ligne indiquant que seuls les sous-types listés sont extraits.

Limites formulées mécaniquement, jamais comme déduction : « Un résumé de compaction est un texte généré par le harnais : ce n'est ni un fait vérifié ni un message humain. » ; « L'historique antérieur à une frontière de compaction peut être absent ou partiel dans la source. » ; « Un contexte injecté prouve que le harnais l'a ajouté, pas que l'agent l'a lu ou utilisé ; son contenu n'est pas repris. » ; « Aucun lien frontière ↔ résumé n'est déduit de leur proximité. »

### D7. Documentation et fixtures
`fixtures/edge/context-events.jsonl` couvre : frontière bien formée, frontière sans métadonnées, frontière aux métadonnées malformées, résumé de compaction, un attachement de chaque type de l'ensemble (dont un hook avec nom et événement), un attachement d'un type inconnu, un attachement sans type, un `system` d'un sous-type inconnu et un sans sous-type. Contenus fictifs et marqués (jamais de trace réelle). Le catalogue est annoté d'un statut d'implémentation ; `README.md` décrit la reconnaissance et ses limites.

## Risks / Trade-offs

- [Les formes de `compactMetadata` et des attachements ne sont pas confirmées sur trace réelle] → reconnaissance par discriminant seul, métadonnées facultatives, `partially_recognized` plutôt que rejet ; la procédure de test sur une session réelle est documentée au README.
- [Changement du `canonical_kind` d'un événement existant sans changer `schema_version`] → assumé et documenté dans le spec ; la valeur est un identifiant de conception, pas une clé de structure.
- [Ensemble d'attachements fermé : un type de contexte absent apparaît « à traiter »] → c'est le comportement voulu : visible dans « Sous-types » et « Types d'enregistrements à traiter ».
- [`size_bytes` recalculé depuis le JSON recompacté, pas depuis les octets du fichier] → documenté comme taille de l'objet sérialisé ; valeur indicative, déterministe.
- [Pack plus long] → rubriques vides affichées « aucun » ; limites conditionnelles.
- [Tests existants utilisant `attachment` comme type non pris en charge] → migrés vers `progress` (toujours `not_supported_yet`).
