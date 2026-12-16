## Context

Après ASI-04, ASI-05 et ASI-15, `normalizeTranscript` dispatche déjà les `attachment` par type (`CONTEXT_ATTACHMENT_TYPES`, `command_permissions`). Les signaux d'Agent Skills sont tous hors de la table : `skill_listing`, `skill_mention` et `invoked_skills` sont des `unknown.record` (`unsupported_attachment_type`), l'appel `Skill` est un `tool.requested` comme un autre et une slash command est un `interaction.human_message` ordinaire.

Formes observées sur sessions réelles (clés seulement ; aucune trace versionnée) :

```
skill_listing    attachment { names[65], digests[65], skillCount, isInitial, content(25 Ko) }
                 présent dès le début de session, et reparaît après une reprise
skill_mention    attachment { skillName }            ← juste après un texte humain (×2)
invoked_skills   attachment { skills[{ name, path, content }] }   (×1)
Skill (outil)    tool_use { name:"Skill", input:{ skill, args } } → tool_result "Launching skill: X"
                 puis un `user` isMeta portant le corps de la skill
slash command    user origin.kind=human, content chaîne :
                 <command-message>x</command-message><command-name>/x</command-name><command-args>…
                 puis un `user` isMeta (corps de la commande/skill)
```

Contrainte existante : la spécification « Les acteurs sont attribués avec leur niveau de confiance » interdit de rechercher des balises textuelles pour qualifier l'origine d'un message. La slash command est le seul signal d'invocation humaine et n'existe que sous forme de balises dans le texte : l'exception est assumée et bornée (D4).

## Goals / Non-Goals

**Goals :**
- distinguer disponibilité (listing), mention, invocation par l'outil, invocation par slash command et état d'invocation rapporté ;
- ne reprendre ni contenu de skill, ni chemin, ni inventaire de noms ;
- ne dupliquer aucun événement : l'appel `Skill` et la slash command restent portés par leurs événements existants, enrichis ;
- garder `coverage` cohérent et rendre chaque limite explicite dans le pack.

**Non-Goals :** `dynamic_skill`, outils `ListSkills`/`SearchSkills`/`SuggestSkills`/`propose_skills`, lecture des `SKILL.md`, liens déduits par proximité, corroboration par le listing, distinction commande intégrée / personnalisée / skill, succès de la skill, nouvelle commande CLI.

## Decisions

### D1. Le listing est du contexte injecté (option validée)
`skill_listing` rejoint `CONTEXT_ATTACHMENT_TYPES` et produit un `context.injected` `recognized`, rétention `metadata_only`. Le payload garde ses clés (`attachment_type`, `size_bytes`, `hook_name`, `hook_event`, `tool_use_id`) et gagne `skill_count` **pour ce seul type** : valeur de `skillCount` si entier ≥ 0, sinon `null`. Les `names`, `digests` et le `content` ne sont jamais repris (65 noms et 25 Ko n'ont pas de valeur d'analyse : la disponibilité n'établit pas l'usage, et un inventaire peut révéler des skills privées).

`isInitial` n'est pas repris : sur une session réelle, un `skill_listing` ré-injecté après compaction porte aussi `isInitial: true`, donc le drapeau ne distingue pas l'inventaire de départ d'une ré-injection. Plusieurs listings dans une session ne signifient pas une nouvelle disponibilité.

Alternative écartée : un kind `skill.listed`. Il présenterait un inventaire comme un signal de skill au même rang qu'une invocation, alors que le catalogue l'assimile à du contexte (§2.4).

### D2. `skill.mentioned` : un événement par attachement
`skill_mention` → `skill.mentioned` (`L<ligne>#0`), acteur `harness`, confiance `explicit`, `evidence_basis = "direct"`, rétention `metadata_only`, `source.discriminator = "skill_mention"`. Payload `{ skill_name, metadata_omitted }` : `skill_name` repris par `safeValue(attachment.skillName)` (regex bornée existante, `opsx:propose` conforme) ; absent ou non conforme → `null`, `metadata_omitted: ["skillName"]` et statut `partially_recognized` (la mention reste visible, le nom non repris).

Aucun lien n'est établi avec le message précédent, ni avec un appel `Skill` suivant : la forme observée suggère que le harnais repère le nom dans le texte humain, mais ce n'est pas démontré.

### D3. `skill.state_observed` pour `invoked_skills`
`invoked_skills` → `skill.state_observed`, mêmes acteur/confiance/rétention que D2. Payload `{ skill_count, skill_names, size_bytes, metadata_omitted }` : `skills` doit être un tableau (sinon `partially_recognized`, `metadata_omitted: ["skills"]`, comptes `null`) ; `skill_count` est la longueur du tableau ; `skill_names` liste les `name` conformes à `safeValue` (ordre du tableau, au plus 50 ; au-delà, `metadata_omitted` mentionne `skills_truncated`, jamais un silence) ; les entrées au nom non conforme, absent ou aux `skills` mal formés ajoutent `skill_names` à `metadata_omitted` et rendent l'événement `partially_recognized`. `path`, `content` et toute autre clé ne sont jamais repris ; `size_bytes` = octets UTF-8 de l'objet `attachment` sérialisé.

