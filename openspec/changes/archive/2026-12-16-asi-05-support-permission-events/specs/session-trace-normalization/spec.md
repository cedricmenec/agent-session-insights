## ADDED Requirements

### Requirement: Le mode de permission déclaré est reconnu sans être interprété
Le système SHALL normaliser une ligne racine `type = "permission-mode"` (`source.discriminator = "permission-mode"`) et le champ `permissionMode` d'une ligne `user` lorsqu'il est défini (`source.discriminator = "permissionMode"`, événement ajouté après les événements de bloc, exclu de `coverage.blocks`, statut pris en compte dans celui de la ligne) en un événement `permission.mode_observed` (acteur `harness`, confiance `explicit`, `evidence_basis = direct`, rétention `metadata_only`). Le payload SHALL contenir `permission_mode`, valeur de `permissionMode` reprise telle quelle uniquement si c'est une chaîne conforme à `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$`. Aucun ensemble fermé de valeurs ne SHALL être imposé et aucune valeur ne SHALL être interprétée. Lorsque `permissionMode` est absent ou non conforme, la ligne et l'événement SHALL être `partially_recognized`, `permission_mode` SHALL valoir `null` et `metadata_omitted` SHALL valoir `["permissionMode"]`. Le système SHALL ne produire aucun changement de mode dérivé.

#### Scenario: Mode bien formé
- **WHEN** une ligne est `{"type":"permission-mode","permissionMode":"default", ...}`
- **THEN** elle est `recognized` avec un événement `permission.mode_observed` de `permission_mode = "default"`
- **AND** l'acteur est `harness` avec la confiance `explicit`

#### Scenario: Valeur non interprétée
- **WHEN** la valeur est `plan`
- **THEN** seul un événement `permission.mode_observed` de valeur `plan` est produit
- **AND** aucun événement de planification n'est produit

#### Scenario: Mode absent ou atypique
- **WHEN** `permissionMode` est absent, numérique ou de 200 caractères
- **THEN** la ligne est `partially_recognized` avec `permission_mode = null` et `metadata_omitted = ["permissionMode"]`

#### Scenario: Champ permissionMode d'une ligne user
- **WHEN** une ligne `user` à un bloc `text` porte `permissionMode: "auto"`
- **THEN** elle produit l'événement de message `L{n}#0` puis un événement `permission.mode_observed` `L{n}#1` de `permission_mode = "auto"` et de `source.discriminator = "permissionMode"`
- **AND** `coverage.blocks` ne compte que le bloc de message
- **AND** l'événement de permission n'apparaît pas dans `coverage.block_types`

#### Scenario: Champ permissionMode invalide
- **WHEN** une ligne `user` porte `permissionMode` numérique
- **THEN** l'événement `permission.mode_observed` est `partially_recognized` avec `permission_mode = null`
- **AND** la ligne est `partially_recognized`

#### Scenario: Ligne user sans permissionMode
- **WHEN** une ligne `user` ne porte pas `permissionMode`
- **THEN** aucun événement de permission n'est produit pour elle

#### Scenario: Aucun changement déduit
- **WHEN** deux lignes `permission-mode` de valeurs différentes se suivent
- **THEN** la trace contient deux événements `permission.mode_observed` et aucun autre événement de permission

### Requirement: Les règles de commande sont reconnues sans reprendre leur contenu
Le système SHALL normaliser un `attachment` de `attachment.type = "command_permissions"` en un événement `permission.rules_observed` (acteur `harness`, confiance `explicit`, rétention `metadata_only`, statut `recognized`, `source.discriminator = "command_permissions"`). Le payload SHALL être `{ size_bytes, allowed_tools_count }` : `size_bytes` est la taille en octets UTF-8 de l'objet `attachment` sérialisé en JSON compact, `allowed_tools_count` est la longueur de `attachment.allowedTools` si c'est un tableau, `null` sinon. Aucun nom de règle, motif, commande ni chemin ne SHALL être repris. L'événement SHALL n'établir aucune décision ni origine humaine.

