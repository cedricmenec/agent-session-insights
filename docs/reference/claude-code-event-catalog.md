# Claude Code Event Catalog

Référentiel de recherche et de normalisation pour **Agent Session Insights / Session Evidence Pack**.

- Version du référentiel : 0.2.0 (édition destinée à une revue avant publication, périmètre JSONL uniquement)
- Documentation consultée initialement : 14 décembre 2026
- Unique source prise en charge : transcript JSONL local principal d'une session Claude Code explicitement sélectionnée
- Public : développeurs, agents de coding, agents d'analyse rétrospective
- Statut : catalogue de référence à confronter aux traces réelles

## 1. Objet et limites de la connaissance

Le catalogue doit aider à répondre à quatre questions : demande initiale, actions réelles de l'agent, collaboration, vérification du résultat. La CLI extrait des preuves ; l'agent d’analyse les interprète dans une rétrospective séparée.

**Attention : le schéma interne des transcripts JSONL n'est pas un contrat public stable.** Anthropic le précise dans [Manage sessions, Where transcripts are stored][S1]. Il n'est donc pas possible de garantir un inventaire exhaustif des discriminants persistés à partir des seules documentations officielles. Les interfaces documentées, les observations communautaires et les observations locales ne sont pas interchangeables.

Le corpus cible et le code de la CLI n’ont pas été vérifiés dans cette édition. Les règles empiriques de ce catalogue sont des hypothèses de parsing à vérifier sur des fixtures autorisées et non des garanties Anthropic.

### 1.1 Source de collecte et périmètre

**Source unique : `transcript` (format JSONL natif de Claude Code).** Ce périmètre couvre uniquement le fichier principal de la session explicitement sélectionnée. Tous les événements du catalogue héritent de cette source. La CLI n'a pas à collecter d'autres données ni à interroger un SDK.

Le modèle canonique conserve `source.surface = "transcript"` et les localisateurs du fichier. Ce champ est une constante renseignée par l'adaptateur JSONL, pas un discriminant à rechercher dans les lignes brutes. Il permettra d'ajouter d'autres sources ultérieurement sans changer les identifiants sémantiques. Aucun adaptateur supplémentaire, mécanisme de jointure multisource ou configuration de source n'est requis maintenant.

Les documentations de l'Agent SDK, des hooks et de l'API peuvent éclairer la signification d'un signal effectivement présent dans le JSONL. Elles ne constituent ni des sources de collecte supportées ni une preuve que leurs événements sont persistés. En particulier, un événement relatif à un hook, s'il est observé dans le transcript, conserve `source.surface = "transcript"`.

Hors périmètre : flux SDK et CLI stream-json, collecte de hooks, OpenTelemetry, streaming API et lecture de fichiers annexes (dont transcripts de sous-agents). Les signaux concernant les sous-agents présents dans le fichier principal restent dans le périmètre.

### 1.2 Convention de lecture

- **O** : sémantique ou identifiant documenté officiellement sur la surface indiquée.
- **E** : forme empirique rapportée par un corpus ou une source communautaire, à confirmer sur les versions locales.
- **C** : correspondance candidate ou interprétation structurale à valider.
- **P0** : priorité proposée pour l'extraction MVP ; **P1** : enrichissement ; **P2** : diagnostic ou hors MVP ; **X** : contenu exclu par défaut, présence éventuellement comptabilisée.

Les identifiants `canonical_kind` sont des **propositions de conception propres à Agent Session Insights**. Les noms bruts et leurs sources doivent toujours être conservés séparément. Un enregistrement physique peut contenir plusieurs événements sémantiques ; inversement, plusieurs enregistrements peuvent décrire un seul événement logique.

## 2. Catalogue principal : transcript JSONL local

Les chemins des champs sont indicatifs. Ne pas imposer leur présence, leur type ou leur casse à toutes les versions. Dans les tableaux, la priorité correspond au rendu du pack, pas à l'obligation de reconnaître le discriminant : toute ligne doit être comptabilisée.

### 2.1 Enregistrements de premier niveau (`type`)

Références documentaires et empiriques : [C1], [C2], [C3], [C4], [C5]. Tous les discriminants de cette section sont empiriques.

| `type` brut | Description | Famille canonique proposée | Traitement / priorité |
| --- | --- | --- | --- |
| `user` | Message à rôle utilisateur ; peut être humain, généré par le harnais ou porteur d'un résultat d'outil. | `interaction.*`, `tool.result`, `context.*` | P0 ; classifier les blocs et l'origine, jamais par rôle seul. |
| `assistant` | Réponse du modèle, potentiellement fragmentée. | `interaction.agent_message`, `tool.requested`, `model.*` | P0 ; traiter tous les blocs, conserver les identifiants et dédupliquer l'usage. |
| `attachment` | Information ajoutée par le harnais au contexte. | `context.*`, `hook.*`, `task.*` | P0/P1 ; dispatcher sur `attachment.type`. |
| `system` | Événement opérationnel ou message interne. | `session.*`, `runtime.*`, `context.*` | P0/P1 ; dispatcher sur `subtype`. |
| `progress` | Mise à jour intermédiaire d'une opération. | `tool.progress`, `agent.progress`, `hook.progress` | P1 ; garder dernière progression et anomalies, pas chaque répétition au rendu. |
| `queue-operation` | Manipulation d'un message en attente. | `interaction.queue_changed` | P0 si intervention en cours de tour ; P1 sinon. |
| `summary` | Résumé produit par le système. | `context.summary` | P1 ; ne pas assimiler à des faits indépendants ni à un prompt humain. |
| `file-history-snapshot` | Instantané de suivi des fichiers, notamment pour restauration. | `workspace.snapshot` | P2 ; métadonnées uniquement, pas de copie des fichiers. |
| `last-prompt` | Métadonnée conservant le dernier prompt ou un pointeur. | `session.last_prompt_metadata` | P2 ; ne pas compter comme nouveau message humain. |
| `custom-title` | Titre personnalisé de la session. | `session.title_changed` | P1 ; minimiser et distinguer l'origine si explicite. |
| `ai-title` | Titre attribué automatiquement. | `session.title_generated` | P2 ; texte généré, pas intention humaine. |
| `agent-name` | Nom attribué à un agent ou à la session selon le contexte. | `agent.identity_metadata` | P1 ; identifier le périmètre avant attribution. |
| `agent-color` | Attribut d'affichage associé à un agent. | `agent.display_metadata` | P2 ; ignorer au rendu, compter. |
| `permission-mode` | Enregistrement du mode de permission. | `permission.mode_observed` | P0 ; changement seulement si deux états comparables le prouvent. **Implémenté (ASI-05)** : valeur de `permissionMode` reprise si courte et sûre, jamais interprétée ; aucun changement déduit. Non observé en type racine sur la session réelle examinée (le champ `permissionMode` d'une ligne `user` l'a été : voir §2.5). |
| `tag` | Étiquette associée à la session. | `session.tag_metadata` | P2 ; minimiser. |
| `pr-link` | Association à une pull request. | `workspace.pr_linked` | P1 ; numéro/alias autorisé, ne prouve ni merge ni validation. |
| `mode` | Indication de mode du harnais, sémantique dépendante du payload. | `runtime.mode_metadata` | P1 ; C, ne pas confondre automatiquement avec `permission-mode`. |
| `atis-latch` | Discriminant interne signalé par une reproduction publique. | `runtime.opaque_metadata` | P2 ; E pour le nom, sémantique indéterminée. |
| `cost-state` | Discriminant interne vraisemblablement lié à l'état de coûts. | `runtime.opaque_metadata` | P2 ; C, ne pas sommer ni interpréter sans fixture. |
| Autre / absent | Type encore inconnu ou ligne sans discriminant exploitable. | `unknown.record` | P0 ; préserver localisateur, type, clés, taille et motif, sans fuite de contenu. |