Le sens n'est pas pleinement établi, mais un indice fort existe : sur la seule session réelle où il apparaît, `invoked_skills` se situe dans la rafale de ré-injection qui suit une compaction (`compact_file_reference`, `deferred_tools_delta`, `agent_listing_delta`, `skill_listing`, `mcp_instructions_delta`, `environment`). C'est donc très probablement un état ré-attaché au contexte, pas un appel, ce qui confirme le choix d'un état observé. Le kind est donc un état observé, pas une invocation, et le pack ne l'additionne pas aux appels.

Alternative écartée : reprendre `path` (`projectSettings:opsx:propose`) pour la provenance de la skill. Utile mais sensible (révèle l'organisation du projet) ; relève d'ASI-11.

### D4. Slash command : enrichissement du message humain, repérage ancré
Pas de nouvel événement : `interaction.human_message` reçoit `observed_payload.slash_command = { name, args_present, rule }` lorsque, et seulement lorsque :
1. l'événement est un `interaction.human_message` de provenance explicite (`origin.kind = "human"`) ;
2. le texte correspond **en entier au préfixe** `^<command-message>[^<]{0,128}</command-message>\s*<command-name>(\/[A-Za-z0-9][A-Za-z0-9_.:-]{0,63})</command-name>` ; `name` est la capture sans la barre oblique (borné par la même regex que `safeValue`) ;
3. `args_present` vaut `true` si un `<command-args>` non vide suit, sans reprendre les arguments (le texte complet reste de toute façon dans `payload.text`, comme avant).

`rule = "slash-command-tags"`, `evidence_basis` de l'événement inchangé (`direct` pour l'origine) ; le caractère dérivé est porté par `slash_command.rule`, pas par l'acteur. Absent de la forme attendue, la clé est omise (`null` n'est pas écrit : pas de changement pour les messages ordinaires). Un message dont la provenance est heuristique (sans `origin`) n'est jamais repéré : on ne combine pas deux heuristiques.

La nature de la commande (skill, commande personnalisée de `.claude/commands/`, commande intégrée comme `/clear`) n'est pas établie : le catalogue et le pack le disent. Aucune corroboration par le `skill_listing` ni par le `user` `isMeta` qui suit n'est tentée (proximité, voir Non-Goals).

L'exception à la règle « pas de recherche de balises » est inscrite dans le spec (requirement modifié) : l'ancrage en début de texte, la provenance humaine explicite et le fait que l'acteur et la confiance ne sont jamais modifiés sont ce qui la rend acceptable. Un texte humain quelconque contenant ces balises plus loin n'est pas repéré.

Alternative écartée : un kind `skill.slash_command_observed` distinct. Il doublerait le message humain (même ligne, même texte), changerait `event_id`/comptes de blocs et présenterait comme skill une commande qui peut ne pas en être une. Alternative écartée : ne rien faire pour les slash commands ; le signal de réussite de l'item (une invocation observable) ne couvrirait alors pas le chemin le plus fréquent.

### D5. Appel `Skill` : enrichissement de `tool.requested`, jamais de doublon
Pour un `tool_use` dont `name === "Skill"`, `observed_payload` gagne `skill_name` : `safeValue(input.skill)`, `null` si `input` n'est pas un objet ou si la valeur n'est pas conforme. Les autres outils n'ont pas cette clé. `canonical_kind`, `event_id`, `tool_use_id`, `outcome` et la corrélation avec le `tool.result` sont inchangés. Le statut du résultat (« Launching skill ») reste le statut déclaré par l'outil : une invocation lancée n'est ni réussie ni suivie. Le `user` `isMeta` qui porte ensuite le corps de la skill reste un `interaction.synthetic_message` ; aucun lien n'est déduit.

