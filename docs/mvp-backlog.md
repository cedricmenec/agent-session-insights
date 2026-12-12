# Backlog MVP | Export portable et première boucle rétrospective

| ID | Capacité candidate | Résultat attendu |
| --- | --- | --- |
| MVP-01 | Sélection d'une session JSONL explicite | Lire une seule session sans altérer la source |
| MVP-02 | Normalisation des événements pris en charge | Messages, actions et résultats d'outils intelligibles ; limites signalées |
| MVP-03 | Chronologie et références de preuves | Retrouver la provenance des constats |
| MVP-04 | Export du Session Evidence Pack | Markdown portable, autonome, local, utilisable hors Claude Code |
| MVP-05 | Gestion des erreurs et des données sensibles | Erreurs explicites, omissions/troncatures signalées, export vérifié avant partage ; aucun envoi réseau |
| MVP-06 | Framework et prompt d'analyse versionnés | Rétrospective qualitative fondée sur les preuves, levier d'amélioration et expérimentation |
| MVP-07 | Validation et portabilité | Tests sur fixture ; analyse dans Claude Code et Copilot 365 si autorisé ; dogfooding |

Métriques simples (durée, tokens) : candidates selon disponibilité réelle et budget ; ne pas compromettre l'export qualitatif. Pas d'exploration interactive, de découverte automatique, de Skill intégrée obligatoire, d'analyse intersessions, de base de données, serveur, UI, automatisation du transfert ou scoring global. L'ordre et la granularité des tâches OpenSpec seront dérivés de ce backlog, et non confondus avec lui.
