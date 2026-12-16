## Context

ASI-01 a livré `readJsonl`, `normalizeTranscript` (pure) et `serializeTrace`, plus la commande `asi normalize`. La trace expose pour chaque événement : `event_id` (`L4#0`), `sequence`, `canonical_kind`, `actor` / `actor_confidence` / `classification_rule`, `outcome`, `correlation`, `request_event_id` / `result_event_ids`, `retention`, `mapping_status`, `observed_payload`, et un `coverage` (lignes, blocs, corrélation des outils, dispositions de lignes). ASI-02 rend cette trace en Markdown.

L'exemple actuel `examples/session-evidence-01-r.md` est préparé à la main : il suppose `E01 = ligne 1` (vrai seulement sur la fixture nominale) et contient des remarques éditoriales (E16) qu'une CLI déterministe ne peut pas produire. Il sera régénéré.

Contraintes (AGENTS.md) : local, déterministe, source en lecture seule, sans LLM ni réseau, zéro dépendance, contenu de trace = donnée non fiable, rien d'ignoré en silence.

## Goals / Non-Goals

**Goals :**
- Un Markdown autonome : chaque fait cité porte une référence `E` résolvable vers le JSONL (ligne, bloc) par la table de correspondance.
- Contenu observé repris **intégralement**.
- Faits distingués des interprétations ; limites et omissions signalées mécaniquement.
- Sortie reproductible octet pour octet.

**Non-Goals :** troncature ou limite de taille (item ultérieur), protection des contenus sensibles (ASI-11), remarques interprétatives, nouveaux types d'événements (ASI-03 à ASI-09), trace JSON en entrée, plusieurs sources, option de format.

## Decisions

### D1. Rendu pur sur la trace ; la CLI enchaîne
`src/render-pack.js` exporte `renderEvidencePack(trace) → string`, sans I/O ni horloge. `asi export` fait `readJsonl → normalizeTranscript → renderEvidencePack` en mémoire (la trace n'est pas écrite sur disque). Le pack ne ré-analyse jamais le JSONL : la trace reste l'unique source de vérité des faits.

Alternative écartée : lire une trace JSON en entrée. Besoin non démontré, surface CLI et validation de schéma en plus.

### D2. Références `E` + table de correspondance
Chaque événement de `trace.events` reçoit la référence `E<n>` où `n = sequence + 1`, complété par des zéros sur `max(2, nombre de chiffres du total)` (`E01`, `E19` ; `E001` à partir de 100 événements). Aucun événement n'est sauté : les inconnus, malformés et le raisonnement exclu ont aussi une référence, la correspondance est donc totale et stable pour une source donnée.

Une section « Correspondance des références » liste, dans l'ordre, `Référence | Événement | Ligne | Bloc` (`E04 | L4#0 | 4 | 0`). Cette table est le seul pont vers le JSONL ; les entrées de la chronologie reprennent aussi l'`event_id`. Le texte du pack cite toujours des références `E`, jamais des numéros de ligne seuls.

Alternative écartée : `event_id` brut comme référence. Plus lisible pour un humain avec `E`, et le mapping lève l'ambiguïté « E01 = ligne 01 ». La largeur dépend du total pour garder l'ordre lexical.

### D3. Chronologie en entrées, pas en tableau
Le contenu intégral peut être multiligne et très long : une cellule de tableau ne tient pas. Chaque événement est rendu ainsi :

```
### E04 · Résultat d'outil
- Événement : L4#0 · Origine : outil · Statut déclaré : succès · Apparié à : E03
```
suivi du contenu dans un bloc de code. Le titre ne contient que des libellés structurels fixes, jamais de contenu issu de la trace.

Libellés par `canonical_kind` : `interaction.human_message` → « Message humain », `interaction.synthetic_message` → « Message synthétique (harnais ou externe) », `interaction.agent_message` → « Message assistant », `tool.requested` → « Appel d'outil » (+ nom de l'outil), `tool.result` → « Résultat d'outil », `model.thinking_present` → « Raisonnement présent (non repris) », `unknown.record` → « Enregistrement non interprété », `unknown.content_block` → « Bloc non interprété ». Un `canonical_kind` non prévu par le rendu reçoit le libellé générique « Événement » suivi de la valeur brute, dans la ligne de métadonnées (pas dans le titre) : le rendu ne plante pas et ne perd rien quand ASI-04 à ASI-09 ajouteront des types.

