import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
  });
}

test('asi --help affiche l\'aide et indique qu\'aucune commande d\'analyse n\'existe', () => {
  const r = run('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /asi/);
  assert.match(r.stdout, /Aucune commande d'analyse n'est encore disponible/);
});

test('asi --version affiche la version de package.json', () => {
  const r = run('--version');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), pkg.version);
});
