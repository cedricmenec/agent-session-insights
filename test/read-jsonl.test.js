import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readJsonl, parseJsonlBuffer } from '../src/read-jsonl.js';

function withFile(bytes, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'asi-'));
  const file = join(dir, 't.jsonl');
  writeFileSync(file, bytes);
  try {
    return fn(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const states = (r) => r.lines.map((l) => l.state);

test('taille et SHA-256 décrivent les octets lus', () => {
  const bytes = Buffer.from('{"a":1}\n');
  withFile(bytes, (file) => {
    const r = readJsonl(file);
    assert.equal(r.sizeBytes, bytes.length);
    assert.equal(r.sha256, createHash('sha256').update(bytes).digest('hex'));
  });
});

test('CRLF : le \\r final est retiré', () => {
  const r = parseJsonlBuffer(Buffer.from('{"a":1}\r\n{"b":2}\r\n'));
  assert.deepEqual(states(r), ['record', 'record']);
  assert.equal(r.physicalLines, 2);
});

test('BOM retiré, taille et hash portent sur les octets bruts', () => {
  const bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('{"a":1}\n')]);
  const r = parseJsonlBuffer(bytes);
  assert.deepEqual(states(r), ['record']);
  assert.equal(r.sizeBytes, bytes.length);
});

test('lignes vides conservent la numérotation', () => {
  const r = parseJsonlBuffer(Buffer.from('{"a":1}\n\n   \n{"b":2}\n'));
  assert.deepEqual(states(r), ['record', 'empty', 'empty', 'record']);
  assert.equal(r.lines[3].line, 4);
});

test('dernière ligne valide sans saut de ligne final', () => {
  const r = parseJsonlBuffer(Buffer.from('{"a":1}\n{"b":2}'));
  assert.deepEqual(states(r), ['record', 'record']);
  assert.equal(r.incompleteLastLine, false);
});

test('dernière ligne tronquée', () => {
  const r = parseJsonlBuffer(Buffer.from('{"a":1}\n{"b":'));
  assert.equal(r.lines[1].state, 'malformed');
  assert.equal(r.lines[1].reason, 'incomplete_last_line');
  assert.equal(r.incompleteLastLine, true);
});

test('JSON invalide au milieu : invalid_json', () => {
  const r = parseJsonlBuffer(Buffer.from('{"a":1}\n{oops\n{"b":2}\n'));
  assert.equal(r.lines[1].reason, 'invalid_json');
  assert.equal(r.incompleteLastLine, false);
});

test('tableau, nombre et null JSON : not_an_object', () => {
  const r = parseJsonlBuffer(Buffer.from('[1,2]\n42\nnull\n'));
  assert.deepEqual(r.lines.map((l) => l.reason), ['not_an_object', 'not_an_object', 'not_an_object']);
});

test('fichier vide', () => {
  const r = parseJsonlBuffer(Buffer.alloc(0));
  assert.equal(r.physicalLines, 0);
  assert.deepEqual(r.lines, []);
  assert.equal(r.incompleteLastLine, false);
});
