# Product Intent Brief

## User Problem

Chaque fois que nous travaillons avec un agent IA, nous apprenons des choses : ce qui fonctionne bien, ce qui fonctionne moins bien et ce que nous pourrions faire autrement.

Mais comment faire pour que ce que nous apprenons aujourd'hui nous aide à mieux travailler demain ?

## Product Promise

**Apprendre de chaque session agentique pour mieux réussir les prochaines missions.**

## Target User Experience

Je viens de terminer une mission avec un agent IA. Je souhaite prendre quelques instants pour apprendre de cette expérience.

1. **Je reviens sur mon expérience.** Je retrouve ce qui s'est passé pendant ma session, sans avoir à relire toute la conversation.
2. **J'en tire des enseignements.** Avec l'aide d'un agent IA, je comprends ce qui a bien fonctionné et ce que je pourrais améliorer.
3. **Je prépare mieux mes prochaines missions.** J'identifie des améliorations concrètes que je peux mettre en pratique dès maintenant.

Observer. Comprendre. Progresser. (Observe. Understand. Evolve.)

Ce parcours est indépendant des modalités d'implémentation CLI-first ou agent-first.

## MVP Scope

L’ambition du MVP est de pouvoir partir d'une session Claude Code et d'en tirer des enseignements utiles pour nos prochaines missions.

1. **Observer : Session Evidence Pack.** Un document structuré permettant de retrouver ce qui s'est réellement passé.
2. **Comprendre : Agentic Retrospective.** Une analyse assistée par l'IA pour tirer des enseignements de cette expérience.
3. **Progresser : une amélioration concrète.** Au moins une piste d'amélioration que je peux expérimenter lors d'une prochaine mission.

| Inclus | Reporté à plus tard |
| --- | --- |
| Analyse d'une seule session | Analyse de plusieurs sessions |
| Un outil local simple (CLI) | Expérience agent-first intégrée |
| Un document Markdown portable | Exploration interactive des traces |
| Une rétrospective assistée par l'IA | Évaluation automatisée |
| Des propositions d'amélioration | Capitalisation automatisée |

**Critère de réussite :** à partir d'une session passée, suis-je capable d'identifier une amélioration pertinente et concrète que je n'aurais pas nécessairement identifiée seul ?

## Constraints & Degrees of Freedom

**Constraints : ce qui n'est pas négociable**

- Respecter l'intention produit et le périmètre MVP.
- Utiliser OpenSpec comme référentiel commun.
- Distinguer les faits observés de leur interprétation par l'IA.
- Protéger les données et respecter leur confidentialité.
- Laisser à l'humain la décision d'appliquer les améliorations proposées.
- Privilégier la simplicité et l'utilité.

**Degrees of Freedom : ce que les squads peuvent décider**

- Leur manière de travailler avec les agents.
- Leurs choix de conception et d'implémentation dans le cadre du MVP.
- La façon de se coordonner et de répartir leurs activités.
- Les méthodes utilisées pour éprouver leurs résultats.
- Les améliorations qu'elles souhaitent proposer.

**Nous vous donnons une mission, pas une procédure à suivre.** Vous connaissez le résultat attendu et les contraintes à respecter. À vous de trouver la meilleure manière d'y parvenir, avec vos agents et les autres squads.

Les exigences techniques et les critères d'acceptation trouveront leur place dans OpenSpec.
