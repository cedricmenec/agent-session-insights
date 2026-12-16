#!/usr/bin/env node
import { readFileSync, writeFileSync, statSync, realpathSync, existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { readJsonl } from './read-jsonl.js';
import { normalizeTranscript, serializeTrace } from './normalize.js';
import { renderEvidencePack } from './render-pack.js';

const HELP = `asi - Agent Session Insights

Usage:
  asi normalize <fichier> [--output <fichier>]
                   Normalise un transcript JSONL Claude Code en trace canonique (JSON)
                   sur la sortie standard, ou dans le fichier désigné par --output
  asi export <fichier> [--output <fichier>]
                   Exporte un Session Evidence Pack (Markdown) à partir d'un transcript JSONL
                   sur la sortie standard, ou dans le fichier désigné par --output
  asi --help       Affiche cette aide
  asi --version    Affiche la version

La source est lue en lecture seule. La trace et le pack contiennent les contenus du transcript en clair.
`;

const usage = (command) => `Usage : asi ${command} <fichier> [--output <fichier>]`;

function readVersion() {
  const url = new URL('../package.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')).version;
}

class CliError extends Error {
  constructor(message, code) {
    super(message);
    this.exitCode = code;
  }
}

function parseArgs(command, args) {
  const USAGE = usage(command);
  let source = null;
  let output = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--output') {
      if (output !== null) throw new CliError(`Option --output répétée.\n${USAGE}`, 2);
      const value = args[++i];
      if (value === undefined || value.startsWith('--')) throw new CliError(`L'option --output attend un fichier.\n${USAGE}`, 2);
      output = value;
    } else if (a.startsWith('--')) {
      throw new CliError(`Option inconnue : ${a}\n${USAGE}`, 2);
    } else if (source === null) {
      source = a;
    } else {
      throw new CliError(`Argument en trop : ${a}\n${USAGE}`, 2);
    }
  }
  if (source === null) throw new CliError(`Fichier source manquant.\n${USAGE}`, 2);
  return { source, output };
}

function canonicalPath(p) {
  const abs = existsSync(p) ? realpathSync(p) : resolve(p);
  return process.platform === 'win32' ? abs.toLowerCase() : abs;
}

/** Valide la source et la sortie, lit et normalise ; `build` produit le texte final en mémoire. */
function runConversion(command, args, build) {
  const { source, output } = parseArgs(command, args);

  let stats;
  try {
    stats = statSync(source);
  } catch (e) {
    throw new CliError(`Source introuvable ou illisible : ${source} (${e.code ?? 'erreur'})`, 1);
  }
  if (!stats.isFile()) throw new CliError(`La source n'est pas un fichier : ${source}`, 1);

  if (output !== null && canonicalPath(output) === canonicalPath(source)) {
    throw new CliError('--output désigne la source : refusé (la source reste en lecture seule).', 2);
  }

  let text;
  try {
    text = build(normalizeTranscript(readJsonl(source), { fileAlias: basename(source) }));
  } catch (e) {
    throw new CliError(`Lecture de la source impossible : ${source} (${e.code ?? 'erreur'})`, 1);
  }

  if (output === null) {
    process.stdout.write(text);
  } else {
    try {
      writeFileSync(output, text, 'utf8');
    } catch (e) {
      throw new CliError(`Écriture impossible : ${output} (${e.code ?? 'erreur'})`, 1);
    }
  }
}

const COMMANDS = {
  normalize: serializeTrace,
  export: renderEvidencePack,
};

const args = process.argv.slice(2);

if (Object.hasOwn(COMMANDS, args[0])) {
  try {
    runConversion(args[0], args.slice(1), COMMANDS[args[0]]);
  } catch (e) {
    if (!(e instanceof CliError)) throw e;
    process.stderr.write(`${e.message}\n`);
    process.exitCode = e.exitCode;
  }
} else if (args.includes('--version')) {
  console.log(readVersion());
} else {
  // Sans argument, avec --help ou toute autre commande : aide (durcissement prévu par ASI-10).
  process.stdout.write(HELP);
}