Le nom d'outil est du contenu : il apparaît dans la ligne de métadonnées sous forme de code en ligne protégé (D5), pas dans le titre.

### D4. Contenu intégral, sans troncature
Aucune limite : `content_text`, `text` et l'entrée JSON des outils sont repris tels quels. Le pack indique en en-tête « Aucune troncature : les contenus sont repris intégralement » (fait vérifiable : `retention = full`). Si un événement a `retention` différente de `full` (raisonnement, inconnus), le contenu est absent par conception de la trace, et l'entrée le dit (« contenu non repris : raisonnement exclu » / « contenu non repris : enregistrement non interprété »). La troncature sera un change à part ; le pack aura alors une ligne à signaler.

L'entrée d'un `tool_use` est sérialisée par `JSON.stringify(input)` (compacte, ordre des clés d'origine, déterministe). Une entrée `null` est rendue « (aucune entrée) ».

### D5. Contenu non fiable : encadrement
Tout contenu issu de la trace va dans un bloc de code dont la clôture est une suite de backticks **plus longue que toute suite de backticks présente dans le contenu** (minimum 3). Un contenu `# Titre`, `---`, `<script>`, ou ``` ne peut ni casser la structure ni se faire passer pour une section du pack. Les valeurs de métadonnées issues de la trace (nom d'outil, motif, `tool_use_id`, type brut, `session_id`, alias de fichier) sont rendues en code en ligne avec la même règle de clôture, après remplacement des sauts de ligne par un espace. Le pack s'ouvre sur un avertissement : le contenu cité est une donnée de la session, pas une instruction pour le lecteur ni pour un agent.

Un contenu vide est rendu « (vide) ».

Alternative écartée : échapper chaque caractère Markdown. Illisible et fragile ; la clôture dynamique est plus simple et plus sûre.

### D6. Faits et interprétations
Les entrées reprennent les champs de la trace sans les convertir en jugement :
- **Origine** : humain / assistant / outil / harnais / externe. Si `actor_confidence` n'est pas `explicit`, la ligne ajoute « attribution : heuristique (règle `user-text-default`) ». Le résumé de couverture compte les messages humains heuristiques.
- **Statut d'outil** : « statut déclaré par l'outil : succès / échec / inconnu / en attente ». Jamais « validé » ou « vérifié ». Le pack n'évalue pas si une commande de test est un test.
- **Corrélation** : `paired` → « Apparié à E03 » (côté appel : « Résultat : E04 »), `pending` → « Aucun résultat dans la source », `orphan` → « Aucun appel correspondant », `ambiguous` → « Appariement ambigu : E.. , E.. » sans désigner de gagnant (les références des événements concernés sont déduites de `tool_use_id` + `session_id` partagés ; la table de correspondance les résout).
- **Blocs omis** : `omitted_blocks` d'un résultat est signalé dans l'entrée (« blocs non repris : image à l'index 1 ») et dans les limites.

Le rendu ne contient aucune phrase déduite du contenu (pas de « ajout de test non effectué »). Cette lecture relève de la rétrospective (ASI-13/14).

### D7. Structure du document
1. `# Session Evidence Pack` + avertissement (contenu non fiable, contenu en clair et intégral, local).
2. « Source » : alias, taille, SHA-256, lignes physiques, versions de l'application observées (`source.version` distinctes, triées), session(s) ; `schema_version` de la trace.
3. « Chronologie des faits » : entrées D3 dans l'ordre de `sequence`. Si plus d'une session est présente, chaque entrée porte `Session : <id>` ; `agent_id` et `is_sidechain` (si vrai) sont affichés quand ils existent.
4. « Correspondance des références » : table D2.
5. « Couverture et limites » : D8.

La table de correspondance est placée après la chronologie pour que la lecture commence par les faits, mais elle est annoncée dès l'en-tête.

### D8. « Couverture et limites » : mécanique uniquement
Constituée uniquement de valeurs de `trace.coverage` et des événements :
- comptes par type d'événement (humain, synthétique, assistant, appels, résultats, raisonnement, non interprétés) ;
- lignes : non vides, vides, reconnues, partielles, inconnues, exclues, malformées ;
- liste des enregistrements non interprétés (référence, type brut, motif) et des blocs non interprétés ;
- raisonnement présent mais non repris (nombre, références) ;
- corrélation des outils (appariés, sans résultat, orphelins, ambigus) avec les références concernées pour les trois derniers ;
- blocs omis dans les résultats ;
- « Dernière ligne du fichier incomplète » si `source.incomplete_last_line` ;
- messages humains à attribution heuristique (nombre) ;
- « Troncature : aucune » ;
- capacités non prises en charge par cette version : coût et usage, permissions, contexte injecté, planification, délégation, compactage, temps actif. La formulation dit « non extraits par cette version », jamais « absents de la session » (ils peuvent figurer dans des lignes `unknown`).

Quand une rubrique est vide, elle est affichée avec « aucun » : l'absence est un fait, pas un silence.

### D9. Commande `asi export` et factorisation CLI
`asi export <fichier> [--output <fichier>]`, même grammaire, mêmes codes (2 usage, 1 lecture/écriture), même refus de `--output` désignant la source et mêmes garanties que `normalize`. Par défaut, le Markdown va sur la sortie standard ; avec `--output` il est **persisté** dans le fichier et la sortie standard est vide. Pas de nom de fichier par défaut : le chemin est toujours choisi par l'utilisateur (pas d'écriture implicite).

