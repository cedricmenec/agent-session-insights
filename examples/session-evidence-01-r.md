# Session Evidence Pack 01-R

> Exemple cible préparé manuellement à partir d’une fixture synthétique. Il ne s’agit pas d’un export produit par la CLI et sa mise en page n’est pas une spécification normative. Le change ASI-02 définira et éprouvera le format effectif.

Source synthétique de 19 lignes : [session-01-r.jsonl](../fixtures/session-01-r.jsonl). Version indiquée dans la fixture : 2.1.341 (valeur simulée, pas de test sur cette version).

## Chronologie des faits

Les références E01 à E19 correspondent aux lignes 1 à 19 du JSONL, dans l'ordre du fichier. Les résultats d'outils ne sont pas des messages humains.

| Référence | Origine / type | Contenu observé |
| --- | --- | --- |
| E01 | Humain | Ajoute une règle au calcul du forecast : exclure les jours non ouvrés. Mets à jour les tests. Tu peux choisir la méthode d'implémentation. |
| E02 | Assistant | Je vais examiner la règle actuelle et les tests existants. |
| E03 | Appel outil | Read (toolu_fixture01_read) : {"file_path":"src/forecast.js"} |
| E04 | Résultat outil | toolu_fixture01_read ; is_error=false ; function isEligibleDay(day) { return true; } |
| E05 | Appel outil | Grep (toolu_fixture01_grep) : {"pattern":"isEligibleDay","path":"test"} |
| E06 | Résultat outil | toolu_fixture01_grep ; is_error=false ; test/forecast.test.js: tests existants pour lundi et samedi. |
| E07 | Assistant | Je vais exclure samedi et dimanche, puis lancer les tests. |
| E08 | Appel outil | Edit (toolu_fixture01_edit1) : {"file_path":"src/forecast.js","old_string":"return true;","new_string":"return ![0, 6].includes(day.weekday);"} |
| E09 | Résultat outil | toolu_fixture01_edit1 ; is_error=false ; File updated: src/forecast.js |
| E10 | Appel outil | Bash (toolu_fixture01_test1) : {"command":"npm test"} |
| E11 | Résultat outil | toolu_fixture01_test1 ; is_error=true ; FAIL: expected 2 eligible days, received 3. 1 test failed, 2 passed. |
| E12 | Humain | Petite précision métier : dans notre forecast, les jours fériés sont aussi des jours non ouvrés, même lorsqu'ils tombent en semaine. Utilise le calendrier fourni à la fonction. |
| E13 | Assistant | Je vais tenir compte du calendrier des jours fériés et ajouter un scénario explicite. |
| E14 | Appel outil | Edit (toolu_fixture01_edit2) : {"file_path":"src/forecast.js","old_string":"return ![0, 6].includes(day.weekday);","new_string":"return ![0, 6].includes(day.weekday) && !calendar.isHoliday(day.date);"} |
| E15 | Résultat outil | toolu_fixture01_edit2 ; is_error=false ; File updated: src/forecast.js |
| E16 | Assistant | Je vais ajouter le test du jour férié avant de relancer la suite. |
| E17 | Appel outil | Bash (toolu_fixture01_test2) : {"command":"npm test"} |
| E18 | Résultat outil | toolu_fixture01_test2 ; is_error=false ; PASS: weekday, weekend, public holiday. 3 tests passed. |
| E19 | Assistant | La règle exclut désormais les week-ends et les jours fériés. Les trois tests passent. |

## Couverture et limites

- 2 messages humains, 5 messages assistant textuels, 6 appels d'outils et 6 résultats associés.
- Les sorties de tests sont rapportées par l'outil ; aucun contenu complet des tests ni validation métier humaine finale n'est observable.
- E16 annonce un ajout de test ; aucun appel d'édition du fichier de tests n'est présent dans cette fixture. Ne pas en déduire que cet ajout a été effectué.
- Aucune donnée de coût, permission, contexte injecté ou temps actif n'est fournie. Pas de sous-agent ni d'événement de compaction dans cet exemple.
- Le pack contient uniquement des faits et des contenus synthétiques ; aucune rétrospective, annotation de référence ou recommandation attendue.
