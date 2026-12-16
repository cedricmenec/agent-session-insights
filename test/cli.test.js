import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
  });
}

test('asi --help affiche l\'aide et présente normalize et export', () => {
  const r = run('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /asi/);
  assert.match(r.stdout, /normalize/);
  assert.match(r.stdout, /asi export <fichier> \[--output <fichier>\]/);
  assert.doesNotMatch(r.stdout, /Aucune commande d'analyse n'est encore disponible/);
});

test('asi --version affiche la version de package.json', () => {
  const r = run('--version');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), pkg.version);
});

// --- asi normalize ---------------------------------------------------------

const FIX = fileURLToPath(new URL('../fixtures/session-01-r.jsonl', import.meta.url));
const FIX_DIR = fileURLToPath(new URL('../fixtures', import.meta.url));
const digest = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

function tmp(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'asi-cli-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('normalize : trace JSON valide de la fixture, code 0', () => {
  const r = run('normalize', FIX);
  assert.equal(r.status, 0);
  const t = JSON.parse(r.stdout);
  assert.equal(t.events.length, 19);
  assert.ok(r.stdout.endsWith('\n'));
  assert.equal(r.stderr, '');
});

test('normalize : déterministe et source inchangée', () => {
  const before = [readFileSync(FIX).length, digest(FIX)];
  const a = run('normalize', FIX);
  const b = run('normalize', FIX);
  assert.equal(a.stdout, b.stdout);
  assert.deepEqual([readFileSync(FIX).length, digest(FIX)], before);
});

test('normalize : ligne invalide déclarée, code 0', () => {
  tmp((dir) => {
    const f = join(dir, 't.jsonl');
    writeFileSync(f, '{"type":"user","message":{"content":"a"}}\n{oops\n');
    const r = run('normalize', f);
    assert.equal(r.status, 0);
    assert.equal(JSON.parse(r.stdout).coverage.lines.malformed, 1);
  });
});

test('normalize --output : écrit le fichier, stdout vide', () => {
  tmp((dir) => {
    const out = join(dir, 'trace.json');
    const r = run('normalize', FIX, '--output', out);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.equal(readFileSync(out, 'utf8'), run('normalize', FIX).stdout);
  });
});

test('normalize sans fichier : code 2, stdout vide', () => {
  const r = run('normalize');
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /Usage/);
});

test('normalize : option inconnue, argument en trop, --output sans valeur : code 2', () => {
  for (const args of [[FIX, '--bidon'], [FIX, 'autre'], [FIX, '--output']]) {
    const r = run('normalize', ...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.equal(r.stdout, '');
  }
});

test('normalize : source introuvable ou répertoire : code 1, rien écrit', () => {
  tmp((dir) => {
    const out = join(dir, 'trace.json');
    const r = run('normalize', join(dir, 'inexistant.jsonl'), '--output', out);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.notEqual(r.stderr, '');
    assert.equal(existsSync(out), false);
    const d = run('normalize', FIX_DIR);
    assert.equal(d.status, 1);
    assert.equal(d.stdout, '');
  });
});

test('normalize : --output identique à la source refusé (code 2, source intacte)', () => {
  tmp((dir) => {
    const f = join(dir, 'trace.jsonl');
    writeFileSync(f, '{"type":"user","message":{"content":"a"}}\n');
    const before = digest(f);
    const variants = [f, join(dir, '.', 'trace.jsonl')];
    if (process.platform === 'win32') variants.push(f.toUpperCase());
    for (const v of variants) {
      const r = spawnSync(process.execPath, [cli, 'normalize', 'trace.jsonl', '--output', v], { encoding: 'utf8', cwd: dir });
      assert.equal(r.status, 2, v);
      assert.equal(digest(f), before);
    }
  });
});

test('normalize : les erreurs ne reproduisent pas le contenu du transcript', () => {
  tmp((dir) => {
    const f = join(dir, 't.jsonl');
    writeFileSync(f, '{secret-contenu\n');
    const r = run('normalize', f, '--bidon');
    assert.doesNotMatch(r.stderr, /secret-contenu/);
  });
});
