## Context

ASI-00 a livré le socle (`src/cli.js` avec `--help` et `--version`, tests `node:test`, zéro dépendance). ASI-01 ajoute la première vraie capacité : lire un transcript JSONL Claude Code et produire une trace canonique. Le [catalogue d'événements](../../../docs/reference/claude-code-event-catalog.md) (§4 et §5) fournit des hypothèses de contrat, non normatives et à confronter à des fixtures. La fixture `fixtures/session-01-r.jsonl` (19 lignes) ne contient que des cas « propres » : ni `origin`, ni `promptId`, ni ligne inconnue ou cassée.

Contraintes (AGENTS.md) : local, déterministe, source en lecture seule, sans LLM ni réseau, contenu de trace traité comme donnée non fiable, aucune ligne ignorée en silence.

Consommateurs futurs : ASI-02 (rendu Markdown) réutilise la fonction de normalisation sans passer par la CLI ; ASI-03 à ASI-09 enrichissent le registre de mappings ; ASI-11 ajoute la protection des contenus.

## Goals / Non-Goals

**Goals :**
- Une trace JSON lisible par programme, déterministe, avec provenance (`ligne#bloc`) pour chaque événement.
- Distinguer humain, assistant, outil et harnais ; un `tool_result` n'est jamais un prompt humain.
- Appariement appel/résultat fiable, avec orphelins et ambiguïtés déclarés.
- Disposition explicite de chaque ligne non vide et contrôle de conservation vérifiable par test.
- Frontière nette avec ASI-02 (rendu), ASI-03 (bilan détaillé) et ASI-04 à ASI-08 (autres événements).

**Non-Goals :** rendu Markdown ; couverture par discriminant ; événements de contexte, permissions, skills, planification, délégation ; métriques ; protection ou troncature ; reconstruction du graphe causal ; découverte de sessions ; ergonomie CLI générale (ASI-10).

## Decisions

### D1. Trois couches : lecture, normalisation pure, CLI
- `src/read-jsonl.js` : lit le fichier **une seule fois** en mémoire (un seul `readFileSync`), calcule taille et SHA-256 sur ce même tampon, retire un BOM éventuel, découpe sur `\n` (un `\r` final est retiré) et renvoie, pour chaque ligne, son numéro (base 1) et son état (`empty`, `malformed` avec motif, ou `record`).
- `src/normalize.js` : fonction pure `normalizeTranscript(lecture) → trace`, sans I/O ni horloge, testable avec des chaînes.
- `src/cli.js` : routage minimal de `normalize`, écriture de la sortie, codes de sortie.

Une lecture unique donne un instantané cohérent : le hash décrit exactement les octets analysés, sans fenêtre de dérive entre lecture et hash. Alternative écartée : lecture en flux, inutile pour des transcripts de quelques Mo et plus complexe pour détecter une dernière ligne incomplète.

### D2. Un document JSON unique
`{ schema_version, source, sessions, coverage, events[] }`, sérialisé avec 2 espaces d'indentation et un ordre de clés fixe (construit dans le code, jamais dépendant de l'ordre d'insertion externe). Alternative écartée : flux JSONL d'événements. La couverture n'y a pas de place naturelle et la sortie devrait être relue pour être vérifiée. `schema_version` vaut `"1"` et est explicitement pré-stable (le catalogue rappelle que le schéma source ne l'est pas ; le nôtre évoluera avec ASI-02 à ASI-09).

**Déterminisme.** Aucun horodatage de génération, aucun UUID aléatoire, pas de chemin absolu. Deux exécutions sur la même source donnent des octets identiques.

