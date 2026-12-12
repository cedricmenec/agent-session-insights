# BUILD | The Tool Builders

Construire une capacité déterministe qui transforme les traces agentiques en preuves exploitables.

## Votre mission

Construisez le MVP local d'Agent Session Insights : une CLI qui lit une session Claude Code choisie explicitement et produit un Session Evidence Pack portable, sans modifier la source ni transmettre les données sur le réseau. L'analyse qualitative reste séparée.

## Votre équipement de départ

- [Product Intent Brief](../product-intent-brief.md), [backlog MVP](../mvp-backlog.md) et [Starter Change OpenSpec](../../openspec/changes/build-agent-session-insights/proposal.md)
- [Fixture synthétique](../../fixtures/session-01-r.jsonl) et [exemple d’export](../../examples/session-evidence-01-r.md)
- Claude Code et OpenSpec

## Votre parcours

**Quête 1 | Explore.** Examinez la fixture et les exigences disponibles. Identifiez les événements pris en charge, les limites et le contrat d'interface minimal. Signalez les questions fonctionnelles à Shape et les besoins en preuves à Evaluate.

**Quête 2 | Delegate.** Organisez deux responsabilités indépendantes : par exemple lecture/normalisation d'une part, rendu CLI/intégration d'autre part. Confiez des missions à vos agents, avec critères de réussite, périmètres de fichiers distincts et tests. Ne présumez pas de l'architecture détaillée avant lecture du change.

**Quête 3 | Build & Verify.** Produisez un premier export sur la fixture, partagez-le tôt avec Evaluate et Shape. Intégrez les composants, vérifiez l'acceptation et les erreurs prévues. Préservez les références des preuves et signalez les omissions. Ajustez les tâches et le design si une décision fonctionnelle évolue.

**Quête 4 | Dogfood.** Sélectionnez une session de construction autorisée, générez le pack et transmettez-le à Evaluate. Participez à la recette et aux corrections raisonnables. Présentez ce qui fonctionne et ce qui reste à faire.

## Vos contributions aux autres squads

| Partenaire | Vous transmettez | Vous recevez |
| --- | --- | --- |
| Shape | Questions fonctionnelles, export et comportement réel | Exigences, scénarios, arbitrages |
| Evaluate | Contrat, premier export, pack issu de la session de construction | Besoins en preuves, retours sur leur exploitabilité |

## Votre Level Up

- Expérimenter la délégation de missions et les agents spécialisés.
- Coordonner un développement parallèle autour d'OpenSpec.
- Articuler traitement déterministe et analyse agentique.
- Vérifier les résultats par les scénarios et les tests.

**Résultat minimum utile :** un export local d'une fixture, même avec couverture limitée explicitement signalée. Ne pas implémenter exploration interactive, sous-agents, historique ou interface graphique dans le MVP.

## Première action

Ouvrez la fixture et le change. Demandez à votre agent de proposer une mission d'implémentation bornée, ses entrées/sorties et les tests correspondants. Faites valider le périmètre avant les écritures concurrentes.

**Règle commune :** pas de compétition, pas d'évaluation individuelle. Ne partagez aucune trace sensible et ne commitez que des données autorisées.
