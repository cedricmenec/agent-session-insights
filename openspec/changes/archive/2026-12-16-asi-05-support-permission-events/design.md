## Context

ASI-04 a posé un dispatch par sous-type (`system.subtype`, `attachment.type`) et ASI-15 l'a étendu. `permission-mode` est un type **racine** catalogué (§2.1, P0) mais non pris en charge ; `command_permissions` est un attachement catalogué (§2.4, P1, « jamais une décision humaine présumée »). Le catalogue (§2.5) définit `permission.mode_observed`, `permission.requested` et `permission.decided`, ces deux derniers exigeant une demande ou décision **explicite avec sa source**. Aucune fixture ni source du dépôt n'établit qu'une telle forme existe dans le transcript. Les formes de `permission-mode` (`permissionMode`) et de `command_permissions` sont empiriques et non confirmées sur trace réelle.

## Goals / Non-Goals

**Goals :**
- rendre visibles les modes de permission déclarés et les attachements de règles de commande, avec provenance et limites ;
- permettre au lecteur de distinguer ce qui est observé (un mode déclaré à la ligne N) de ce qui ne l'est pas (décision, origine humaine ou automatique) ;
- rester extensible : une future demande/décision explicite s'ajoutera par une entrée de table.

**Non-Goals :** `permission.requested`/`permission.decided`, détection de refus dans les résultats d'outils, changement de mode dérivé, interprétation de `plan`, type racine `mode`, refus de hook et de modèle, reprise de noms de règles ou de chemins.

## Decisions

### D1. Deux `canonical_kind`, schéma de trace inchangé
- `permission.mode_observed` : ligne racine `type = "permission-mode"`.
- `permission.rules_observed` : ligne `attachment` de `attachment.type = "command_permissions"`.

`schema_version` reste `1`. Le nom `permission.rules_observed` est une proposition de conception (le catalogue ne nomme pas de kind pour `command_permissions`) ; il est annoté comme tel dans le catalogue. Alternative écartée : réutiliser `context.injected` pour `command_permissions`. Cela noierait un signal de permission dans le contexte injecté et contredirait la séparation voulue par ASI-05.

### D2. Valeur du mode : brute, bornée, sans ensemble fermé
`payload = { permission_mode, metadata_omitted? }`. `permission_mode` provient de `permissionMode` de la ligne, repris uniquement s'il passe `safeValue` (regex bornée d'ASI-04). Aucun ensemble fermé de valeurs : le catalogue n'en liste aucun, et en figer un reviendrait à affirmer des faits non vérifiés. Valeur absente ou non conforme → événement `partially_recognized`, `permission_mode = null`, `metadata_omitted = ["permissionMode"]`. Le type `permission-mode` est reconnu par son discriminant seul. Aucune interprétation : `plan`, `bypassPermissions` ou autre ne produit aucun événement supplémentaire (ASI-07).

Acteur `harness`, confiance `explicit`, `evidence_basis = direct`, rétention `metadata_only`. Le champ `source.discriminator` vaut `permission-mode`.

Alternative écartée : `unknown.record` pour une valeur absente. On perdrait un enregistrement dont le type est établi ; `partially_recognized` le garde visible comme lacune.

### D2bis. Champ `permissionMode` des lignes `user`
Une session réelle porte le mode non pas en enregistrement racine mais en champ `permissionMode` d'une ligne `user` (1 ligne sur 21, valeur `auto`) ; aucun enregistrement `permission-mode` n'y figure. Le catalogue prévoit cette forme (« `permissionMode` ou équivalent »). Une ligne `user` dont `permissionMode` est défini (même invalide) produit un événement `permission.mode_observed` supplémentaire, d'`event_id` `L{ligne}#{n}` où `n` suit le dernier bloc, `source.record_type = "user"`, `source.discriminator = "permissionMode"`, mêmes règles de valeur qu'en D2. Il porte la même provenance (uuid, horodatage, session) que la ligne.

Conséquences : cet événement n'est pas un bloc de message, donc il est **exclu de `coverage.blocks` et `coverage.block_types`** ; son statut est cependant pris en compte dans le statut de la ligne (une valeur invalide rend la ligne `partially_recognized`), pour ne pas masquer la lacune. Le champ est lu sur `user` seulement (le seul cas observé) ; l'ensemble des porteurs possibles reste à confirmer.

Alternative écartée : métadonnée sur l'événement message. Elle mélangerait un état de permission à un message et multiplierait les cas (message à plusieurs blocs, `tool_result`). Un événement séparé garde un seul kind pour les deux sources.

