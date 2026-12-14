import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('package.json ne déclare aucune dépendance d\'exécution', () => {
  assert.equal('dependencies' in pkg, false);
});

test('package.json déclare la version minimale de Node.js', () => {
  assert.ok(pkg.engines && typeof pkg.engines.node === 'string');
});
