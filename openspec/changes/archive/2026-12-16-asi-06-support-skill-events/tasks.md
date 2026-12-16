## 1. Backlog et cadrage

- [x] 1.1 Passer ASI-06 à `En cours` dans `backlog/index.md`, avec le contributeur effectif et le change `asi-06-support-skill-events`

## 2. Fixtures synthétiques

- [x] 2.1 Créer `fixtures/edge/skill-events.jsonl` (contenus fictifs marqués, jamais de trace réelle) : `skill_listing` (`skillCount` valide, absent, non entier ; noms, empreintes et contenu fictifs) ; `skill_mention` (valide, sans `skillName`, nom atypique de 200 caractères) ; `invoked_skills` (valide avec `path` et `content` fictifs, `skills` non tableau, nom non conforme, 60 entrées) ; appels `Skill` avec résultat (valide, sans `skill`, nom atypique) ; messages humains `origin.kind = "human"` avec slash command (avec et sans `<command-args>`, balises non ancrées, nom non conforme), sans `origin` avec balises, et un `user` `isMeta` portant les mêmes balises ; message `isMeta` de corps de skill et message humain ordinaire autour
- [x] 2.2 Vérifier que `test/fixtures.test.js` couvre automatiquement la nouvelle fixture (invariants, absence d'erreur) ; retirer `skill_listing` de `fixtures/edge/context-events.jsonl` ou de toute fixture où il sert d'inconnu, en le remplaçant par `plan_mode`

## 3. Normalisation (`src/normalize.js`)

- [x] 3.1 Ajouter `skill_listing` à `CONTEXT_ATTACHMENT_TYPES` ; `skill_count` dans le payload de `context.injected` pour ce seul type (entier ≥ 0, sinon `null`, clé absente pour les autres types) ; ni noms, ni empreintes, ni contenu
- [x] 3.2 `skill.mentioned` : entrée de dispatch pour `skill_mention`, payload `{ skill_name, metadata_omitted }`, `partially_recognized` si `skillName` absent ou non conforme
- [x] 3.3 `skill.state_observed` : entrée de dispatch pour `invoked_skills`, payload `{ skill_count, skill_names, size_bytes, metadata_omitted }` (50 noms au plus, `skills`, `skill_names` et `skills_truncated` dans `metadata_omitted`), jamais `path` ni `content`
- [x] 3.4 `skill_name` dans le payload du `tool.requested` dont `name === "Skill"` (`safeValue(input.skill)`, `null` sinon, clé absente pour les autres outils), sans changer `canonical_kind`, corrélation ni `outcome`
- [x] 3.5 `slash_command` sur l'`interaction.human_message` de provenance humaine explicite dont le texte commence par les balises (regex ancrée, nom borné, `args_present`, `rule = "slash-command-tags"`), sans modifier acteur, confiance ni `retention`, sans événement supplémentaire ; clé absente sinon
- [x] 3.6 Vérifier que `coverage` (`record_types`, `subtypes`, `block_types`) et les invariants restent cohérents, que `schema_version` reste `1` et qu'aucun lien par proximité n'est produit

## 4. Rendu (`src/render-pack.js`)

- [x] 4.1 Libellés et entrées de `skill.mentioned` et `skill.state_observed` (sans corps, « Origine : harnais », noms en code en ligne protégé, `metadata_omitted`, « Contenu non repris ») ; « Skills listées : N (rapportées par la source) » pour `skill_listing`
- [x] 4.2 « Skill invoquée par l'outil » sur le `tool.requested` `Skill` et « Slash command » (avec « Arguments : présents ») sur le message humain, contenu intégral inchangé
- [x] 4.3 Comptes d'événements (mentions, états, appels `Skill`, slash commands) et rubrique « Skills » après « Permissions » : cinq familles séparées sans total, au plus cinq références, limites conditionnelles et limite toujours affichée

## 5. Tests

- [x] 5.1 Migrer les tests qui utilisaient `skill_listing` comme exemple de type non pris en charge (`test/normalize.test.js`, `test/render-pack.test.js`, assertions de sous-types) vers `plan_mode`
- [x] 5.2 `test/normalize.test.js` : listing (compte valide et invalide, aucun nom ni empreinte), mention (valide, sans nom, atypique), état (valide, mal formé, 60 entrées, aucun `path` ni `content`), appel `Skill` (nom, sans nom, autre outil sans `skill_name`, aucun événement supplémentaire, corrélation intacte), slash command (avec et sans arguments, non ancrée, heuristique, nom non conforme, `isMeta`), acteur et confiance inchangés, absence de lien par proximité, couverture, invariants sur toutes les fixtures, déterminisme
- [x] 5.3 `test/render-pack.test.js` : entrées des deux kinds, indications sur l'appel `Skill` et la slash command, listing avec compte, rubrique « Skills » (vide, remplie, slash command seule), limites conditionnelles et permanente, nom atypique non reproduit, aucune valeur fictive de contenu, nombre d'entrées égal au nombre d'événements
- [x] 5.4 Exécuter la suite complète (`npm test`)

## 6. Documentation et exemple (obligatoire)

- [x] 6.1 Mettre à jour `README.md` : signaux de skills reconnus (listing en contexte injecté, mention, appel `Skill`, slash command, état), ce qu'ils établissent et n'établissent pas, limites (nature d'une slash command non établie, aucun lien déduit, `dynamic_skill` non extrait, noms de skills repris en clair), procédure pour tester sur une session réelle
- [x] 6.2 Annoter `docs/reference/claude-code-event-catalog.md` : statut d'implémentation ASI-06 pour `skill_listing`, `skill_mention`, `invoked_skills`, l'outil `Skill` et la slash command ; noms `skill.mentioned` et `skill.state_observed` marqués comme propositions de conception ; `dynamic_skill` et outils `ListSkills`/`SearchSkills`/`SuggestSkills`/`propose_skills` non implémentés ; formes à confirmer sur traces réelles
- [x] 6.3 Régénérer `examples/session-evidence-01-r.md` par `asi export` et relire (aucune remarque éditoriale) ; vérifier que la fixture nominale reste sans signal de skill
- [x] 6.4 Actualiser `backlog/index.md` (statut, change) et vérifier les références croisées (items ASI-07, ASI-08, ASI-11 mentionnant skills, noms ou chemins)

## 7. Clôture

- [x] 7.1 Après validation : archiver le change OpenSpec (synchroniser les delta specs), déplacer `backlog/asi-06-support-skill-events.md` vers `backlog/archive/` (date et référence du change archivé, liens relatifs ajustés) et retirer sa ligne de l'index