### D3. `permission.rules_observed` : métadonnées minimales
`payload = { size_bytes, allowed_tools_count }`. `size_bytes` : octets UTF-8 de l'objet `attachment` en JSON compact (comme `context.injected`). `allowed_tools_count` : longueur de `attachment.allowedTools` si c'est un tableau, sinon `null`. **Aucun nom, motif ni chemin n'est repris** : les règles du type `Bash(...)` peuvent contenir des commandes ou chemins sensibles (ASI-11). Statut `recognized`, rétention `metadata_only`, acteur `harness`, confiance `explicit`. Le champ `allowedTools` est confirmé comme tableau (vide) sur une session réelle (2 occurrences) ; son absence ou une autre forme donne `null`.

Alternative écartée : reprendre les règles. Utile à l'analyse mais sensible ; renvoyé à ASI-11.

### D4. Dispatch
- Ligne `user` : après les blocs, si `record.permissionMode !== undefined`, ajout de l'événement de D2bis.
- Racine : `permission-mode` rejoint un ensemble `SUPPORTED_TYPES` (donc plus `not_supported_yet`) et est routé vers sa fonction dédiée, avant le motif `not_supported_yet`.
- Attachement : `command_permissions` est ajouté à la table des attachements reconnus, avec sa fonction dédiée ; `CONTEXT_ATTACHMENT_TYPES` reste réservé aux injections de contexte.

### D4bis. `auto_mode` reste inconnu
L'attachement `auto_mode` (drapeaux booléens `autoModeConsentFlow`, `bypass`, etc.) est observé sur trace réelle. Aucune source ne fixe le sens de ces drapeaux ; les interpréter comme « décision automatique » serait une inférence. Il reste `unsupported_attachment_type`, visible dans « Sous-types ». Alternative écartée : un kind `permission.auto_mode_observed` avec les drapeaux recopiés : valeurs non interprétables aujourd'hui, risque de fausse lecture.

### D5. Couverture
Les événements `permission.*` sortent de `coverage.block_types` (déjà limité aux messages `user`/`assistant`). `permission-mode` apparaît dans `coverage.record_types` ; `command_permissions` dans `coverage.subtypes`. Invariants lignes/blocs inchangés (un événement par ligne).

### D6. Pas de changement de mode dérivé
Le catalogue n'autorise un « changement » que si deux états comparables le prouvent. Le dépôt n'a pas d'événement dérivé ; le pack liste les modes observés en ordre de ligne et précise qu'aucun changement n'est déduit. Alternative écartée : un événement `permission.mode_changed` dérivé. Différé à un item dédié si le besoin se confirme.

### D7. Pack : rubrique « Permissions » et limites
Rubrique « Permissions » après « Contexte et compaction » : nombre et références `E` des modes observés (avec la valeur, bornée et en code protégé), des règles observées ; « aucun » si vide. Limites affichées conditionnellement : « Un mode de permission est un état déclaré, pas une décision sur un outil ni une action humaine. » ; « Aucun changement de mode n'est déduit entre deux enregistrements. » ; « Les règles de commande observées ne sont pas reprises. ». Limite **toujours** affichée : « Les demandes et décisions de permission ne sont pas extraites ; un refus d'outil apparaît seulement comme résultat d'outil avec son statut déclaré. Refus de permission, refus de hook et refus du modèle ne sont pas distingués par cette version. ». La mention « permissions » disparaît de la liste des capacités non extraites au profit de cette mention précise.

## Risks / Trade-offs

- [`permission-mode` racine non observé sur trace réelle ; `permissionMode` sur `user` observé une fois ; `command_permissions` observé avec `allowedTools` vide] → reconnaissance par discriminant seul, métadonnées facultatives, valeur absente = `partially_recognized` ; porteurs du champ à confirmer.
- [Un champ `permissionMode` répété sur chaque ligne `user` multiplierait les événements] → accepté (un événement par occurrence, fidèle à la source) ; pas de déduplication, aucun changement déduit.
- [Le lecteur pourrait lire « mode observé » comme « permission accordée »] → libellé « Mode de permission déclaré », limites toujours affichées.
- [Valeur du mode contrôlée par la trace] → regex bornée, rendue en code en ligne protégé, jamais interprétée.
- [Périmètre B ne livre aucune décision, donc le signal de réussite est atteint par l'explicite « non extrait »] → assumé : l'honnêteté prime sur l'inférence.

## Migration Plan

Ajouts non destructifs, `schema_version` inchangé. Les tests qui utilisaient `permission-mode` ou `command_permissions` comme exemple de non pris en charge sont migrés vers un autre type catalogué (ex. `progress`) ou `deferred_tools_delta` selon le cas. Retour arrière : retirer les deux entrées de dispatch.

## Open Questions

- `permissionMode` figure-t-il sur d'autres types de lignes (`assistant`, `attachment`) ? À vérifier sur d'autres sessions.
- Une trace réelle autorisée pourrait-elle confirmer les formes et révéler des demandes/décisions explicites ? À traiter par un item ultérieur ; le README documente comment tester sur une session réelle.