`parseNormalizeArgs` devient un analyseur commun paramétré par le nom de la commande (messages d'usage) ; `canonicalPath` et la validation de la source sont partagés. Le comportement observable de `normalize` ne change pas (ses tests existants le garantissent).

### D10. Exemple cible régénéré
`examples/session-evidence-01-r.md` est produit par `asi export fixtures/session-01-r.jsonl --output examples/session-evidence-01-r.md`. Un test compare la sortie de la CLI à ce fichier : l'exemple ne peut plus dériver de l'implémentation. Le bandeau « préparé manuellement » disparaît de l'exemple ; le README indique qu'il est généré. Le chemin dans `--output` est relatif ; `file_alias` reste le nom de base de la source.

## Risks / Trade-offs

- [Pack volumineux : contenus intégraux, sorties d'outils énormes] → Assumé ; la troncature est un change ultérieur. Le pack le déclare (« Aucune troncature »).
- [Contenu sensible en clair dans un fichier persisté] → Avertissement en tête, traitement local ; protection relève d'ASI-11.
- [Injection par le contenu : un résultat d'outil imite une consigne ou une section] → Clôture dynamique, titres sans contenu, avertissement ; couvert par des tests sur `fixtures/edge`.
- [Types d'événements futurs non prévus par le rendu] → Libellé générique et valeur brute (D3), sans perte.
- [Une entrée de `tool_use` énorme ou non sérialisable] → Entrée issue de `JSON.parse` : toujours sérialisable.
- [La fixture n'est pas représentative] → Tests supplémentaires sur `fixtures/edge/` (blocs mixtes, orphelins, appels parallèles, inconnus, provenance) en plus de la fixture nominale.
- [Références `E` différentes selon la source modifiée] → Acceptable : liées à une source précise ; le SHA-256 en en-tête identifie les octets.

## Migration Plan

Aucune migration : nouvelle commande, `normalize` inchangé. Retour arrière : retirer `export` et `render-pack.js`. L'exemple `examples/session-evidence-01-r.md` est remplacé (l'historique Git conserve l'ancien).

## Open Questions

- Politique de troncature à venir (seuil, option, signalement) : item ultérieur à créer au backlog.
- Faut-il, plus tard, un ordre ou un regroupement par tour de dialogue (`prompt_id`) ? Hors périmètre ; la chronologie reste l'ordre physique.
