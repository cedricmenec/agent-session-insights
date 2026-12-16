## Why

Backlog item **ASI-06** : la disponibilité d'une Skill n'établit pas son utilisation. Aujourd'hui, `skill_listing`, `skill_mention` et `invoked_skills` sont des `unknown.record` (`unsupported_attachment_type`), l'appel de l'outil `Skill` est un `tool.requested` indifférencié, et une slash command saisie par l'humain n'est qu'un texte de message. Une rétrospective ne peut donc pas répondre à « quelles skills ont été proposées, mentionnées, puis réellement invoquées ? ».

Intention : identifier les invocations et autres signaux pertinents des Agent Skills dans le transcript principal. Signal de réussite : la trace distingue une invocation observable de la seule disponibilité ou injection de contexte.

Les formes retenues ont été observées sur des sessions réelles lors de l'Explore (clés seulement, rien de versionné) : `skill_listing` (`names`, `digests`, `skillCount`, `isInitial`, `content`), `skill_mention` (`skillName` seul, toujours après un texte humain), `invoked_skills` (`skills[{ name, path, content }]`), appel `Skill` (`input { skill, args }`, résultat « Launching skill »), slash command (texte `user` `origin.kind = "human"` commençant par `<command-message>`/`<command-name>`).

## What Changes

- **Disponibilité** : `attachment` `skill_listing` → `context.injected` (ajouté à `CONTEXT_ATTACHMENT_TYPES`), métadonnées seulement : type, taille et `skill_count` (compte rapporté). **Ni noms, ni empreintes, ni contenu** : un inventaire n'est pas une activation.
- **Mention** : `attachment` `skill_mention` → nouvel événement `skill.mentioned` (acteur `harness`, `metadata_only`), `skill_name` borné. Une mention n'est ni une activation ni une invocation.
- **État d'invocation** : `attachment` `invoked_skills` → nouvel événement `skill.state_observed` : nombre de skills et noms bornés ; **ni `content` ni `path`**. C'est un état rapporté par le harnais, pas un appel.
- **Invocation par l'outil `Skill`** : pas de nouvel événement ; le `tool.requested` de nom `Skill` reçoit `observed_payload.skill_name` (borné). Corrélation, provenance et statut du `tool.result` inchangés ; « Launching skill » reste le statut déclaré par l'outil, pas un succès de la skill.
- **Slash command humaine** : un message `interaction.human_message` à provenance humaine explicite dont le texte commence par `<command-message>…</command-message><command-name>/nom</command-name>` reçoit `observed_payload.slash_command` (`name` borné, `args_present`, règle de repérage). L'acteur et la confiance ne changent pas ; le repérage est **dérivé et heuristique** (la nature de la commande — skill, commande personnalisée ou intégrée — n'est pas établie).
- **Exception explicite** à la règle « ne pas rechercher de balises textuelles pour qualifier l'origine » : le repérage de la slash command est ancré en début de texte, limité aux messages humains explicites, et ne qualifie jamais l'origine.
- **Pack** : libellés et rendu de `skill.mentioned` et `skill.state_observed` ; indication « Skill invoquée » sur l'appel `Skill` et « Slash command » sur le message humain ; nouvelle rubrique « Skills » dans le bilan (listées, mentionnées, invoquées par l'outil, slash commands, états) avec limites conditionnelles.
- **Migration** : les tests et scénarios qui utilisaient `skill_listing` comme exemple d'attachement non pris en charge passent à `plan_mode`.
- Fixtures synthétiques, régénération de `examples/session-evidence-01-r.md`, **tâche de documentation** (`README.md`, catalogue d'événements, index du backlog).

**Hors périmètre** :
- `dynamic_skill` et les outils `ListSkills`/`SearchSkills`/`SuggestSkills`/`propose_skills` (aucune forme observée) ;
- lecture, comparaison ou inventaire du contenu des `SKILL.md` ; reprise des noms du `skill_listing`, de ses empreintes ou de `path` ;
- lien déduit par proximité entre une mention, un appel, un message `isMeta` portant le corps de la skill et une slash command ; corroboration de la slash command par le `skill_listing` ;
- distinction commande intégrée / personnalisée / skill pour une slash command ;
- succès, utilité ou respect de la skill par l'agent ;
- nouvelle commande ou option CLI.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `session-trace-normalization`: `skill_listing` reconnu en `context.injected` avec `skill_count` ; nouveaux kinds `skill.mentioned` et `skill.state_observed` ; `skill_name` sur le `tool.requested` `Skill` ; `slash_command` sur le message humain (exception au repérage de balises) ; scénarios « attachement d'un autre domaine » et « agrégat par sous-type » migrés.
- `session-evidence-pack`: rendu des deux kinds, des indications sur l'appel `Skill` et la slash command, rubrique « Skills » du bilan avec ses limites.

## Impact

- Fichiers modifiés : `src/normalize.js`, `src/render-pack.js`, `test/normalize.test.js`, `test/render-pack.test.js`, `examples/session-evidence-01-r.md` (si la fixture nominale change), `README.md`, `docs/reference/claude-code-event-catalog.md`, `backlog/index.md`.
- Fixtures : nouvelle `fixtures/edge/skill-events.jsonl` ; `fixtures/edge/context-events.jsonl` ajusté si `skill_listing` y sert d'inconnu.
- Dépendances : aucune. `schema_version` reste `1` (ajouts non destructifs : nouveaux kinds et clés de payload ; `skill_listing` passe d'`unknown.record` à `context.injected`, documenté).
- Garde-fous : local, déterministe, lecture seule, sans LLM ni réseau ; aucun contenu de skill, chemin ni inventaire repris ; valeurs issues de la trace bornées ; une mention ou une disponibilité n'établit pas une utilisation. Les formes viennent de sessions réelles mais d'un faible nombre d'occurrences (mention ×2, `invoked_skills` ×1) : reconnaissance par discriminant, champs facultatifs, `partially_recognized` plutôt que rejet.
