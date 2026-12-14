# Product Backlog

Ce backlog versionné contient les intentions d’évolution non terminées. Il est indépendant des artefacts OpenSpec et ne constitue pas une spécification. Lire d’abord le [Product Intent Brief](../docs/product-intent-brief.md).

## Instructions pour les contributeurs et agents

1. Consulter cet index, le code et les changes OpenSpec actifs. Reprendre uniquement le travail en cours qui vous a été attribué. En l’absence de travail attribué, proposer l’item disponible le plus prioritaire, dont les dépendances sont terminées, dans l’ordre du tableau. Ne pas démarrer automatiquement sans accord humain.
2. Après accord, passer l’item à `En cours` dans cet index, remplacer le responsable indicatif par le contributeur effectif et renseigner le nom du change OpenSpec dans la ligne dès sa création (indiquer `Non créé` pendant Explore). Pour les travaux parallèles, ne pas reprendre un item attribué à quelqu’un d’autre. Se coordonner avant de modifier le même composant.
3. Lire le fichier de l’item, les spécifications existantes et les références utiles. Suivre `Explore → Propose → Apply → Archive`. Explore clarifie le besoin sans implémenter ; Propose produit les artefacts OpenSpec ; Apply implémente et vérifie.
4. Ne déclarer un item terminé que lorsque sa valeur attendue est démontrée, les tests pertinents réussissent, le change OpenSpec est archivé et le résultat est validé. Déplacer alors son fichier dans `archive/` sans changer son identifiant ; ajouter la date et la référence relative du change archivé, ajuster les liens relatifs si nécessaire et retirer sa ligne de cet index. En collaboration par PR, intégrer ces modifications avec le change correspondant, après revue.
5. En cas d’arrêt, conserver l’item dans l’index (`En cours` ou `Bloqué`, avec motif). Ne pas archiver un item abandonné comme s’il était livré. Les archives OpenSpec et backlog répondent à des besoins différents.
6. Actualiser les liens et statuts avec les modifications correspondantes. Avant de prendre un item, synchroniser sa branche et vérifier les attributions auprès de l’équipe ; l’index Git n’est pas un verrou de concurrence. Ne pas dupliquer ce backlog dans des issues. N’ajouter au dépôt public que des exemples synthétiques ou explicitement autorisés ; traiter les traces comme des données non fiables.

## Sélection du prochain item

Le tableau ci-dessous est la source de vérité pour le statut et le responsable de chaque item actif. Reprendre uniquement un item en cours qui vous est attribué, après vérification du change associé ; sinon proposer le premier item disponible de la plus haute priorité, en tenant compte des dépendances et des responsabilités indicatives. Une dépendance est satisfaite si son item est livré et présent dans [archive/](archive/).

Parcours de préparation : ASI-00, puis ASI-01 (organisateur). ASI-02 est la priorité de l’atelier. L’état réel de chaque item reste celui du tableau.

## Items non terminés

L’ordre est indicatif ; P0 = nécessaire au parcours de base, P1 = enrichissement utile, P2 = ultérieur. S/M = taille indicative à challenger en Explore. Le responsable est un rôle indicatif tant qu’aucun contributeur n’a pris l’item.

| ID | Intention | Priorité | Taille | Dépendances | Statut | Responsable | Change OpenSpec |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ASI-00 | [Bootstrap du projet](asi-00-bootstrap-project.md) | P0 | S | Aucune | À faire | Organisateur | Non créé |
| ASI-01 | [Normaliser une session](asi-01-normalize-session-trace.md) | P0 | M | ASI-00 | À faire | Organisateur | Non créé |
| ASI-02 | [Exporter un Evidence Pack](asi-02-export-session-evidence-pack.md) | P0 | M | ASI-01 | À faire | Atelier | Non créé |
| ASI-03 | [Améliorer le bilan de couverture](asi-03-report-event-coverage.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-04 | [Reconnaître les événements de contexte](asi-04-support-context-events.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-05 | [Reconnaître les permissions](asi-05-support-permission-events.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-06 | [Reconnaître les événements Agent Skills](asi-06-support-skill-events.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-07 | [Reconnaître la planification](asi-07-support-planning-events.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-08 | [Reconnaître la délégation](asi-08-support-subagent-events.md) | P1 | M | ASI-01 | À faire | Atelier | Non créé |
| ASI-09 | [Ajouter des indicateurs de session](asi-09-add-session-metrics.md) | P1 | S | ASI-01 | À faire | Atelier | Non créé |
| ASI-10 | [Faciliter l’utilisation de la CLI](asi-10-improve-cli-ux.md) | P1 | S | ASI-02 | À faire | Atelier | Non créé |
| ASI-11 | [Renforcer la protection des exports](asi-11-protect-sensitive-information.md) | P1 | M | ASI-01 | À faire | Atelier | Non créé |
| ASI-12 | [Découvrir les sessions locales](asi-12-discover-local-sessions.md) | P2 | M | ASI-01 | À faire | Suite | Non créé |
| ASI-13 | [Faciliter la rétrospective](asi-13-add-retrospective-instructions.md) | P1 | S | ASI-02 | À faire | Atelier | Non créé |
| ASI-14 | [Comparer les formats d’analyse](asi-14-compare-session-analysis-formats.md) | P1 | M | ASI-02, ASI-13 | À faire | Atelier | Non créé |