### D3. Source : alias, taille, hash
`source = { surface: "transcript", file_alias, size_bytes, sha256, physical_lines, incomplete_last_line }`. `file_alias` est le **nom de base** du fichier (le chemin absolu peut contenir un nom d'utilisateur). `surface` est une constante de l'adaptateur, pas un champ lu dans les lignes. `node:crypto` est intégré à Node : aucune dépendance.

`incomplete_last_line` vaut `true` quand le fichier ne se termine pas par `\n` **et** que sa dernière ligne n'est pas du JSON valide. Dans ce cas la ligne est `malformed` avec le motif `incomplete_last_line` (et non `invalid_json`), pour distinguer une session en cours d'écriture d'une corruption.

### D4. Un événement par bloc ; identifiant positionnel
Un événement correspond à un bloc de `message.content` (une chaîne simple vaut un bloc d'index 0) ou à une ligne entière pour un enregistrement sans blocs (inconnu, malformé). `event_id = "L<ligne>#<bloc>"` (ex. `L3#0`) : déterministe, stable pour une même source, unique. Il sert aussi de localisateur ; `source.line` et `source.block_index` sont conservés séparément. Les identifiants de rendu `E001…` relèvent d'ASI-02 (l'exemple actuel `E01 = ligne 01` cessera d'être exact dès qu'une ligne porte plusieurs blocs).

`sequence` est un entier croissant (0, 1, 2…) sur l'ordre physique `(ligne, bloc)`. Il est indépendant des timestamps, qui peuvent être non monotones.

### D5. Enveloppe d'événement
Champs communs (tous présents, `null` quand inconnus) : `event_id`, `sequence`, `canonical_kind`, `source { surface, file_alias, line, block_index, record_type, discriminator, uuid, version }`, `session_id`, `agent_id`, `is_sidechain`, `timestamp`, `parent_uuid`, `prompt_id`, `message_id`, `request_id`, `actor`, `actor_confidence`, `evidence_basis`, `classification_rule`, `outcome`, `retention`, `mapping_status`, `observed_payload`, et, pour les outils, `tool_use_id` et les champs de corrélation (D8).

- `source.record_type` : valeur brute de `type` ; `source.discriminator` : nom brut du bloc, de l'outil ou de `origin.kind` lorsqu'il s'applique.
- `timestamp` : ISO 8601 UTC si la valeur brute est une date valide, sinon `null` ; une valeur brute invalide est conservée dans `source.raw_timestamp`. Rien n'est inventé.
- `parent_uuid` est copié tel quel. **Le graphe n'est pas reconstruit** et un parent absent n'est pas une erreur (catalogue §4.2-6 : signaler plutôt que reconstruire une causalité incertaine).
- `retention` vaut `full` pour tout contenu observé, `metadata_only` pour un inconnu ou malformé (voir D7), `excluded` pour `thinking`. Aucune troncature n'est faite ici (ASI-11), donc aucune à signaler ; le champ est présent pour ne pas casser le schéma ensuite.

### D6. Attribution des acteurs : champs structurels seulement
| Situation | `canonical_kind` | `actor` / confiance |
| --- | --- | --- |
| `user`, bloc `tool_result` | `tool.result` | `tool` / `explicit` |
| `user`, texte, `origin.kind = "human"` | `interaction.human_message` | `human` / `explicit` |
| `user`, texte, sans `origin`, sans `isMeta`, sans `isCompactSummary` | `interaction.human_message` | `human` / `heuristic`, `evidence_basis = derived`, `classification_rule = "user-text-default"` |
| `user`, texte, `isMeta` ou `isCompactSummary` vrai | `interaction.synthetic_message` | `harness` / `explicit` |
| `user`, texte, `origin.kind` autre que `human` | `interaction.synthetic_message` | `external` / `explicit`, valeur brute dans `source.discriminator` |
| `assistant`, bloc `text` | `interaction.agent_message` | `assistant` / `explicit` |
| `assistant`, bloc `tool_use` | `tool.requested` | `assistant` / `explicit` |
| `assistant`, bloc `thinking` ou `redacted_thinking` | `model.thinking_present` | `assistant` / `explicit` |

La détection par balises textuelles (`<command-name>`, `<local-command-stdout>`, notifications de tâche…) est **volontairement hors périmètre** (ASI-04). Limite connue : une expansion de slash command sans `isMeta` sera comptée comme message humain heuristique ; la confiance `heuristic` et la règle nommée la rendent visible. Les sous-types d'origine (tâche, continuation automatique, canal) ne sont pas distingués ici : ils restent regroupés sous `interaction.synthetic_message` avec la valeur brute conservée, et seront affinés par les items concernés.

Un bloc `text` dans un `user` à contenu tableau suit les mêmes règles que le texte en chaîne.

### D7. Dispositions de lignes, conservation et inconnus
Statuts de ligne, disjoints : `recognized`, `partially_recognized`, `unknown`, `intentionally_excluded`, `malformed` ; les lignes vides sont comptées à part.

- Ligne malformée (JSON invalide, valeur non objet) → `malformed`, un événement `unknown.record` (`mapping_status = malformed`, motif `invalid_json`, `not_an_object` ou `incomplete_last_line`, taille en octets, **aucun contenu**).
- Objet sans `type` chaîne exploitable ou `type` hors `user`/`assistant` → `unknown`, un événement `unknown.record` avec `record_type`, clés de premier niveau et taille, **sans contenu**. Motif : `not_supported_yet` si le type figure au catalogue §2.1 (`attachment`, `system`, `progress`, `queue-operation`, `summary`, etc.), sinon `unrecognized_type` (ou `missing_type`). La liste des types catalogués est une constante du code, avec un test.
- `user`/`assistant` : chaque bloc donne un événement. Un bloc de type inconnu (ou `image`/`document` non pris en charge) donne `unknown.content_block` (type et chemin conservés, **sans contenu** pour éviter d'embarquer du base64) ; les blocs voisins restent exploitables. La ligne est `partially_recognized` si elle mêle reconnu et inconnu/partiel, `recognized` si tous ses blocs sont reconnus ou exclus volontairement avec au moins un reconnu, `intentionally_excluded` si tous ses blocs sont exclus (ex. une ligne `thinking` seule), `unknown` si tous ses blocs sont inconnus.
- Un contenu `user`/`assistant` vide ou absent (`message.content` ni chaîne ni tableau) → ligne `unknown`, motif `unexpected_content_shape`, un événement `unknown.record`.
- `thinking` n'est pas un facteur de dégradation : l'événement `model.thinking_present` (`retention = excluded`, `mapping_status = intentionally_excluded`, **texte et signature non copiés**) rend l'exclusion visible et comptable.

`coverage` contient :
```
lines:   { non_empty, empty, valid_object, malformed, recognized, partially_recognized,
           unknown, intentionally_excluded }
blocks:  { recognized, partially_recognized, unknown, intentionally_excluded }
tool_correlation: { paired, pending, orphan, ambiguous }
line_dispositions: [ { line, status } … ]   // une entrée par ligne non vide
```
Invariants testés : `non_empty = valid_object + malformed` et `valid_object = recognized + partially_recognized + unknown + intentionally_excluded`. Le bilan par discriminant et les conséquences sur les questions d'analyse sont laissés à ASI-03 ; ici seul le nombre par statut est publié. « Tout comptabilisé » ne signifie pas « tout compris » : la spec le rappelle.

### D8. Appariement appel/résultat
Clé : `(session_id, tool_use_id)` (une session absente forme sa propre clé `null`). Jamais par proximité, nom d'outil ou texte. Deux passes sur les événements : indexation des `tool.requested` et des `tool.result`, puis liaison.

| Cas | `tool.requested` | `tool.result` |
| --- | --- | --- |
| 1 appel, 1 résultat | `correlation = paired`, `result_event_ids = [id]` | `correlation = paired`, `request_event_id = id` |
| appel sans résultat | `correlation = pending`, `outcome = pending`, `result_event_ids = []` | — |
| résultat sans appel | — | `correlation = orphan`, `request_event_id = null` |
| plusieurs résultats ou plusieurs appels pour la même clé | `correlation = ambiguous`, liste des résultats | `correlation = ambiguous`, `request_event_id = null` (aucun choix arbitraire) |

Les résultats peuvent précéder ou suivre l'appel dans le fichier ; l'ordre n'influe pas sur l'appariement (tests avec résultats inversés). `outcome` d'un résultat : `failure` si `is_error === true`, `success` si `is_error === false`, `unknown` si absent (le catalogue §4.2-8 : `false` établit seulement le statut déclaré par l'outil). L'`outcome` d'un appel apparié reste `unknown` (statut propre à l'appel non établi hors règle d'outil testée) ; seul `pending` est positif.

### D9. Payload d'un résultat d'outil
`observed_payload = { content_text, omitted_blocks }`. Si `content` est une chaîne, `content_text` la reprend telle quelle. Si c'est un tableau, les blocs `text` sont concaténés en `content_text` (séparés par `\n`) et les autres blocs sont listés dans `omitted_blocks` (`{ index, type }`, sans contenu). Un résultat avec `omitted_blocks` non vide est `partially_recognized` (événement et ligne). Pour `tool_use`, `observed_payload = { name, input }` (l'objet `input` est repris tel quel) ; l'`id` va dans `tool_use_id`. Les messages texte portent `{ text }`.

### D10. CLI
`asi normalize <fichier> [--output <fichier>]`.
- Sans `--output` : trace sur la sortie standard (UTF-8), erreurs et diagnostics sur la sortie d'erreur.
- Avec `--output` : écriture du fichier **après** réussite de la lecture et de la normalisation. Refus (code 2, rien écrit) si le chemin désigne la source : comparaison par `realpath` quand la cible existe, par `path.resolve` sinon (insensible à la casse sous Windows). Sert la garantie « source en lecture seule » et répond au cas de PowerShell 5.1 où `>` produit de l'UTF-16.
- Codes : `0` succès, y compris avec des lignes malformées ou inconnues (déclarées dans la couverture) ; `1` fichier illisible, absent, répertoire, ou écriture impossible ; `2` erreur d'usage (fichier manquant, option inconnue, arguments en trop, `--output` sans valeur, `--output` identique à la source). Les messages d'erreur ne reproduisent aucun contenu de trace.
- `--help` mentionne `normalize` ; `--version` est inchangé. Le comportement pour un argument inconnu autre que `normalize` reste celui d'ASI-00 (aide, code 0) ; son durcissement est l'objet d'ASI-10. L'analyse des arguments de `normalize` est manuelle, comme en ASI-00, sans `parseArgs` ni bibliothèque.

### D11. Tests et fixtures
- Fixture nominale : `session-01-r.jsonl`, attendus chiffrés (19 lignes, 2 humains heuristiques, 5 messages assistant, 6 appels, 6 résultats tous appariés, 0 inconnu, conservation vérifiée). Cela recoupe l'exemple `examples/session-evidence-01-r.md`.
- Fixtures de cas limites dans `fixtures/edge/` (petites, synthétiques, distinctes de `fixtures/*.jsonl` que `test/fixtures.test.js` impose valides) : `unknown-and-malformed`, `mixed-blocks`, `parallel-tools`, `orphans`, `provenance`.
- Les cas dépendant d'octets exacts (pas de saut de ligne final, CRLF, BOM, ligne finale tronquée) sont construits dans le test, en répertoire temporaire, pour ne pas dépendre de la normalisation des fins de ligne par Git sous Windows.
- Tests unitaires de `normalizeTranscript` sur chaînes, tests de la CLI par processus enfant, test de déterminisme (deux exécutions, sorties identiques), test de lecture seule (hash et taille de la source inchangés), test d'invariants de conservation sur toutes les fixtures.
- Le texte « instructions » d'un résultat d'outil de fixture (`provenance`) sert à vérifier qu'il reste une donnée : aucun acteur `human`, aucun effet.

### Compatibilité avec les garde-fous
Lecture seule (aucune écriture sauf `--output` explicite, jamais vers la source), sans réseau, sans LLM, sans exécution de contenu, sans accès à des chemins référencés dans la trace, dépendances nulles (`node:fs`, `node:path`, `node:crypto`).

## Risks / Trade-offs

- [Un `user` en texte sans signal de provenance est étiqueté humain à tort (expansion de commande, notification)] → Confiance `heuristic` et `classification_rule` visibles ; affinage délégué à ASI-04 et ASI-08 ; documenté comme limite.
- [`unknown.record` pour des types catalogués (`attachment`, `system`…) donne l'impression de lacunes dans une vraie session] → Motif `not_supported_yet` distinct ; ASI-03 en fait un bilan lisible ; aucune perte de comptage.
- [Le schéma de trace est figé trop tôt et gêne ASI-02] → `schema_version` pré-stable ; trace non destinée à un tiers avant ASI-02 ; changement de schéma = nouvelle version.
- [Contenus sensibles en clair dans la trace] → La trace est locale, produite sur demande ; protection traitée par ASI-11 ; avertissement dans le README.
- [Lecture intégrale en mémoire sur un très gros fichier] → Acceptable pour la première version ; mesure à faire sur un transcript volumineux autorisé avant ASI-12 ; pas de limite imposée ici.
- [Hypothèses du catalogue (`origin`, `isMeta`, `isCompactSummary`) fausses sur des versions réelles] → Fixtures synthétiques construites selon le catalogue seulement ; la vérification sur traces réelles autorisées reste à faire hors dépôt ; chaque règle est isolée et testée.
- [Comparaison de chemins `--output` incomplète (liens, casse)] → `realpath` et normalisation de casse sous Windows ; test sur chemin relatif et absolu ; le risque résiduel (liens durs) est accepté.
- [Node 20.19 non disponible localement] → Comme en ASI-00 : seul Node 24.12 est installé ; aucune API postérieure à Node 20 n'est utilisée ; vérification sous 20.19 à confier à un contributeur ou à une CI.

## Migration Plan

Pas de migration : fonctionnalité additive. Seul changement visible : le texte de l'aide, avec mise à jour de la spec `cli-bootstrap`, du test et du README. Retour arrière : retirer la commande et les deux modules.

## Open Questions

- Le jeu d'événements `interaction.synthetic_message` doit-il être scindé tôt (continuation automatique, notification de tâche) ? Reporté aux items ASI-04 et ASI-08 ; à revalider avec une trace réelle autorisée.
- Faut-il, avant ASI-02, un identifiant de rendu stable pour les sessions append-only (catalogue §4.2-9) ? Hors périmètre ; l'`event_id` positionnel l'autorise pour un préfixe inchangé.
