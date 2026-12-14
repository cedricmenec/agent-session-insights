#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const HELP = `asi - Agent Session Insights

Usage:
  asi --help       Affiche cette aide
  asi --version    Affiche la version

Aucune commande d'analyse n'est encore disponible.
`;

function readVersion() {
  const url = new URL('../package.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')).version;
}

const args = process.argv.slice(2);

if (args.includes('--version')) {
  console.log(readVersion());
} else {
  // Sans argument ou avec --help : aide (aucune autre commande n'existe encore).
  process.stdout.write(HELP);
}