Les `args` de l'appel restent dans `input` complet comme aujourd'hui (le pack reprend déjà l'entrée JSON intégralement).

Alternative écartée : un kind `skill.invoked` dupliquant le bloc. Il violerait « un événement par bloc » et casserait les comptes d'outils.

### D6. Couverture et schéma
`skill.mentioned` et `skill.state_observed` sont des événements d'`attachment` : ils entrent dans `coverage.subtypes` (via `source.discriminator`) et jamais dans `block_types`. `skill_listing` devient `recognized` dans `attachment/skill_listing`. `schema_version` reste `1` (nouveaux kinds et clés de payload ; `skill_listing` change de `unknown.record` à `context.injected`, documenté).

### D7. Rendu du pack
- `KIND_LABELS` : « Mention de skill » et « État des skills invoquées (rapporté par le harnais) » ; rendu avec identifiant, origine « harnais », nom ou comptes bornés en code en ligne protégé, `metadata_omitted`, « Contenu non repris : … (métadonnées seulement) », sans corps.
- `tool.requested` de l'outil `Skill` : métadonnée « Skill invoquée par l'outil : `nom` » ; message humain avec `slash_command` : « Slash command : `/nom` (repérée par balises ; nature non établie) ». Les contenus intégraux restent inchangés.
- Bilan, nouvelle rubrique « Skills » après « Permissions » : skills listées (`skill_count` rapporté et références), mentions (noms ×n et références), invocations par l'outil (noms ×n et références), slash commands (noms ×n et références), états. Limites conditionnelles : « Une skill listée est disponible, pas utilisée. » ; « Une mention de skill n'est ni une activation ni une invocation. » ; « Une invocation par l'outil prouve que l'appel a été demandé ; le statut du résultat est celui déclaré par l'outil et n'établit pas que la skill a été suivie. » ; « Une slash command est repérée par ses balises ; sa nature (skill, commande personnalisée ou intégrée) n'est pas établie. » ; « L'état des skills invoquées est rapporté par le harnais ; il n'est pas additionné aux invocations. » ; limite toujours affichée : « Aucun lien n'est déduit entre listing, mention, invocation et message portant le corps de la skill. »
- `UNSUPPORTED_CAPABILITIES` inchangé (les skills sont désormais extraites, mais `dynamic_skill` reste non pris en charge : mention dans la limite toujours affichée).
- Comptes d'événements : « Mentions de skill » et « États de skills invoquées » ajoutés.

### D8. Documentation et fixtures
`fixtures/edge/skill-events.jsonl` couvre : `skill_listing` (avec `skillCount` valide, absent, non entier), `skill_mention` (valide, sans `skillName`, nom atypique), `invoked_skills` (valide, `skills` non tableau, nom non conforme, avec `path` et `content` fictifs), appel `Skill` (valide, sans `skill`, nom atypique) avec résultat, slash command humaine (avec et sans arguments, forme non ancrée, provenance heuristique, balises plus loin dans le texte), et un message `isMeta` qui suit. Contenus fictifs marqués. La **tâche de documentation** (`README.md`, catalogue §2.4 et §2.6, index du backlog) est obligatoire.

## Risks / Trade-offs

- [Formes peu observées : `skill_mention` ×2, `invoked_skills` ×1, slash command sur peu de sessions] → reconnaissance par discriminant, champs facultatifs, `partially_recognized` plutôt que rejet ; procédure de test sur session réelle au README ; formes marquées « à confirmer » dans le catalogue.
- [Exception à « pas de balises textuelles »] → ancrage en début de texte, provenance humaine explicite uniquement, acteur et confiance inchangés, formulée dans le spec ; un texte hostile qui imite les balises n'obtient qu'une annotation, jamais une action.
- [Une slash command peut ne pas être une skill] → libellé neutre « Slash command », limite toujours conditionnelle ; aucun compte « skills invoquées » ne l'additionne aux appels de l'outil.
- [`skill_name` en clair peut révéler une skill privée] → bornage par `safeValue` ; protection des exports renvoyée à ASI-11, les noms de skills sont des métadonnées d'usage assumées par le besoin de rétrospective.
- [Le listing sans noms limite l'analyse « proposées vs utilisées »] → `skill_count` seul ; un futur item pourra ajouter des noms avec la protection d'ASI-11.
- [Tests existants utilisant `skill_listing` comme exemple d'inconnu] → migrés vers `plan_mode`.
- [`isInitial` non fiable : un listing ré-injecté après compaction se dit aussi initial] → drapeau non repris ; le pack ne présente pas plusieurs listings comme plusieurs disponibilités et ne les additionne pas.
- [Duplication des arguments et des corps de skill dans le pack : les `args` d'un appel `Skill` apparaissent dans `input`, puis dans le corps `isMeta` de la skill (« ARGUMENTS: … »), et ce corps (5 à 6 Ko par skill) reproduit un `SKILL.md` que le catalogue dit de ne pas relire] → hors périmètre : le message `isMeta` reste un `interaction.synthetic_message` repris intégralement ; à traiter par ASI-11 ou un item dédié (rétention du corps des skills), signalé au README comme limite.

## Migration Plan

Aucun déploiement : CLI locale. Les exports de packs produits avant le change diffèrent pour les sessions comportant ces signaux ; `examples/session-evidence-01-r.md` est régénéré seulement si la fixture nominale change (elle ne contient aucun signal de skill). Retour arrière : revert du change.

## Open Questions

- `skill_mention` est-il déclenché par un nom de skill cité dans un texte humain, et non par une slash command ? Trois mentions sur trois suivent un message humain qui cite `/opsx:propose` au milieu d'une phrase, et la slash command en début de message (`/opsx:explore`) n'en produit pas dans la même session. L'hypothèse est forte mais reste à confirmer sur d'autres sessions ; le pack décrit la mention comme un nom de skill repéré par le harnais, sans en nommer la cause.
- `invoked_skills` est-il l'état ré-attaché après compaction ? Une occurrence réelle, située dans la rafale de ré-injection post-compaction, le suggère ; une seconde occurrence confirmerait.
- Faut-il, dans un item ultérieur, corroborer une slash command par le `skill_listing` (présence du nom) pour distinguer une skill d'une commande ? Hors périmètre ici.