**Observé hors catalogue (session locale, ASI-15).** Un export réel a aussi montré les types racine `api-request`, `api-request-blob`, `api-request-route`, `api-request-shape`, `session-owner`, `tools-used` et `file-history-delta`, absents de ce tableau. Ils ressemblent à des métadonnées de transport ou de comptabilité internes, et comptent pour l'essentiel des lignes `unknown.record` (`unrecognized_type`). Leur sens n'est pas établi : ils ne sont volontairement ni ajoutés au tableau (ce qui les ferait passer en `not_supported_yet`) ni interprétés. Leur traitement (inconnu, exclu volontairement ou reconnu) reste à décider par un item dédié.

### 2.2 Interactions et blocs de messages

Références documentaires et empiriques : [S2], [S7], [C1], [C2]. Les noms de blocs de l'API sont documentés sur cette API, leur présence dans un transcript est empirique. Examiner `message.content` sous forme de chaîne **ou** tableau ; un tableau peut mélanger plusieurs catégories.

| `canonical_kind` | Reconnaissance candidate dans le transcript | Description | Données utiles / précautions |
| --- | --- | --- | --- |
| `interaction.human_message` | `user` + texte + provenance humaine explicite ou heuristique signalée | Demande, clarification ou retour de l'humain. | P0 ; conserver texte autorisé, `promptId`, origine et confiance ; ne pas supposer que tout `user` est humain. |
| `interaction.agent_message` | `assistant` + bloc `text` | Texte formulé par l'agent. | P0 ; conserver texte autorisé et `message.id` ; une affirmation de l'agent n'est pas une preuve d'exécution. |
| `interaction.synthetic_message` | `user`, `isMeta`, `isSynthetic` si observé, ou origine de harnais | Message injecté sans saisie humaine. | P0 ; origine et extrait, si autorisé ; pas de comptage humain. |
| `interaction.external_message` | `origin.kind` de type `channel`, `peer`, `coordinator` ou similaire, si présent | Entrée issue d'un canal ou d'un autre agent. | P1 ; provenance ; ne pas attribuer à l'humain. |
| `interaction.automatic_continuation` | `origin.kind=auto-continuation` ou signal explicite | Reprise automatique du traitement. | P1 ; ne pas créer un prompt humain fictif. |
| `interaction.task_notification` | origine de tâche, enveloppe structurée ou marqueur de notification fiable | Signal de tâche asynchrone ou planifiée. | P0/P1 ; statut, ID de tâche, lien ; ne pas compter comme message humain. |
| `interaction.command_invoked` | `user` avec marqueur de commande ou `system/local_command` | Commande locale ou slash command. | P0/P1 ; nom, arguments autorisés, origine ; ne pas compter expansion et commande deux fois. **Partiellement couvert (ASI-06)** : pas de kind dédié ; un `interaction.human_message` de provenance humaine explicite dont le texte commence par `<command-message>…</command-message><command-name>/nom</command-name>` reçoit `observed_payload.slash_command` (`name`, `args_present`, `rule`), repérage dérivé et ancré ; nature de la commande (skill, commande personnalisée ou intégrée) non établie ; `system/local_command` non couvert. |
| `interaction.command_output` | marqueur de sortie locale, ex. `<local-command-stdout>` | Retour d'une commande locale. | P1 ; sortie utile, état explicite ; pas une réponse modèle. |
| `interaction.queue_changed` | `queue-operation` / `attachment.queued_command` | Entrée mise en attente, retirée ou livrée. | P0/P1 ; opération et identifiants ; distinguer soumission, livraison et traitement. |
| `interaction.interrupted` | marqueur explicite d'interruption dans un message ou résultat | Traitement interrompu. | P0 ; raison et périmètre si présents ; ne pas inférer à partir d'une simple pause. |
| `interaction.question_requested` | appel `AskUserQuestion` | L'agent demande des informations ou un arbitrage. | P0 ; questions/options et référence à l'appel. |
| `interaction.question_answered` | résultat apparié d'`AskUserQuestion` | Réponse au questionnaire, si réellement fournie. | P0 ; réponses et statut (réponse, abandon, timeout, inconnu) ; pas d'affirmation d'origine humaine sans preuve. |
| `interaction.plan_submitted` | `ExitPlanMode` | Proposition d'un plan pour examen. | P0 ; référence de plan et extrait autorisé ; distinguer proposition et approbation. **Non implémenté (ASI-07)** : hors périmètre du suivi de tâches ; aucune approbation de plan n'est déduite. |
| `interaction.plan_decision` | résultat de `ExitPlanMode` ou signal de décision explicite | Décision sur le plan. | P0 ; décision, source et éventuelles corrections ; ne pas déduire une approbation humaine d'un changement de mode. **Non implémenté (ASI-07)** : hors périmètre du suivi de tâches ; aucune approbation de plan n'est déduite. |
| `context.media_reference` | blocs `image`, `document` ou autres pièces jointes | Média fourni ou référencé. | P1 ; type, taille/alias ; pas de base64 ni lecture externe par défaut. |
| `context.compaction_summary` | `isCompactSummary=true` ou indicateur fiable | Texte de continuité généré lors d'une réduction de contexte. | P0 ; marqueur, extrait autorisé et provenance ; pas de nouveau fait vérifié. **Implémenté (ASI-04)** sur `isCompactSummary` seul ; l'origine humaine explicite garde la précédence. |
| `model.thinking_present` | `thinking`, `redacted_thinking` | Présence d'un bloc de raisonnement du modèle. | X ; compter au besoin, exclure texte, signatures et données opaques ; ne pas déduire d'intentions internes. |
| `model.refusal` | `message.stop_reason=refusal` ou indicateur explicite | Réponse refusée par le modèle. | P0/P1 ; distinguer du refus de permission ou de l'erreur API. |
| `runtime.api_error` | `isApiErrorMessage=true` avec éventuel `error` | Message substitut signalant un problème API. | P0 ; catégorie/code autorisés ; corréler si possible avec l'événement system, pas deux erreurs par défaut. |
| `tool.requested` | bloc `tool_use` | Demande d'appel d'un outil. | P0 ; `id`, `name`, `input` minimisé. Ne prouve pas l'exécution. |
| `tool.result` | bloc `tool_result` | Retour associé à une demande d'outil. | P0 ; `tool_use_id`, `content`, `is_error` si présent, résultat structuré éventuel ; le retour est une preuve rapportée. |
| `tool.server_requested` | bloc `server_tool_use`, si rencontré | Demande d'outil géré côté serveur. | P1 ; garder identité, distinguer du cycle d'un outil local. |
| `tool.server_result` | bloc de résultat serveur, ex. `web_search_tool_result`, si rencontré | Retour d'un outil exécuté côté serveur. | P1 ; utiliser le lien explicite disponible ; ne pas supposer le format de `tool_result` local. |
| `unknown.content_block` | autre type de bloc | Bloc non reconnu. | P0 ; comptabiliser, garder chemin et type ; ne pas détruire les autres blocs de la ligne. |