#### Scenario: Règles observées
- **WHEN** un attachement `command_permissions` porte `allowedTools` de trois règles fictives
- **THEN** l'événement `permission.rules_observed` a `allowed_tools_count = 3` et une taille
- **AND** aucun texte de règle n'apparaît dans la trace

#### Scenario: Forme inattendue
- **WHEN** `allowedTools` est absent ou n'est pas un tableau
- **THEN** l'événement est `recognized` avec `allowed_tools_count = null`

### Requirement: L'attachement auto_mode reste non interprété
Le système SHALL laisser un `attachment` de type `auto_mode` en `unknown.record` de motif `unsupported_attachment_type`, avec le type brut en `source.discriminator`, sans reprendre ses drapeaux.

#### Scenario: auto_mode
- **WHEN** un `attachment` de type `auto_mode` est normalisé
- **THEN** il est `unknown` avec le motif `unsupported_attachment_type`
- **AND** aucun événement `permission.*` n'est produit

### Requirement: Aucune demande ni décision de permission n'est produite
Le système SHALL ne produire aucun événement `permission.requested` ni `permission.decided` dans cette version. Un refus ou une interruption apparaissant dans un `tool_result` SHALL rester un `tool.result` avec son statut déclaré, sans attribution humaine ou automatique.

#### Scenario: Refus d'outil en texte libre
- **WHEN** un `tool_result` en erreur contient un texte indiquant un refus de permission
- **THEN** il reste un `tool.result` de statut déclaré en erreur
- **AND** aucun événement `permission.*` n'est produit pour cet appel

## MODIFIED Requirements

### Requirement: Les types d'enregistrement non pris en charge sont signalés
Le système SHALL normaliser les enregistrements `user`, `assistant`, `system` (sous-type `compact_boundary`), `attachment` (types d'injection de contexte et `command_permissions`) et `permission-mode`, et SHALL traiter tout autre objet comme `unknown`, avec un événement `unknown.record` portant la valeur brute de `type`, les clés de premier niveau et la taille de la ligne, sans contenu. Le motif SHALL être `not_supported_yet` lorsque le `type` figure parmi les types catalogués dans `docs/reference/claude-code-event-catalog.md` §2.1 autres que `user`, `assistant`, `system`, `attachment` et `permission-mode`, `unrecognized_type` pour un autre type chaîne et `missing_type` en l'absence de `type` chaîne. Un `user` ou un `assistant` dont `message.content` n'est ni une chaîne ni un tableau SHALL être `unknown` avec le motif `unexpected_content_shape`. Les lignes `system` et `attachment` dont le sous-type n'est pas pris en charge suivent l'exigence des sous-types non pris en charge.

#### Scenario: Type catalogué mais pas encore pris en charge
- **WHEN** une ligne est `{"type":"progress", ...}`
- **THEN** elle est `unknown` avec un événement `unknown.record` de motif `not_supported_yet` et `source.record_type = "progress"`

#### Scenario: Type totalement inconnu
- **WHEN** une ligne est `{"type":"nouveau-type", ...}`
- **THEN** elle est `unknown` avec le motif `unrecognized_type`
- **AND** elle est comptée dans `coverage.lines.unknown`

#### Scenario: Objet sans type
- **WHEN** une ligne est un objet sans champ `type`
- **THEN** elle est `unknown` avec le motif `missing_type`

#### Scenario: Forme de contenu inattendue
- **WHEN** une ligne `user` porte un `message.content` numérique ou nul
- **THEN** elle est `unknown` avec le motif `unexpected_content_shape`

#### Scenario: Types pris en charge
- **WHEN** une ligne `{"type":"system","subtype":"compact_boundary"}`, une ligne `attachment` de type `file`, une ligne `attachment` de type `command_permissions` et une ligne `permission-mode` sont normalisées
- **THEN** aucune n'a le motif `not_supported_yet`
