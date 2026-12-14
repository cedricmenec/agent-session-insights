# Agent Session Insights

*Observe. Understand. Evolve.*

**Apprendre de chaque session agentique pour mieux réussir les prochaines missions.**

Agent Session Insights vise à transformer le journal d’une session Claude Code en un document structuré, lisible par un humain et exploitable par un agent d’analyse.

À partir de ce document, le lecteur peut retrouver les demandes, les actions et les résultats observés, puis identifier ce qui pourrait être amélioré lors d’une prochaine mission.

## Première version

Le parcours cible est simple :

```text
Journal Claude Code (JSONL)
        |
        v
Trace canonique (événements normalisés)
        |
        v
Session Evidence Pack (Markdown référencé)
        |
        v
Rétrospective avec un agent IA (hors CLI)
```

La trace canonique facilite le traitement déterministe des événements. L’Evidence Pack en constitue une représentation documentaire autonome, avec des preuves référencées et des limites explicites. La CLI n’émet pas de jugement sur la session ; l’interprétation intervient ensuite, avec l’agent d’analyse et l’humain.

**État du projet :** socle de bootstrap en place (CLI `asi` exécutable avec `--help` et `--version`, tests automatisés). Aucune commande d’analyse n’est encore implémentée. Consulter le [backlog actif](backlog/index.md) et les spécifications OpenSpec pour suivre les capacités livrées.

## Découvrir le produit

- [Product Intent Brief](docs/product-intent-brief.md) : le problème, la promesse et le périmètre.
- [Fixture JSONL synthétique](fixtures/session-01-r.jsonl) : un exemple d’entrée.
- [Exemple cible de Session Evidence Pack](examples/session-evidence-01-r.md) : un document réalisé manuellement, pas encore généré par la CLI.
- [Catalogue des événements Claude Code](docs/reference/claude-code-event-catalog.md) : la connaissance du format source, à valider au fil des découvertes.

## Contribuer

Prérequis : Git, Node.js >= 20.19, npm, OpenSpec 1.3.1 et Claude Code configuré si utilisé. Le projet n’a aucune dépendance d’exécution ni de développement.

Depuis la racine d’une copie de travail :

```sh
npm install -g @fission-ai/openspec@1.3.1
openspec --version
openspec list
claude --version
```

Installer, lancer la CLI et exécuter les tests :

```sh
npm install
npm start -- --help      # ou : node src/cli.js --help
npm start -- --version
npm test
```

La commande `asi` est déclarée dans `package.json` (`bin`) ; `npm link` la rend disponible dans le terminal.

Lire [AGENTS.md](AGENTS.md), puis le [backlog](backlog/index.md). Choisir un item avec l’équipe et suivre le workflow OpenSpec : Explore, Propose, Apply, Archive.

Les commandes et Agent Skills OpenSpec pour Claude Code sont déjà versionnées dans `.claude/`. Avec Claude Code, lancer `claude`, puis par exemple :

```text
/opsx:explore
```

Demander à l’agent de prendre connaissance d’AGENTS.md et d’explorer l’item sélectionné. Ne pas implémenter avant revue des artefacts OpenSpec.

## Confidentialité

Le traitement cible est local, sans appel réseau ni modification du journal d’origine. Les traces et exports peuvent contenir des secrets ou des données propriétaires. Ne publier que des fixtures synthétiques ou explicitement autorisées ; vérifier les exports avant tout partage.