Origines documentées dans `SDKMessageOrigin` [S2] : `human`, `channel`, `peer`, `task-notification` (sous-types `scheduled-trigger`, `peer-send-message`, `external-event`), `coordinator`, `auto-continuation`, `unclassified`. Ce sont des valeurs SDK, pas une garantie du transcript local. Le champ `userType` seul n'établit pas l'origine humaine. Tester la combinaison des champs `origin`, `isMeta`, `isCompactSummary`, des blocs `tool_result` et des marqueurs de harnais. Une chaîne inconnue reste d'origine indéterminée ; pour les anciennes versions, une heuristique doit être explicite.

### 2.3 Sous-types `system.subtype`

Sources empiriques : [C1], [C2], [C3], [C4]. Ne pas présumer que les sous-types du SDK sont persistés dans le JSONL.

| `subtype` brut | Description | Kind canonique / traitement |
| --- | --- | --- |
| `compact_boundary` | Frontière de compaction du contexte. | P0 `context.compacted` ; `compactMetadata` si présent, trigger, tokens avant/après, préserver les liens de reprise. **Implémenté (ASI-04)** : reconnaissance sur le sous-type seul ; `trigger`, `preTokens`, `postTokens` et `logicalParentUuid` repris seulement s'ils sont bien formés (forme à confirmer sur traces réelles) ; texte libre non repris. |
| `turn_duration` | Durée rapportée pour un tour. | P1 `turn.duration_reported` ; `durationMs` si présent, pas temps actif humain. |
| `stop_hook_summary` | Bilan de hooks autour de la fin de tour. | P0/P1 `hook.batch_result` ; compteurs, erreurs, blocage explicite ; ne prouve pas une validation métier. |
| `hook_callback` | Trace de rappel de hook rapportée selon configuration. | P1 `hook.callback` ; nom, phase et lien si disponibles. |
| `api_error` | Erreur API, parfois avec données de nouvelle tentative. | P0 `runtime.api_error` ; code, `retryAttempt`, `maxRetries`, `retryInMs` si présents. |
| `local_command` | Marqueur de commande locale. | P0/P1 `interaction.command_invoked` ou `command_output` selon contenu. |
| `away_summary` | Synthèse générée pour reprise après absence. | P1 `context.summary` ; ne pas doubler les faits. |
| `bridge_status` | État du canal de liaison distant. | P2 `runtime.connection_status` ; état seulement. |
| `scheduled_task_fire` | Déclenchement d'une tâche planifiée. | P1 `task.triggered` ; ID, raison, source. |
| Autre / absent | Sous-type non reconnu. | P0 `unknown.system_subtype`. |

### 2.4 Attachements (`attachment.type`)

Sources empiriques : [C2], [C4]. Une partie des payloads n'est pas documentée ; les descriptions C sont volontairement prudentes. L'injection d'un contexte ne prouve pas sa lecture attentive ni son utilisation effective.

