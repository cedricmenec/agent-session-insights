# ASI-16 | Renommer la CLI en claude-session-insights

## Contexte

La CLI est actuellement exposée sous le nom `asi` (champ `bin` de `package.json`). Ce nom est court mais peu explicite pour un utilisateur qui découvre l’outil.

## Intention

Renommer la commande de `asi` en `claude-session-insights` : mettre à jour le binaire déclaré dans `package.json` et toute la documentation (README, exemples, instructions, aide de la CLI, specs OpenSpec concernées) qui référence l’ancien nom.

## Signal de réussite

`claude-session-insights` est la seule commande documentée et fonctionnelle ; plus aucune référence à la commande `asi` ne subsiste dans la documentation ni dans l’aide, et les tests passent. Les identifiants de backlog `ASI-xx` ne sont pas concernés.

## Références

[Product Intent Brief](../docs/product-intent-brief.md)
