import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const FIX = fileURLToPath(new URL('../fixtures/session-01-r.jsonl', import.meta.url));
const FIX_DIR = fileURLToPath(new URL('../fixtures', import.meta.url));
const EXAMPLE = fileURLToPath(new URL('../examples/session-evidence-01-r.md', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const digest = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

function tmp(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'asi-export-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('export : pack de la fixture, E01 à E19, code 0, stderr vide', () => {
  const r = run('export', FIX);
  assert.equal(r.status, 0);
  assert.equal(r.stderr, '');
  assert.ok(r.stdout.startsWith('# Session Evidence Pack\n'));
  assert.ok(r.stdout.endsWith('\n'));
  assert.match(r.stdout, /^### E01 · /m);
  assert.match(r.stdout, /^### E19 · /m);
  assert.doesNotMatch(r.stdout, /^### E20 · /m);
});

test('export : fichier avec ligne invalide produit le pack, signalé, code 0', () => {
  tmp((dir) => {
    const f = join(dir, 't.jsonl');
    writeFileSync(f, '{"type":"user","message":{"content":"a"}}\n{oops\n');
    const r = run('export', f);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /motif `invalid_json`/);
    assert.match(r.stdout, /Lignes malformées : 1/);
  });
});

test('export --output : fichier identique à la sortie standard, stdout vide', () => {
  tmp((dir) => {
    const out = join(dir, 'pack.md');
    const r = run('export', FIX, '--output', out);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.equal(readFileSync(out, 'utf8'), run('export', FIX).stdout);
  });
});

test('export : aucune écriture sans --output ni en cas d\'échec', () => {
  tmp((dir) => {
    const r = spawnSync(process.execPath, [cli, 'export', FIX], { encoding: 'utf8', cwd: dir });
    assert.equal(r.status, 0);
    assert.deepEqual(readdirSync(dir), []);
    const out = join(dir, 'pack.md');
    const bad = run('export', join(dir, 'inexistant.jsonl'), '--output', out);
    assert.equal(bad.status, 1);
    assert.equal(existsSync(out), false);
  });
});

test('export : source inchangée (taille et SHA-256)', () => {
  const before = [readFileSync(FIX).length, digest(FIX)];
  run('export', FIX);
  assert.deepEqual([readFileSync(FIX).length, digest(FIX)], before);
});

test('export : --output désignant la source refusé (relatif, absolu, casse Windows)', () => {
  tmp((dir) => {
    const f = join(dir, 'trace.jsonl');
    writeFileSync(f, '{"type":"user","message":{"content":"a"}}\n');
    const before = digest(f);
    const variants = ['trace.jsonl', './trace.jsonl', f];
    if (process.platform === 'win32') variants.push(f.toUpperCase());
    for (const v of variants) {
      const r = spawnSync(process.execPath, [cli, 'export', 'trace.jsonl', '--output', v], { encoding: 'utf8', cwd: dir });
      assert.equal(r.status, 2, v);
      assert.equal(r.stdout, '');
      assert.notEqual(r.stderr, '');
      assert.equal(digest(f), before);
    }
  });
});

test('export : erreurs d\'usage (code 2) avec usage de export, stdout vide', () => {
  const cases = [[], [FIX, '--bidon'], [FIX, 'autre'], [FIX, '--output'], [FIX, '--output', 'a.md', '--output', 'b.md']];
  for (const args of cases) {
    const r = run('export', ...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /Usage : asi export <fichier> \[--output <fichier>\]/);
  }
});

test('export : source introuvable ou répertoire : code 1, stdout vide', () => {
  for (const src of [join(FIX_DIR, 'inexistant.jsonl'), FIX_DIR]) {
    const r = run('export', src);
    assert.equal(r.status, 1, src);
    assert.equal(r.stdout, '');
    assert.notEqual(r.stderr, '');
  }
});

test('export : les erreurs ne reproduisent pas le contenu du transcript', () => {
  tmp((dir) => {
    const f = join(dir, 't.jsonl');
    writeFileSync(f, '{secret-contenu\n');
    const r = run('export', f, '--bidon');
    assert.doesNotMatch(r.stderr, /secret-contenu/);
  });
});

test('export : déterministe octet pour octet', () => {
  assert.equal(run('export', FIX).stdout, run('export', FIX).stdout);
});

test('l\'exemple cible est exactement la sortie de la CLI (pas de dérive)', () => {
  assert.equal(readFileSync(EXAMPLE, 'utf8'), run('export', FIX).stdout);
});

test('package.json sans dependencies', () => {
  assert.equal(pkg.dependencies, undefined);
});
