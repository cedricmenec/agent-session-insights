import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('fixtures/session-01-r.jsonl est du JSONL valide (un objet JSON par ligne)', () => {
  const text = readFileSync(new URL('../fixtures/session-01-r.jsonl', import.meta.url), 'utf8');
  text.split(/\r?\n/).forEach((line, i) => {
    if (line.trim() === '') return;
    let value;
    try {
      value = JSON.parse(line);
    } catch (e) {
      assert.fail(`ligne ${i + 1} : JSON invalide (${e.message})`);
    }
    assert.ok(
      value !== null && typeof value === 'object' && !Array.isArray(value),
      `ligne ${i + 1} : un objet JSON est attendu`,
    );
  });
});