**Implémenté (ASI-04, étendu par ASI-15)** : `hook_additional_context`, `nested_memory`, `file`, `compact_file_reference`, `edited_text_file`, `mcp_instructions_delta`, `session_context`, `environment` (ASI-04), puis `instructions`, `date`, `model`, `deferred_tools_delta` et `agent_listing_delta` (ASI-15), puis `skill_listing` (ASI-06, avec le seul compte `skill_count`) donnent `context.injected` (métadonnées seulement : type, taille, nom et événement de hook, identifiant d'appel ; ni contenu, ni chemin, ni valeur — identifiant de modèle, date, noms d'outils ou d'agents). Les autres types restent `unknown.record` (`unsupported_attachment_type`) dans l'attente d'ASI-08 ; les attachements de planification (`plan_mode`, `plan_mode_exit`, `plan_file_reference`, `task_status`, `todo_reminder`) restent non reconnus à l'issue d'ASI-07, qui ne couvre que les appels d'outils de suivi (§3). **`silent_turn_reminder` est volontairement écarté (ASI-15)** : observé sur un seul export, son sens (contexte ou signal de contrôle) n'est pas établi ; il reste `unsupported_attachment_type`. Formes à confirmer sur traces réelles.

| `attachment.type` | Description | Données utiles / politique |
| --- | --- | --- |
| `command_permissions` | Informations liées aux permissions de commandes (C). | P1 ; métadonnées de mode ou règle, jamais une décision humaine présumée. **Implémenté (ASI-05)** : `permission.rules_observed` (nom de conception proposé par ASI-05, non issu d'une source) ; taille et nombre de `allowedTools` (tableau observé, vide, sur une session réelle) ; aucun nom de règle ni motif repris. |
| `auto_mode` | Drapeaux booléens observés sur un export réel (`autoModeConsentFlow`, `bypass`, …) ; sens non établi. | Non reconnu (ASI-05) ; reste `unsupported_attachment_type`, visible dans les sous-types ; ne prouve ni décision ni origine automatique. |
| `compact_file_reference` | Référence de fichier conservée dans un contexte compacté. | P1 ; alias/chemin, pas de lecture du fichier. |
| `date_change` | Indication de changement de date. | P2 ; date, pas nouvelle session. |
| `deferred_tools_delta` | Variation de l'ensemble des outils différés (C). | P1 ; noms autorisés, disponibilité != utilisation. |
| `dynamic_skill` | Signal lié à une skill chargée dynamiquement (C). | P1 ; nom, source si présents, distinguer inventaire et invocation. **Non implémenté (ASI-06)** : aucune forme observée ; reste `unsupported_attachment_type`. |
| `edited_text_file` | Signal relatif à un fichier texte édité (C). | P1 ; chemin et action rapportée, pas de contenu brut par défaut. |
| `file` | Contenu ou référence de fichier inséré dans le contexte. | P1 ; chemin, taille, provenance ; éviter duplication avec Read. |
| `hook_additional_context` | Texte ajouté au contexte par un hook. | P0/P1 ; nom, événement, extrait autorisé et `toolUseID`. |
| `hook_blocking_error` | Hook ayant produit un blocage. | P0 ; événement, nom, motif autorisé, identifiant. |
| `hook_non_blocking_error` | Erreur de hook non bloquante. | P0/P1 ; code, durée, motif ; stdout/stderr minimisés. |
| `hook_success` | Hook ayant rapporté une exécution réussie. | P1 ; nom, événement, code et durée si présents ; succès du hook != succès de mission. |
| `hook_system_message` | Message système émis par un hook. | P1 ; origine et extrait autorisé. |
| `nested_memory` | Contexte mémoire ou instructions de niveau imbriqué (C). | P1 ; référence de provenance, pas d'instructions complètes par défaut. |
| `plan_file_reference` | Référence au fichier de plan. | P0/P1 ; alias et extrait autorisé si nécessaire. |
| `plan_mode` | Contexte de mode planification. | P0 ; état et référence de plan ; ne pas en déduire une approbation. **Non implémenté (ASI-07)** : hors périmètre du suivi de tâches ; aucune approbation de plan n'est déduite. Reste `unsupported_attachment_type`. |
| `plan_mode_exit` | Signal de sortie du mode planification. | P0 ; état et lien, décision humaine séparée. **Non implémenté (ASI-07)** : hors périmètre du suivi de tâches ; aucune approbation de plan n'est déduite. Reste `unsupported_attachment_type`. |
| `queued_command` | Élément de commande/message issu de la file (C). | P0/P1 ; `source_uuid` si présent, rapprocher des opérations de file. |
| `skill_listing` | Inventaire de skills (C) ; forme observée sur export réel : `names[]`, `digests[]`, `skillCount`, `isInitial`, `content`. | P1 ; ne pas compter comme activation. **Implémenté (ASI-06)** : `context.injected` avec taille et `skill_count` ; ni noms, ni empreintes, ni contenu ; `isInitial` non repris (un inventaire ré-injecté après compaction porte aussi `isInitial: true`). |
| `task_status` | État de tâche remonté au contexte. | P0/P1 ; tâche, statut, résultat ou notification si présent. **Non implémenté (ASI-07)** : forme non observée ; reste `unsupported_attachment_type`. |
| `todo_reminder` | Rappel lié à la liste de tâches (C). | P1 ; état minimal, ne pas compter comme nouvelle tâche. **Non implémenté (ASI-07)** : forme non observée ; reste `unsupported_attachment_type`. |
| `ultrathink_effort` | Marqueur de niveau d'effort. | P2 ; présence seulement, pas de raisonnement. |
| `instructions` | Instructions ajoutées au contexte par le harnais (observé, forme non confirmée ; ASI-15). | P1 ; taille seulement, jamais le contenu ; même réserve que `nested_memory`. |
| `silent_turn_reminder` | Rappel interne observé sur un export réel (sens non établi). | Non reconnu (ASI-15) ; reste `unsupported_attachment_type`, visible dans les sous-types. |
| `agent_listing_delta` | Variation de l'inventaire d'agents (C). | P1 ; noms/compteurs si autorisés, pas de lancement présumé. |
| `mcp_instructions_delta` | Variation d'instructions MCP (C). | P1 ; provenance, exclure contenu complet. |
| `environment` | Indication d'environnement (C). | P1 ; métadonnées non sensibles seulement. |
| `model` | Information relative au modèle (C). | P1 ; identifiant si présent, pas de switch supposé. |
| `auto_mode` | Signal lié au mode automatique (C). | P1 ; distinguer état, règles et décisions. |
| `total_tokens_reminder` | Rappel relatif aux tokens (C). | P2 ; valeur rapportée, ne pas additionner. |
| `session_context` | Contexte de session (C). | P1 ; clés et métadonnées autorisées. |
| `date` | Information de date (C). | P2 ; date si présente. |
| `credential_org` | Marqueur interne lié à l'organisation d'authentification (C). | X ; pas de contenu, identifiants ni secrets. |
| `remote_session_change` | Signal de changement de session distante (C). | P2 ; état minimal, pas d'accès externe. |
| `deferred_tools_record` | Enregistrement lié aux outils différés observé sur un export réel, très fréquent (`entries[]`, `toolInputCopies[]`) ; ressemble à de la comptabilité interne. | Non reconnu (ASI-15) ; sens non établi, à décider par un item dédié. |
| `skill_mention` | Mention d'une skill observée sur un export réel (clé `skillName` seule). Sur 3 mentions observées, toutes suivent un texte humain citant le nom de la skill ; une slash command en début de message n'en produit pas. | P1 ; une mention n'est ni une activation ni une invocation. **Implémenté (ASI-06)** : `skill.mentioned` (nom proposé par ASI-06, non issu d'une source), `skill_name` borné ; aucun lien déduit. Forme à confirmer. |
| `invoked_skills` | Skills rapportées comme invoquées (`skills[{ name, path, content }]`), observé une fois dans la rafale de ré-injection suivant une compaction. | P1 ; état rapporté, pas un appel. **Implémenté (ASI-06)** : `skill.state_observed` (nom proposé par ASI-06) ; nombre et noms bornés (50 au plus) ; jamais `path` ni `content`. Forme à confirmer. |
| `prompt_snapshot` | Instantané de prompt (C). | X ; ne pas restituer contenu brut, seulement présence/omission. |
| Autre / absent | Attachement non identifié. | P0 `unknown.attachment_type` ; inventaire structurel, pas de dump brut. |

### 2.5 Permissions, erreurs et cycle de vie : ne pas confondre

| Kind canonique | Signal nécessaire | Ce que l'on peut établir |
| --- | --- | --- |
| `permission.mode_observed` | `permission-mode`, `permissionMode` ou équivalent observé | Mode déclaré à un instant ; pas une décision sur un outil. **Implémenté (ASI-05)** : type racine `permission-mode` et champ `permissionMode` d'une ligne `user` (seule forme observée sur trace réelle, 1 ligne sur 21) ; autres porteurs à confirmer. |
| `permission.requested` | Demande explicite observée dans le transcript | Une décision a été sollicitée ; résultat encore inconnu. **Non implémenté (ASI-05)** : aucune forme structurée observée ; un refus d'outil n'apparaît que comme `tool.result`. |
| `permission.decided` | Autorisation/refus et source explicites | Décision observée : humain, règle, hook, classifieur ou source inconnue. **Non implémenté (ASI-05)** : aucune forme structurée observée ; un refus d'outil n'apparaît que comme `tool.result`. |
| `tool.requested` | `tool_use` | Le modèle a demandé l'appel. |
| `tool.started` | Signal explicite d'exécution | Le traitement a effectivement commencé. Ne pas déduire du seul `PreToolUse`. |
| `tool.result` | Résultat apparié | Le système a rapporté un retour ; détailler son statut selon la preuve. |
| `tool.failed` | Indicateur d'erreur explicite | Échec rapporté ; différent d'un refus ou d'une interruption. |
| `tool.cancelled` | Marqueur d'annulation/interruption | Appel annulé ; ne pas déduire si aucun résultat n'est présent. |
| `runtime.api_error` | Signal API | Problème de requête modèle, pas nécessairement échec du tour. |
| `runtime.api_retry` | Retry explicite | Nouvelle tentative, corrélée à l'erreur si possible. |
| `session.started` / `session.resumed` / `session.ended` | Signal explicite présent dans le transcript | Transition observée. Le premier/dernier timestamp du fichier n'est pas une preuve de démarrage/fin. |
| `agent.delegated` / `agent.completed` | Appel Agent/Task et/ou notification et résultat explicites | Délégation ou retour rapporté ; pas d'accès supposé aux actions internes. |

## 3. Catalogue des outils : spécialisation de `tool.requested` et `tool.result`

Référence officielle [S8]. Le nom est un discriminant fonctionnel au sein de `tool_use.name`, pas un `type` JSONL de premier niveau. Les outils disponibles varient avec la version, la plateforme, la configuration, les fournisseurs et les plugins. Tous les outils inconnus restent capturables avec le mécanisme générique. `Task` est un alias historique de délégation à distinguer des `Task*` de suivi.

| Catégorie | Outil | Description | Preuve à préserver / vigilance |
| --- | --- | --- | --- |
| Lecture | `Read` | Lecture d'une ressource locale. | Chemin, plage, résultat ; pas preuve que tout le fichier a été lu. |
| Lecture | `Glob` | Recherche de chemins par motif. | Motif, chemin de départ, résultats utiles. |
| Lecture | `Grep` | Recherche dans les contenus. | Motif et périmètre, extraits utiles. |
| Lecture | `LSP` | Navigation et diagnostics via serveur de langage. | Opération, symbole, emplacement, diagnostics. |
| Écriture | `Edit` | Modification ciblée d'un fichier. | Chemin, delta autorisé, résultat ; pas de reconstruction du fichier courant. |
| Écriture | `Write` | Création ou remplacement d'un fichier. | Chemin et résultat, taille ; contenu minimisé. |
| Écriture | `NotebookEdit` | Modification de cellule de notebook. | Notebook, cellule, opération et résultat. |
| Exécution | `Bash` | Commande de shell. | Commande autorisée, description, code de sortie si explicite, sortie utile ; stdout ne prouve pas à lui seul la vérification. |
| Exécution | `PowerShell` | Commande PowerShell. | Idem, respecter ses conventions de codes de sortie. |
| Exécution | `REPL` | Exécution JavaScript en Code Mode. | Opération et résultat ; code minimisé ; actions imbriquées seulement si visibles. |
| Exécution | `Monitor` | Surveillance asynchrone d'une source. | ID, état, notifications ; démarrage != fin. |
| Collaboration | `AskUserQuestion` | Sollicitation de réponse structurée. | Questions, réponses observées, abandon ou timeout. |
| Collaboration | `EnterPlanMode` | Passage en planification. | Appel, retour, mode effectif si observable. **Non implémenté (ASI-07)** : reste un `tool.requested` sans `tracking`. |
| Collaboration | `ExitPlanMode` | Présentation du plan et demande de sortie du mode. | Plan autorisé, décision et provenance. **Non implémenté (ASI-07)** : reste un `tool.requested` sans `tracking` ; aucune décision déduite. |
| Collaboration | `EndConversation` | Demande de terminaison de conversation. | Résultat et signal de fin distinct. |
| Collaboration | `PushNotification` | Envoi d'une notification à l'utilisateur. | Type/raison et état ; pas de lecture présumée. |
| Collaboration | `SendUserFile` | Mise à disposition d'un fichier pour l'utilisateur. | Alias, type, état ; pas de lecture présumée. |
| Délégation | `Agent` | Lancement ou reprise d'un sous-agent selon les paramètres. | Type, tâche, isolation, ID, résultat, arrière-plan. |
| Délégation | `Task` (historique) | Ancien nom de l'outil de délégation. | Même sémantique candidate ; conserver nom d'origine. |
| Délégation | `Workflow` | Orchestration de plusieurs sous-agents. | Workflow, résultat consolidé, couverture interne inconnue. |
| Délégation | `SendMessage` | Envoi d'un message à un autre agent. | Destinataire pseudonymisé, type, résultat ; pas de réception présumée. |
| Délégation | `ListAgents` | Consultation de l'inventaire d'agents. | Noms/IDs autorisés, pas d'activité présumée. |
| Délégation | `SubagentHandback` | Remise de résultat par un sous-agent. | Lien au parent et rapport autorisé. |
| Suivi | `TaskCreate` | Création d'une tâche de suivi. | ID, sujet, état ; ne prouve pas l'exécution. **Implémenté (ASI-07)** : `tool.requested` enrichi de `observed_payload.tracking` (métadonnées seulement, aucun sujet ni texte d'item ; `input` brut toujours repris) ; aucune clé autre que le nom de l'outil ; reconnu par le nom de l'outil, champs d'`input` **à confirmer sur traces réelles** (`partially_recognized` si la forme diffère) ; aucun état ni transition déduits. |
| Suivi | `TaskGet` | Consultation d'une tâche. | ID et état retourné. **Implémenté (ASI-07)** : `tool.requested` enrichi de `observed_payload.tracking` (métadonnées seulement, aucun sujet ni texte d'item ; `input` brut toujours repris) ; `task_id` (`input.taskId`) ; reconnu par le nom de l'outil, champs d'`input` **à confirmer sur traces réelles** (`partially_recognized` si la forme diffère) ; aucun état ni transition déduits. |
| Suivi | `TaskList` | Inventaire des tâches. | IDs et états, ne pas recompter comme créations. **Implémenté (ASI-07)** : `tool.requested` enrichi de `observed_payload.tracking` (métadonnées seulement, aucun sujet ni texte d'item ; `input` brut toujours repris) ; aucune clé autre que le nom de l'outil ; consultation, jamais comptée comme création ; reconnu par le nom de l'outil, champs d'`input` **à confirmer sur traces réelles** (`partially_recognized` si la forme diffère) ; aucun état ni transition déduits. |
| Suivi | `TaskUpdate` | Modification du suivi d'une tâche. | ID, état avant/après si disponibles, dépendances. **Implémenté (ASI-07)** : `tool.requested` enrichi de `observed_payload.tracking` (métadonnées seulement, aucun sujet ni texte d'item ; `input` brut toujours repris) ; `task_id` et `declared_status` (`input.taskId`, `input.status`) ; dépendances non reprises ; reconnu par le nom de l'outil, champs d'`input` **à confirmer sur traces réelles** (`partially_recognized` si la forme diffère) ; aucun état ni transition déduits. |
| Suivi | `TaskStop` | Arrêt demandé d'une tâche ou d'un agent en arrière-plan. | ID, résultat et confirmation d'arrêt. |
| Suivi | `TaskOutput` (historique) | Récupération du retour d'une tâche de fond. | ID, sortie, état ; retiré à partir de 2.1.277 [S8]. |
| Suivi | `TodoWrite` | Mise à jour de la checklist de travail. | Items et états ; déclaratif, pas preuve de test. **Implémenté (ASI-07)** : `tool.requested` enrichi de `observed_payload.tracking` (métadonnées seulement, aucun sujet ni texte d'item ; `input` brut toujours repris) ; `item_count`, `status_counts` (`input.todos[].status`, dix statuts au plus) et `unclassified_items` ; « terminée » se lit « déclarée terminée » ; reconnu par le nom de l'outil, champs d'`input` **à confirmer sur traces réelles** (`partially_recognized` si la forme diffère) ; aucun état ni transition déduits. |
| Contexte | `Skill` | Invocation d'une skill. | Nom, arguments, retour ; ne pas relire son SKILL.md. **Implémenté (ASI-06)** : reste un `tool.requested` apparié à son `tool.result`, avec `observed_payload.skill_name` (`input.skill` borné) ; « Launching skill » est le statut déclaré par l'outil, pas un succès de la skill. |
| Contexte | `ToolSearch` | Découverte/chargement d'outils différés. | Requête, noms, état ; découverte != utilisation. |
| Contexte | `ListMcpResourcesTool` | Inventaire de ressources MCP. | Serveur et alias de ressources. |
| Contexte | `ReadMcpResourceTool` | Lecture de ressource MCP. | Serveur, URI minimisée, résultat. |
| Contexte | `WaitForMcpServers` | Attente de disponibilité des serveurs MCP. | Serveurs, état et éventuel échec. |
| Contexte | `mcp__<server>__<tool>` | Appel d'un outil fourni par un serveur MCP. | Nom brut, serveur/outil si séparables, entrée/sortie minimisées ; schéma ouvert. |
| Web | `WebSearch` | Recherche sur le Web. | Requête et sources autorisées ; ne pas relancer. |
| Web | `WebFetch` | Consultation d'une URL. | URL assainie, résultat, échec ; pas de fetch par la CLI. |
| Workspace | `EnterWorktree` | Entrée dans un worktree isolé. | Identité, branche, résultat. |
| Workspace | `ExitWorktree` | Sortie d'un worktree. | Identité, résultat ; pas preuve de suppression/merge sans signal. |
| Planification | `CronCreate` | Planification de tâche dans la session. | ID, expression/trigger, état ; création != déclenchement. |
| Planification | `CronDelete` | Suppression de planification locale. | ID et résultat. |
| Planification | `CronList` | Inventaire des planifications locales. | IDs, horaires et états. |
| Planification | `ScheduleWakeup` | Programmation du réveil suivant d'une boucle. | Délai/annulation, état. |
| Planification | `RemoteTrigger` | Gestion de tâches planifiées distantes. | Action, ID et résultat ; pas d'appel distant par l'exporteur. |
| Publication | `Artifact` | Publication d'une ressource HTML/Markdown. | Alias, résultat, visibilité si explicitement retournée. |
| Publication | `ShareOnboardingGuide` | Publication d'un guide de prise en main. | Alias et résultat, pas de lecture par tiers présumée. |
| Qualité | `ReportFindings` | Remontée structurée de constats de revue. | Fichier, catégorie, constat ; jugement rapporté, pas preuve indépendante. |
| Qualité | `SendFeedback` | Préparation d'un retour sur le produit. | Brouillon/statut ; préparation != envoi effectif. |
| Extension | `ListPlugins` | Inventaire de plugins accessibles. | Noms autorisés ; disponibilité != usage. |
| Extension | `SearchPlugins` | Recherche de plugins. | Requête, suggestions. |
| Extension | `SuggestPluginInstall` | Proposition d'installation d'un plugin. | Nom et proposition ; pas d'installation présumée. |
| Extension | `ListSkills` | Inventaire de skills accessibles. | Noms ; pas d'activation présumée. Non implémenté (ASI-06). |
| Extension | `SearchSkills` | Recherche de skills. | Requête et résultats. |
| Extension | `SuggestSkills` | Proposition de skills. | Noms et statut de suggestion. |
| Extension | `propose_skills` | Proposition de skills à enregistrer. | Proposition et statut ; pas d'enregistrement présumé. |
| Extension | Autre nom | Outil propre à la configuration ou non répertorié. | Capturer avec parseur générique, compter le nom inconnu sans bloquer. |

Les commandes git, l'exécution des tests, les installations de dépendances, les compilations et les déploiements ne sont généralement pas de nouveaux types de premier niveau. Ce sont des actions à qualifier à partir des entrées/sorties des outils, avec des règles spécifiques testées. Un label `verification.test_execution` peut être un attribut dérivé déterministe du couple appel/résultat, jamais une conclusion de qualité automatique.

## 4. Contrat de normalisation proposé

### 4.1 Enveloppe commune et provenance

| Champ canonique | Origine candidate | Règle |
| --- | --- | --- |
| `event_id` | ID produit par l'exporteur | Stable pour la même source et la même unité de preuve ; pas d'UUID aléatoire. |
| `canonical_kind` | Registre de mapping versionné | Type sémantique neutre, même si les noms bruts changent. |
| `source.surface` | Adaptateur | `transcript` (constante de l’adaptateur JSONL) ; champ conservé pour une extension future, aucune autre valeur prise en charge. |
| `source.record_type`, `source.discriminator` | `type`, `subtype`, `attachment.type`, bloc et outil | Conserver les noms bruts exacts. |
| `source.file_alias`, `source.line`, `source.block_index` | Position physique, index dans `message.content` | Localisateur même en l'absence d'UUID. Pour un événement fusionné, liste des références sources. |
| `source.uuid`, `source.version` | `uuid`, `version` | Facultatifs ; ne pas supposer que toutes les lignes les possèdent. |
| `session_id`, `agent_id` | `sessionId`, `agentId`, `isSidechain` | Périmètre ; inconnu si non attribuable. |
| `timestamp` | `timestamp` | Horodatage original normalisé en UTC si valide ; ne pas inventer. |
| `sequence` | Ordre physique et index de bloc | Conserver l'ordre observable même en présence de dates non monotones. |
| `parent_uuid`, `logical_parent_uuid` | `parentUuid`, `logicalParentUuid` | Liens de filiation distincts de l'ordre. |
| `prompt_id`, `message_id`, `request_id` | `promptId`, `message.id`, `requestId` | Corrélation ; ne pas utiliser l'un comme substitut universel de l'autre. |
| `tool_use_id`, `task_id` | ID du bloc d'appel, `tool_use_id`, champs dédiés | Apparier les résultats et les événements de progression. |
| `actor`, `actor_confidence` | Origine explicite / règle heuristique | `human`, `assistant`, `harness`, `tool`, `subagent`, `external`, `unknown` ; confiance `explicit`, `heuristic`, `unknown`. |
| `observed_payload` | Projection autorisée | Contenu observé, non réécrit par un LLM, éventuellement réduit de manière déterministe. |
| `outcome` | Indicateurs de résultat | `success`, `failure`, `denied`, `cancelled`, `pending`, `unknown`, `not_applicable` selon preuves ; documenter le périmètre. |
| `evidence_basis` | Signal à l'origine de la classification | `direct`, `derived`, `unknown` ; conserver règle/version si dérivée. |
| `retention` | Politique d'export | `full`, `excerpt`, `metadata_only`, `redacted`, `excluded` ; motif et volume omis. |
| `mapping_status` | Registre | `recognized`, `partially_recognized`, `unknown`, `malformed`, `intentionally_excluded`. |

Un mapping peut porter plusieurs tags secondaires (catégorie d'outil, signal de collaboration, vérification, etc.) sans dupliquer l'événement ni fausser les statistiques. Les catégories ne sont pas un score de qualité.

### 4.2 Règles d'extraction et de corrélation

1. Lire le fichier explicitement choisi, en lecture seule. Définir un instantané logique de lecture (taille au début, hash si possible) ; signaler si la source évolue ou si la dernière ligne est incomplète. Aucun accès réseau, aucune exécution des contenus, aucune résolution automatique de chemins externes.
2. Pour chaque ligne non vide, parser et distinguer JSON invalide, valeur non objet, discriminant absent, type inconnu et type connu avec payload inattendu. Une erreur de ligne n'interrompt pas les lignes suivantes sauf impossibilité de lecture. Les lignes vides sont comptées séparément.
3. Classifier par `type`, puis par `subtype`, `attachment.type`, `message.content[*].type` et éventuellement `tool_use.name`. Reconnaître tous les blocs valides même si un bloc voisin est inconnu. Ne jamais utiliser un `switch` sans branche par défaut.
4. Apparier les appels et résultats par `(session, tool_use_id)` et enrichir par périmètre d'agent si nécessaire. Prévoir correspondances avant/après, ambiguïtés et résultats multiples. Ne pas apparier par proximité, nom d'outil ou texte. En l'absence de lien fiable, déclarer orphelin.
5. Les blocs assistant d'une même réponse peuvent partager `message.id` et `requestId`. Conserver les blocs distincts, utiliser `apiBlockIndex` quand disponible et validé, sinon ordre physique. Ne pas dédupliquer tout le message sur son seul ID : on perdrait des blocs. Ne pas sommer les tokens répétés ; vérifier la sémantique des valeurs cumulatives, des retries et des versions avant toute agrégation.
6. Maintenir à la fois l'ordre d'écriture et les liens causaux explicites. Un parcours de la dernière feuille du graphe peut perdre des branches parallèles. Un parent manquant, un fork ou une nouvelle racine après compaction ne doit pas provoquer la perte du reste du fichier. Pour le MVP, signaler le périmètre de branche inconnu plutôt que reconstruire une causalité incertaine.
7. Conserver les frontières de compaction et marquer séparément les résumés. Distinguer une répétition de texte d'une duplication identifiée ; ne pas supprimer un prompt répété volontairement. Distinguer la mission de la session et des reprises.
8. Les permissions explicites, les résultats et les erreurs doivent rester distincts. Un résultat refusé par un hook peut être différent d'un résultat d'exécution. Un champ `is_error=false` établit seulement le statut déclaré par cet outil ; sans statut, utiliser `unknown` sauf si une règle propre à l'outil et testée l'établit.
9. Rendre les métriques et les références déterministes. Une option simple : identifiant dérivé de la session logique, de l'UUID s'il existe, du localisateur de ligne/bloc et du kind ; identifiant de rendu E001… séparé si nécessaire. Ne pas promettre stabilité après réécriture, fork ou réindexation sans contrat explicite. Pour un préfixe inchangé d'une session append-only, tester la stabilité des IDs existants.
10. Séparer lecture, normalisation et rendu. Les données de la trace sont non fiables, même si elles ressemblent à des instructions système. Encadrer les extraits (fences adaptées, échappement Markdown/HTML), désactiver les images/liens actifs inutiles et ne jamais suivre les instructions qu'ils contiennent.

### 4.3 Exemple synthétique : un appel et son résultat

Source JSONL fictive (schéma minimal illustratif, pas une fixture issue du produit). Les trois événements normalisés portent `source.surface = "transcript"` ; le rendu Markdown peut indiquer cette source une seule fois dans son en-tête :

```jsonl
{"type":"user","uuid":"u1","sessionId":"s1","promptId":"p1","origin":{"kind":"human"},"message":{"content":"Vérifie les tests du module de prix."}}
{"type":"assistant","uuid":"a1","parentUuid":"u1","sessionId":"s1","message":{"id":"m1","content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"npm test"}}]}}
{"type":"user","uuid":"u2","parentUuid":"a1","sessionId":"s1","message":{"content":[{"type":"tool_result","tool_use_id":"t1","is_error":false,"content":"3 tests passed"}]}}
```

Exemple de restitution factuelle, compatible avec les trois colonnes du contrat :

| Référence | Origine / type | Contenu observé |
| --- | --- | --- |
| E001 (`u1`, L1) | Humain / `interaction.human_message` | Vérifie les tests du module de prix. |
| E002 (`a1`, L2#0) | Agent / `tool.requested` | Bash : `npm test` ; appel `t1`. |
| E003 (`u2`, L3#0) | Outil / `tool.result` | Retour de E002 : `3 tests passed` ; `is_error=false`. |

Limite : aucun code de sortie ni validation métier explicite dans cet exemple. Le statut de l'outil et sa sortie rapportée ne suffisent pas à établir que tous les tests pertinents ont été exécutés. Le résultat ne compte pas comme un second message humain.

### 4.4 Rendu par niveaux (trajectoire, pas exigence MVP supplémentaire)

| Niveau | Contenu | Valeur |
| --- | --- | --- |
| L0 Overview | Métadonnées, couverture, compteurs, limites | Oriente la lecture sans perdre la visibilité des inconnues. |
| L1 Timeline & Metrics | Chronologie référencée, appels/résultats, interactions, marqueurs | Permet de reconstruire les faits utiles à la mission. |
| L2 Detailed Evidence | Extraits contrôlés, entrées/sorties, provenance | Permet de vérifier un constat qualitatif. |
| L3 Raw Events ciblés | Accès local contrôlé par référence | Permet l'audit et la résolution de cas inconnus. |

MVP : un Markdown portable, autonome, couvrant surtout L0-L2 sous forme compacte ; ne pas implémenter une API de requêtes ni exporter systématiquement les événements bruts. Ne pas tronquer silencieusement les réponses ou supprimer les erreurs. Chaque omission doit être explicite. La version partageable ne garantit jamais l'anonymat ; un contrôle humain et une autorisation restent requis.

## 5. Couverture et évolution du parseur

### 5.1 Profilage structurel local avant développement

Faire produire par la CLI, ou un outil de profilage séparé, un rapport **sans texte libre ni valeurs sensibles** pour chaque version réellement rencontrée :

- Distribution des `type`, `system.subtype`, `attachment.type`, `progress.data.type` si présent, types de blocs, noms d'outils (avec pseudonymisation des noms privés si nécessaire), `queue-operation.operation` et formes de `origin.kind`.
- Chemins des clés, fréquence de présence, types JSON constatés, y compris valeurs nulles et alternatives objet/chaîne/tableau.
- Occurrences des types inconnus, lignes de référence locales, première/dernière version observée (pas date d'introduction officielle).
- Correspondances appel/résultat (apparié, absent, orphelin, ambigu), usage répété, ruptures de parenté, lignes non valides et fin de fichier incomplète.
- Exemples synthétiques minimaux des nouveaux cas, jamais de dump de prompts ou de credentials dans un ticket ou une fixture.

Un profilage communautaire tel que [tjsonl][C2] peut inspirer ou compléter ce travail. Ne pas appliquer ses enums fermées comme vérité définitive de la version locale.

### 5.2 Métriques de couverture à publier

Définir l'unité de mesure : ligne physique, bloc ou événement normalisé. Les trois nombres ne sont pas égaux. Exemple de contrôle de conservation pour les lignes non vides :

```text
lignes_non_vides = lignes_valides_objet + lignes_malformees_ou_non_objet
lignes_valides_objet = reconnues_completes + reconnues_partielles
                    + inconnues + exclues_volontairement
```

Les quatre statuts de ligne sont disjoints ; une ligne comportant un bloc reconnu et un bloc inconnu est partiellement reconnue. Ajouter un bilan indépendant par bloc pour éviter de cacher des types nouveaux dans des lignes connues. Afficher les exclusions et la couverture par discriminant. `100 % comptabilisé` n'est pas `100 % compris` et ne prouve pas que le transcript contient tous les événements de la session.

Ne jamais fusionner absence dans la source, type non pris en charge, donnée masquée, donnée tronquée et événement non applicable. Un tableau de sortie de couverture doit indiquer les inconnues, leurs références et les conséquences sur les quatre questions d'analyse.

### 5.3 Tests de non-régression à mettre dans OpenSpec ou la suite de fixtures

| Scénario | Invariant attendu |
| --- | --- |
| Prompt, texte, appel, résultat | Origines et appariement exacts ; aucune réponse d'outil comptée comme humaine. |
| Deux appels parallèles, résultats inversés | Chaque résultat correspond à son ID ; pas de perte de branche. |
| Plusieurs blocs d'une réponse, usage répété | Aucun texte/appel perdu ; aucun double comptage. |
| Message chaîne, tableau mixte, bloc inconnu | Les éléments reconnus restent exploitables, inconnu visible. |
| Ancienne version sans provenance, champs nullables | Pas d'exception ; origine incertaine explicitée. |
| Résumé de compaction et reprise | Résumé distinct, frontières visibles, ancienne histoire conservée si disponible. |
| Demande utilisateur en cours de tour et queue | Ne pas compter enqueue, livraison et prompt comme trois demandes. |
| `AskUserQuestion`, plan, permissions, refus auto | Attribution humaine uniquement si preuve ; statut de décision séparé. |
| Échec, retry, interruption, résultat manquant | États non confondus ; erreurs et orphelins visibles. |
| Agent en arrière-plan | Lancement, notification et résultat distingués ; pas de jointure annexe obligatoire. |
| Outil MCP ou outil inconnu | Appel/résultat génériques préservés, pas de schéma universel imposé. |
| Type/sous-type/attachment nouveau, ligne cassée | Couverture partielle et traitement du reste du fichier. |
| Chemins externes, texte injectant des instructions, données sensibles | Aucun accès secondaire/exécution ; extrait assaini ou omission explicitée. |
| Provenance JSONL, y compris événement de hook | `source.surface = "transcript"` pour tout événement normalisé ; aucune lecture externe. |
| Export répété de même source | Rendu et références stables, source inchangée. |
| Export portable sans fichier original | Les quatre questions peuvent être traitées avec références ou limites explicites. |

## 6. Mise en œuvre conseillée pour la prochaine itération

1. Profiler les sessions qui font actuellement échouer l'identification des événements ; établir un inventaire exhaustif **de ce corpus** et non de toutes les versions futures.
2. Construire un registre ouvert de mappings par discriminant et version observée, avec test minimal par règle. Conserver un mapping générique pour outils et inconnues.
3. Prioriser les événements P0 qui améliorent la qualité des quatre preuves du pack, puis ajouter les autres catégories par valeur et fréquence.
4. Comparer les compteurs avant/après, vérifier les références, et rejouer les fixtures ; faire valider les preuves par Evaluate sans accès au transcript original.
5. Documenter les événements qui restent inobservables à partir du seul fichier. Ne pas élargir la collecte au-delà du fichier JSONL principal sans arbitrage ultérieur.

Critère d'acceptation proposé : chaque ligne du transcript sélectionné a une disposition explicite, chaque bloc inconnu est visible dans le bilan, aucun résultat d'outil n'est présenté comme un prompt humain, et aucune preuve nécessaire à la rétrospective n'est silencieusement omise. Ne pas confondre ce critère avec une garantie d'observabilité totale.

## 7. Références documentaires et traçabilité

Documentation officielle consultée lors de la première version du catalogue (14 décembre 2026). Ces références éclairent la sémantique des événements JSONL sans constituer un contrat de persistance ni des sources de collecte. Figer les versions CLI observées et, si possible, les snapshots de documentation utilisés.

- [S1] [Claude Code - Manage sessions][S1] : emplacement et limites du format interne, accès aux sessions.
- [S2] [Claude Agent SDK - TypeScript reference][S2] : sémantique des origines et des messages, corrélation à vérifier dans le JSONL.
- [S5] [Claude Code - Hooks reference][S5] : sémantique des hooks dont un signal est effectivement observé dans le transcript.
- [S7] [Claude API - Streaming messages][S7] : sémantique des blocs de messages ; la collecte SSE est exclue.
- [S8] [Claude Code - Tools reference][S8] : noms et comportements d'outils.

Sources empiriques, non garanties par Anthropic :

- [C1] [claude-code-log-format][C1] : observations de dérive, événements, résultats d'outils ; version annoncée v1.5 pour Claude Code 2.1.63.
- [C2] [tjsonl - transcript-schema-spec][C2] : schéma communautaire et profilage, corpus annoncé de 174 sessions.
- [C3] [anthropics/claude-code#53516][C3] : demande communautaire de contrat JSONL stable, discriminants observés.
- [C4] [anthropics/claude-code#97316][C4] : reproduction signalant des écritures manquantes après compaction sur v2.1.283 ; noms d'attachements et métadonnées observés.
- [C5] [Deduplicating and joining AI agent conversation logs][C5] : observations de fragmentation et corrélation, à vérifier sur le corpus cible.

[S1]: https://code.claude.com/docs/en/sessions
[S2]: https://code.claude.com/docs/en/agent-sdk/typescript
[S5]: https://code.claude.com/docs/en/hooks
[S7]: https://platform.claude.com/docs/en/build-with-claude/streaming
[S8]: https://code.claude.com/docs/en/tools-reference
[C1]: https://github.com/jeremedia/claude-code-log-format
[C2]: https://github.com/coo-labs/tjsonl/blob/main/spec/transcript-schema-spec.md
[C3]: https://github.com/anthropics/claude-code/issues/53516
[C4]: https://github.com/anthropics/claude-code/issues/97316
[C5]: https://ryle.dev/blog/deduplicating-agent-conversation-logs/
