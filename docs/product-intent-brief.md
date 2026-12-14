# Agent Session Insights | Product Intent Brief

*Observe. Understand. Evolve.*

## Pourquoi ?

Chaque fois que nous travaillons avec un agent IA, nous apprenons des choses : ce qui fonctionne bien, ce qui fonctionne moins bien et ce que nous pourrions faire autrement.

Pourtant, ces enseignements restent souvent enfouis dans nos conversations et nos journaux de session.

## Notre promesse

**Apprendre de chaque session agentique pour mieux réussir les prochaines missions.**

Agent Session Insights transforme les traces de sessions agentiques en matière première pour notre amélioration continue.

## Qu'est-ce que le produit permet ?

- **Observer** : retrouver ce qui s'est réellement passé pendant une session.
- **Comprendre** : identifier, avec l'aide d'un agent IA, ce qui a bien fonctionné et les difficultés rencontrées.
- **Progresser** : identifier une amélioration concrète à expérimenter lors d'une prochaine mission.

## Première version

Une CLI locale transforme le journal JSONL principal d'une session Claude Code explicitement sélectionnée en un document Markdown structuré : le **Session Evidence Pack**.

Ce document permet à un humain ou à un agent de retrouver ce qui a été demandé, ce que l'agent a fait, comment ils ont collaboré et comment le résultat a été vérifié, dans la limite des informations observables.

L'analyse rétrospective se fait ensuite avec un agent IA, indépendamment de la CLI. La première version n'embarque pas de LLM et ne traite qu'une seule session à la fois.

## Principes directeurs

- Préserver les faits observables, leurs références et les limites de couverture.
- Distinguer les faits de leur interprétation.
- Rendre les informations accessibles aux humains et aux agents.
- Protéger la confidentialité : traitement local, source inchangée, pas de transfert automatique.
- Privilégier la simplicité et laisser l'humain décider des améliorations à appliquer.

## Critère de réussite

À partir d'une session passée, être capable d'identifier une amélioration pertinente et concrète que nous pourrons expérimenter lors d'une prochaine mission.

Les intentions d’évolution sont dans le [backlog](../backlog/index.md). Les exigences et choix de conception sont élaborés avec OpenSpec.
