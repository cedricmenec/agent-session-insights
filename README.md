# Agent Session Insights

**Apprendre de chaque session agentique pour mieux réussir les prochaines missions.**

Le MVP vise à exporter une session Claude Code choisie explicitement vers un document Markdown portable, puis à s’appuyer sur ces preuves pour mener une rétrospective assistée par l’IA et proposer une amélioration à expérimenter.

Ce dépôt public sert de point de départ générique. La répétition et l’atelier se déroulent dans deux dépôts privés indépendants, initialisés depuis le même commit de départ.

## Prérequis

Git, Node.js ≥ 20.19, npm, OpenSpec 1.3.1 et Claude Code avec un accès configuré.

```sh
npm install -g @fission-ai/openspec@1.3.1
openspec --version
claude --version
```

## Démarrer

1. Placez-vous à la racine de votre copie de travail privée.
2. Lisez le [Product Intent Brief](docs/product-intent-brief.md), le [backlog MVP](docs/mvp-backlog.md) et le [proposal OpenSpec](openspec/changes/build-agent-session-insights/proposal.md).
3. Ouvrez la [Mission Card Shape](docs/missions/shape.md), [Build](docs/missions/build.md) ou [Evaluate](docs/missions/evaluate.md). Les trois squads peuvent démarrer avec la [fixture JSONL synthétique](fixtures/session-01-r.jsonl) et son [exemple de dossier de preuves](examples/session-evidence-01-r.md).
4. Lancez `openspec list`, puis `claude` depuis la racine. Dans Claude Code, utilisez `/opsx:explore` ou demandez à l’agent de lire votre Mission Card et le change existant `build-agent-session-insights`, puis de vous aider à réaliser la première action de la fiche. Coordonnez les contributions autour de ce change.
