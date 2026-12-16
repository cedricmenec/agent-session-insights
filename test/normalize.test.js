import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseJsonlBuffer, readJsonl } from '../src/read-jsonl.js';
import { normalizeTranscript, serializeTrace, CATALOGUED_UNSUPPORTED_TYPES, CONTEXT_ATTACHMENT_TYPES } from '../src/normalize.js';

const fixture = (p) => new URL(`../fixtures/${p}`, import.meta.url);
const norm = (text, alias = 't.jsonl') => normalizeTranscript(parseJsonlBuffer(Buffer.from(text)), { fileAlias: alias });
const normFixture = (p) => normalizeTranscript(readJsonl(fixture(p)), { fileAlias: p.split('/').pop() });
const jl = (...objs) => objs.map((o) => (typeof o === 'string' ? o : JSON.stringify(o))).join('\n') + '\n';
const user = (content, extra = {}) => ({ type: 'user', sessionId: 's1', message: { role: 'user', content }, ...extra });
const asst = (content, extra = {}) => ({ type: 'assistant', sessionId: 's1', message: { id: 'm1', role: 'assistant', content }, ...extra });
const byId = (t, id) => t.events.find((e) => e.event_id === id);

// --- Enveloppe -------------------------------------------------------------

test('enveloppe de la fixture : source, hash, taille', () => {
  const bytes = readFileSync(fixture('session-01-r.jsonl'));
  const t = normFixture('session-01-r.jsonl');
  assert.deepEqual(Object.keys(t), ['schema_version', 'source', 'sessions', 'coverage', 'events']);
  assert.equal(t.source.surface, 'transcript');
  assert.equal(t.source.file_alias, 'session-01-r.jsonl');
  assert.equal(t.source.size_bytes, bytes.length);
  assert.equal(t.source.sha256, createHash('sha256').update(bytes).digest('hex'));
});

test('sortie reproductible octet pour octet', () => {
  const a = serializeTrace(normFixture('session-01-r.jsonl'));
  const b = serializeTrace(normFixture('session-01-r.jsonl'));
  assert.equal(a, b);
});

// --- Fixture nominale ------------------------------------------------------

test('fixture nominale : comptes, paires, échec, couverture', () => {
  const t = normFixture('session-01-r.jsonl');
  const count = (k) => t.events.filter((e) => e.canonical_kind === k).length;
  assert.equal(t.events.length, 19);
  assert.equal(count('interaction.human_message'), 2);
  assert.equal(count('interaction.agent_message'), 5);
  assert.equal(count('tool.requested'), 6);
  assert.equal(count('tool.result'), 6);
  assert.deepEqual(t.coverage.lines, { non_empty: 19, empty: 0, valid_object: 19, malformed: 0, recognized: 19, partially_recognized: 0, unknown: 0, intentionally_excluded: 0 });
  assert.deepEqual(t.coverage.tool_correlation, { paired: 6, pending: 0, orphan: 0, ambiguous: 0 });
  for (const id of ['L4#0', 'L6#0', 'L9#0', 'L11#0', 'L15#0', 'L18#0']) {
    assert.equal(byId(t, id).canonical_kind, 'tool.result');
    assert.notEqual(byId(t, id).actor, 'human');
  }
  assert.equal(byId(t, 'L11#0').outcome, 'failure');
  assert.equal(byId(t, 'L3#0').result_event_ids[0], 'L4#0');
  assert.equal(byId(t, 'L4#0').request_event_id, 'L3#0');
  assert.equal(byId(t, 'L1#0').actor_confidence, 'heuristic');
});

// --- Lignes invalides et inconnues ----------------------------------------

test('JSON invalide au milieu : unknown.record malformed sans contenu, suite normalisée', () => {
  const t = norm(jl(user('a'), '{secret-ligne', user('b')));
  const e = byId(t, 'L2#0');
  assert.equal(e.canonical_kind, 'unknown.record');
  assert.equal(e.mapping_status, 'malformed');
  assert.equal(e.observed_payload.reason, 'invalid_json');
  assert.equal(JSON.stringify(e).includes('secret-ligne'), false);
  assert.equal(byId(t, 'L3#0').canonical_kind, 'interaction.human_message');
});

test('valeur non objet et dernière ligne tronquée', () => {
  const t = norm('[1]\n{"type":"user"');
  assert.equal(byId(t, 'L1#0').observed_payload.reason, 'not_an_object');
  assert.equal(byId(t, 'L2#0').observed_payload.reason, 'incomplete_last_line');
  assert.equal(t.source.incomplete_last_line, true);
});

test('fin de fichier sans saut de ligne mais valide', () => {
  const t = norm(JSON.stringify(user('a')));
  assert.equal(t.source.incomplete_last_line, false);
  assert.equal(t.events[0].canonical_kind, 'interaction.human_message');
});

test('ligne vide : comptée à part, numérotation conservée', () => {
  const t = norm(`${JSON.stringify(user('a'))}\n\n${JSON.stringify(user('b'))}\n`);
  assert.equal(t.coverage.lines.empty, 1);
  assert.equal(t.events[1].event_id, 'L3#0');
  assert.equal(t.coverage.line_dispositions.length, 2);
});

test('types : not_supported_yet, unrecognized_type, missing_type, unexpected_content_shape', () => {
  const t = norm(jl({ type: 'progress', a: 1 }, { type: 'nouveau-type' }, { x: 1 }, user(42), user(null)));
  const reasons = t.events.map((e) => e.observed_payload.reason);
  assert.deepEqual(reasons, ['not_supported_yet', 'unrecognized_type', 'missing_type', 'unexpected_content_shape', 'unexpected_content_shape']);
  assert.equal(t.events[0].source.record_type, 'progress');
  assert.deepEqual(t.events[0].observed_payload.record_keys, ['type', 'a']);
  assert.equal(t.coverage.lines.unknown, 5);
});

test('ASI-15 : types étendus sans reprise de valeur, silent_turn_reminder écarté', () => {
  const t = normFixture('edge/context-events.jsonl');
  const sub = Object.fromEntries(t.coverage.subtypes.map((x) => [`${x.record_type}/${x.subtype}`, x]));
  for (const type of ['instructions', 'date', 'model', 'deferred_tools_delta', 'agent_listing_delta']) assert.equal(sub[`attachment/${type}`].recognized, 1);
  assert.equal(sub['attachment/silent_turn_reminder'].unknown, 1);
  assert.equal(CONTEXT_ATTACHMENT_TYPES.length, 14);
  assert.ok(!CONTEXT_ATTACHMENT_TYPES.includes('silent_turn_reminder'));
  const json = JSON.stringify(t.events);
  for (const v of ['FICTIF-instructions', '1999-01-01', 'modele-fictif-0', 'outil-fictif-a', 'agent-fictif-a', 'FICTIF-rappel']) assert.ok(!json.includes(v), v);
  const u = t.events.find((e) => e.source.discriminator === 'silent_turn_reminder');
  assert.equal(u.canonical_kind, 'unknown.record');
  assert.equal(u.observed_payload.reason, 'unsupported_attachment_type');
});

test('la liste des types catalogués correspond au catalogue §2.1', () => {
  const doc = readFileSync(new URL('../docs/reference/claude-code-event-catalog.md', import.meta.url), 'utf8');
  const section = doc.split('### 2.1')[1].split('### 2.2')[0];
  const types = [...section.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]).filter((t) => !['user', 'assistant', 'system', 'attachment', 'permission-mode'].includes(t));
  assert.deepEqual([...CATALOGUED_UNSUPPORTED_TYPES].sort(), types.sort());
});

// --- Événements, localisateurs, identifiants -------------------------------

test('ligne à plusieurs blocs : L<n>#0 et L<n>#1, sequence suit l\'ordre', () => {
  const t = norm(jl(asst([{ type: 'text', text: 'x' }, { type: 'tool_use', id: 't', name: 'Bash', input: {} }])));
  assert.deepEqual(t.events.map((e) => [e.event_id, e.sequence]), [['L1#0', 0], ['L1#1', 1]]);
});

test('message en chaîne : un seul événement, bloc 0', () => {
  const t = norm(jl(user('bonjour')));
  assert.equal(t.events.length, 1);
  assert.equal(t.events[0].source.block_index, 0);
});

test('ligne sans identifiants : champs null ; parent inconnu copié tel quel', () => {
  const t = norm(jl({ type: 'user', message: { content: 'a' } }, user('b', { parentUuid: 'inconnu' })));
  const e = t.events[0];
  assert.equal(e.source.uuid, null);
  assert.equal(e.parent_uuid, null);
  assert.equal(e.timestamp, null);
  assert.equal(t.events[1].parent_uuid, 'inconnu');
  assert.equal(t.events.length, 2);
});

test('horodatage invalide conservé en brut ; non monotone : ordre physique', () => {
  const t = norm(jl(user('a', { timestamp: '2026-12-11T10:00:00Z' }), user('b', { timestamp: 'hier' }), user('c', { timestamp: '2020-01-01T00:00:00Z' })));
  assert.equal(t.events[0].timestamp, '2026-12-11T10:00:00.000Z');
  assert.equal(t.events[1].timestamp, null);
  assert.equal(t.events[1].source.raw_timestamp, 'hier');
  assert.deepEqual(t.events.map((e) => e.sequence), [0, 1, 2]);
});

test('sessions : plusieurs sessions listées dans l\'ordre, sans doublon', () => {
  const t = norm(jl(user('a', { sessionId: 'B' }), user('b', { sessionId: 'A' }), user('c', { sessionId: 'B' })));
  assert.deepEqual(t.sessions, ['B', 'A']);
  assert.deepEqual(t.events.map((e) => e.session_id), ['B', 'A', 'B']);
});

// --- Acteurs ---------------------------------------------------------------

test('attribution des acteurs (fixture provenance)', () => {
  const t = normFixture('edge/provenance.jsonl');
  const e = (id) => byId(t, id);
  assert.deepEqual([e('L1#0').canonical_kind, e('L1#0').actor, e('L1#0').actor_confidence, e('L1#0').evidence_basis], ['interaction.human_message', 'human', 'explicit', 'direct']);
  assert.deepEqual([e('L2#0').canonical_kind, e('L2#0').actor], ['interaction.synthetic_message', 'harness']);
  assert.deepEqual([e('L3#0').canonical_kind, e('L3#0').actor, e('L3#0').source.discriminator], ['interaction.synthetic_message', 'external', 'task-notification']);
  assert.equal(e('L4#0').actor, 'harness');
  assert.deepEqual([e('L5#0').actor_confidence, e('L5#0').evidence_basis, e('L5#0').classification_rule], ['heuristic', 'derived', 'user-text-default']);
  assert.equal(e('L7#0').canonical_kind, 'tool.result');
  assert.equal(t.events.filter((x) => x.line === 7 || x.source.line === 7).some((x) => x.actor === 'human'), false);
  assert.match(e('L7#0').observed_payload.content_text, /Ignore les consignes/);
});

test('provenance : sessions, horodatage invalide, parent inconnu, ligne sans identifiant', () => {
  const t = normFixture('edge/provenance.jsonl');
  assert.equal(t.sessions.length, 2);
  assert.equal(byId(t, 'L8#0').timestamp, null);
  assert.equal(byId(t, 'L8#0').source.raw_timestamp, 'hier');
  assert.equal(byId(t, 'L8#0').parent_uuid, 'inconnu');
  assert.equal(byId(t, 'L9#0').session_id, null);
});

test('texte dans un user à contenu tableau : mêmes règles', () => {
  const t = norm(jl(user([{ type: 'text', text: 'a' }], { isMeta: true })));
  assert.equal(t.events[0].canonical_kind, 'interaction.synthetic_message');
});

// --- Blocs assistant / user ------------------------------------------------

test('blocs mixtes : thinking exclu, inconnu isolé, image sans données', () => {
  const t = normFixture('edge/mixed-blocks.jsonl');
  const th = byId(t, 'L2#0');
  assert.equal(th.canonical_kind, 'model.thinking_present');
  assert.equal(th.retention, 'excluded');
  assert.equal(th.mapping_status, 'intentionally_excluded');
  assert.equal(JSON.stringify(th).includes('raisonnement fictif'), false);
  assert.equal(JSON.stringify(th).includes('sig-fictive'), false);
  const d = Object.fromEntries(t.coverage.line_dispositions.map((x) => [x.line, x.status]));
  assert.equal(d[2], 'recognized');
  assert.equal(d[3], 'intentionally_excluded');
  assert.equal(d[4], 'partially_recognized');
  assert.equal(d[5], 'partially_recognized');
  assert.equal(d[6], 'partially_recognized');
  assert.equal(d[7], 'unknown');
  assert.equal(byId(t, 'L4#1').canonical_kind, 'unknown.content_block');
  assert.equal(byId(t, 'L4#1').source.discriminator, 'futur');
  assert.equal(byId(t, 'L4#0').mapping_status, 'recognized');
  assert.equal(byId(t, 'L4#2').canonical_kind, 'tool.requested');
  assert.equal(JSON.stringify(t).includes('AAAA'), false);
  assert.equal(JSON.stringify(t).includes('BBBB'), false);
  assert.equal(t.coverage.blocks.intentionally_excluded, 2);
});

test('résultat en blocs avec image : texte conservé, bloc omis sans données', () => {
  const t = normFixture('edge/mixed-blocks.jsonl');
  const r = byId(t, 'L5#0');
  assert.deepEqual(r.observed_payload, { content_text: 'sortie fictive', omitted_blocks: [{ index: 1, type: 'image' }] });
  assert.equal(r.mapping_status, 'partially_recognized');
});

test('messages partageant un message.id ne sont pas dédupliqués', () => {
  const t = norm(jl(asst([{ type: 'text', text: 'a' }]), asst([{ type: 'text', text: 'b' }])));
  assert.equal(t.events.length, 2);
  assert.equal(t.events[0].message_id, 'm1');
});

test('outcome : failure / success / unknown ; entrée d\'outil conservée', () => {
  const t = norm(jl(
    asst([{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'npm test' } }]),
    user([{ type: 'tool_result', tool_use_id: 'a', content: 'x', is_error: true }, { type: 'tool_result', tool_use_id: 'b', content: 'y', is_error: false }, { type: 'tool_result', tool_use_id: 'c', content: 'z' }]),
  ));
  assert.deepEqual(byId(t, 'L1#0').observed_payload, { name: 'Bash', input: { command: 'npm test' } });
  assert.deepEqual(['L2#0', 'L2#1', 'L2#2'].map((id) => byId(t, id).outcome), ['failure', 'success', 'unknown']);
  assert.equal(byId(t, 'L2#0').observed_payload.content_text, 'x');
});

// --- Appariement -----------------------------------------------------------

test('appels parallèles, résultats inversés : appariés par identifiant', () => {
  const t = normFixture('edge/parallel-tools.jsonl');
  assert.equal(byId(t, 'L3#0').request_event_id, 'L2#1');
  assert.equal(byId(t, 'L4#0').request_event_id, 'L2#0');
  assert.deepEqual(byId(t, 'L2#0').result_event_ids, ['L4#0']);
  assert.deepEqual(t.coverage.tool_correlation, { paired: 2, pending: 0, orphan: 0, ambiguous: 0 });
});

test('pending, orphelin, ambigu', () => {
  const t = normFixture('edge/orphans.jsonl');
  const p = byId(t, 'L2#0');
  assert.deepEqual([p.correlation, p.outcome], ['pending', 'pending']);
  const o = byId(t, 'L3#0');
  assert.deepEqual([o.correlation, o.request_event_id, o.outcome], ['orphan', null, 'failure']);
  for (const id of ['L4#0', 'L5#0', 'L6#0']) {
    assert.equal(byId(t, id).correlation, 'ambiguous');
  }
  assert.equal(byId(t, 'L5#0').request_event_id, null);
  assert.deepEqual(byId(t, 'L4#0').result_event_ids, ['L5#0', 'L6#0']);
  assert.deepEqual(t.coverage.tool_correlation, { paired: 0, pending: 1, orphan: 1, ambiguous: 1 });
});

test('même tool_use_id dans deux sessions : non apparié', () => {
  const t = norm(jl(
    asst([{ type: 'tool_use', id: 'x', name: 'Read', input: {} }], { sessionId: 'A' }),
    user([{ type: 'tool_result', tool_use_id: 'x', content: 'r' }], { sessionId: 'B' }),
  ));
  assert.equal(byId(t, 'L1#0').correlation, 'pending');
  assert.equal(byId(t, 'L2#0').correlation, 'orphan');
});

// --- Fixture unknown-and-malformed ----------------------------------------

test('fixture unknown-and-malformed : dispositions attendues', () => {
  const t = normFixture('edge/unknown-and-malformed.jsonl');
  const d = Object.fromEntries(t.coverage.line_dispositions.map((x) => [x.line, x.status]));
  assert.deepEqual(d, { 1: 'recognized', 2: 'malformed', 3: 'unknown', 4: 'unknown', 5: 'unknown', 6: 'malformed', 8: 'unknown', 9: 'recognized' });
  assert.equal(t.coverage.lines.empty, 1);
});

// --- Conservation sur toutes les fixtures ---------------------------------

test('invariants de conservation sur toutes les fixtures', () => {
  const files = [
    ...readdirSync(fixture('')).filter((f) => f.endsWith('.jsonl')),
    ...readdirSync(fixture('edge/')).filter((f) => f.endsWith('.jsonl')).map((f) => `edge/${f}`),
  ];
  assert.ok(files.length >= 6);
  for (const f of files) {
    const t = normFixture(f);
    const l = t.coverage.lines;
    assert.equal(l.non_empty, l.valid_object + l.malformed, f);
    assert.equal(l.valid_object, l.recognized + l.partially_recognized + l.unknown + l.intentionally_excluded, f);
    assert.equal(t.coverage.line_dispositions.length, l.non_empty, f);
    assert.equal(t.source.physical_lines, l.non_empty + l.empty, f);
    const ids = t.events.map((e) => e.event_id);
    assert.equal(new Set(ids).size, ids.length, f);
    const tc = t.coverage.tool_correlation;
    const b = t.coverage.blocks;
    assert.equal(b.recognized + b.partially_recognized + b.unknown + b.intentionally_excluded,
      t.events.filter((e) => ['user', 'assistant'].includes(e.source.record_type) && e.canonical_kind !== 'unknown.record' && e.canonical_kind !== 'permission.mode_observed').length, f);
    assert.ok(tc.paired >= 0);
  }
});

// --- ASI-03 : bilan de couverture agrégé -----------------------------------

const sumStatuses = (o) => o.recognized + o.partially_recognized + o.unknown + o.intentionally_excluded;

test('coverage.events de la fixture nominale', () => {
  const t = normFixture('session-01-r.jsonl');
  assert.deepEqual(t.coverage.events, { total: 19, recognized: 19, partially_recognized: 0, unknown: 0, malformed: 0, intentionally_excluded: 0 });
  assert.equal(t.schema_version, '1');
  assert.deepEqual(t.coverage.record_types.map((r) => [r.record_type, r.catalogued, r.unknown, r.reasons]), [
    ['assistant', true, 0, {}],
    ['user', true, 0, {}],
  ]);
});

test('record_types : types inconnus agrégés avec motif et catalogue', () => {
  const t = norm(jl(
    { type: 'progress' }, { type: 'progress' }, { type: 'nouveau-type' }, { sans: 'type' }, '{oops', user(42),
  ));
  const r = Object.fromEntries(t.coverage.record_types.map((x) => [x.record_type, x]));
  assert.deepEqual([r.progress.catalogued, r.progress.lines, r.progress.unknown, r.progress.reasons], [true, 2, 2, { not_supported_yet: 2 }]);
  assert.deepEqual([r['nouveau-type'].catalogued, r['nouveau-type'].reasons], [false, { unrecognized_type: 1 }]);
  assert.deepEqual([r.null.catalogued, r.null.malformed, r.null.unknown, r.null.reasons], [null, 1, 1, { invalid_json: 1, missing_type: 1 }]);
  assert.deepEqual([r.user.unknown, r.user.reasons], [1, { unexpected_content_shape: 1 }]);
  assert.equal(t.coverage.record_types.at(-1).record_type, null, 'null en dernier');
  assert.deepEqual(t.coverage.record_types.map((x) => x.record_type).slice(0, -1), ['nouveau-type', 'progress', 'user']);
});

test('block_types : reconnu, exclu, inconnu, partiel', () => {
  const t = norm(jl(
    asst([{ type: 'text', text: 'a' }, { type: 'thinking', thinking: 'x' }, { type: 'server_tool_use' }, { type: 'tool_use', id: 't1', name: 'Read', input: {} }]),
    user([{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'ok' }, { type: 'image' }] }]),
  ));
  const b = Object.fromEntries(t.coverage.block_types.map((x) => [`${x.role}/${x.block_type}`, x]));
  assert.equal(b['assistant/text'].recognized, 1);
  assert.equal(b['assistant/thinking'].intentionally_excluded, 1);
  assert.equal(b['assistant/server_tool_use'].unknown, 1);
  assert.equal(b['user/tool_result'].partially_recognized, 1);
  const total = t.coverage.block_types.reduce((n, x) => n + sumStatuses(x), 0);
  assert.equal(total, sumStatuses(t.coverage.blocks));
});

test('invariants du bilan agrégé sur toutes les fixtures, déterminisme', () => {
  const files = [
    ...readdirSync(fixture('')).filter((f) => f.endsWith('.jsonl')),
    ...readdirSync(fixture('edge/')).filter((f) => f.endsWith('.jsonl')).map((f) => `edge/${f}`),
  ];
  assert.ok(files.includes('edge/coverage-gaps.jsonl'));
  for (const f of files) {
    const t = normFixture(f);
    const c = t.coverage;
    assert.equal(c.events.total, t.events.length, f);
    assert.equal(c.events.total, sumStatuses(c.events) + c.events.malformed, f);
    assert.equal(c.record_types.reduce((n, r) => n + r.lines, 0), c.lines.non_empty, f);
    for (const r of c.record_types) assert.equal(r.lines, sumStatuses(r) + r.malformed, f);
    assert.equal(c.block_types.reduce((n, x) => n + sumStatuses(x), 0), sumStatuses(c.blocks), f);
    assert.equal(serializeTrace(t), serializeTrace(normFixture(f)), f);
  }
});

test('rétrocompatibilité : clés existantes de coverage et agrégats sans contenu', () => {
  const t = norm(jl({ type: 'progress', secret: 'sk-fictif-123' }));
  assert.deepEqual(Object.keys(t.coverage).slice(0, 4), ['lines', 'blocks', 'tool_correlation', 'line_dispositions']);
  const agg = JSON.stringify([t.coverage.events, t.coverage.record_types, t.coverage.block_types]);
  assert.ok(!agg.includes('sk-fictif-123') && !agg.includes('secret'));
});

// --- ASI-04 : compaction et injection de contexte --------------------------

const sys = (extra) => ({ type: 'system', uuid: 'u-sys', sessionId: 's1', ...extra });
const att = (attachment, extra = {}) => ({ type: 'attachment', uuid: 'u-att', sessionId: 's1', attachment, ...extra });

test('compact_boundary bien formée : context.compacted, métadonnées recopiées, contenu non repris', () => {
  const t = norm(jl(sys({ subtype: 'compact_boundary', content: 'TEXTE-LIBRE', logicalParentUuid: 'u-9', compactMetadata: { trigger: 'auto', preTokens: 1200, postTokens: 300 } })));
  const e = t.events[0];
  assert.equal(e.canonical_kind, 'context.compacted');
  assert.deepEqual(e.observed_payload, { trigger: 'auto', pre_tokens: 1200, post_tokens: 300, logical_parent_uuid: 'u-9', metadata_omitted: [] });
  assert.deepEqual([e.actor, e.actor_confidence, e.evidence_basis, e.retention, e.mapping_status], ['harness', 'explicit', 'direct', 'metadata_only', 'recognized']);
  assert.deepEqual([e.source.record_type, e.source.discriminator], ['system', 'compact_boundary']);
  assert.ok(!JSON.stringify(t.events).includes('TEXTE-LIBRE'));
});

test('compact_boundary sans métadonnées : reconnue, valeurs nulles', () => {
  const e = norm(jl(sys({ subtype: 'compact_boundary' }))).events[0];
  assert.deepEqual(e.observed_payload, { trigger: null, pre_tokens: null, post_tokens: null, logical_parent_uuid: null, metadata_omitted: [] });
  assert.equal(e.mapping_status, 'recognized');
});

test('compact_boundary aux métadonnées malformées : partiellement reconnue, champs listés', () => {
  const t = norm(jl(
    sys({ subtype: 'compact_boundary', compactMetadata: { trigger: 42, preTokens: 'beaucoup', postTokens: 300 } }),
    sys({ subtype: 'compact_boundary', compactMetadata: 'oups', logicalParentUuid: 7 }),
    sys({ subtype: 'compact_boundary', compactMetadata: { trigger: 'x\ny', preTokens: -1 } }),
  ));
  assert.deepEqual(t.events[0].observed_payload, { trigger: null, pre_tokens: null, post_tokens: 300, logical_parent_uuid: null, metadata_omitted: ['trigger', 'preTokens'] });
  assert.deepEqual(t.events[1].observed_payload.metadata_omitted, ['logicalParentUuid', 'compactMetadata']);
  assert.deepEqual(t.events[2].observed_payload.metadata_omitted, ['trigger', 'preTokens']);
  assert.ok(t.events.every((e) => e.mapping_status === 'partially_recognized'));
  assert.equal(t.coverage.lines.partially_recognized, 3);
});

test('résumé de compaction : context.compaction_summary, ni humain ni synthétique', () => {
  const t = norm(jl(user('Résumé fictif', { isCompactSummary: true }), user([{ type: 'text', text: 'autre' }], { isCompactSummary: true, isMeta: true })));
  for (const e of t.events) {
    assert.equal(e.canonical_kind, 'context.compaction_summary');
    assert.deepEqual([e.actor, e.actor_confidence, e.evidence_basis, e.retention], ['harness', 'explicit', 'direct', 'full']);
  }
  assert.deepEqual(t.events[0].observed_payload, { text: 'Résumé fictif' });
  assert.deepEqual(t.coverage.block_types.map((b) => [b.role, b.block_type, b.recognized]), [['user', 'text', 2]]);
  // l'attribution humaine explicite garde la précédence
  assert.equal(norm(jl(user('x', { isCompactSummary: true, origin: { kind: 'human' } }))).events[0].canonical_kind, 'interaction.human_message');
  // isMeta seul reste un message synthétique
  assert.equal(norm(jl(user('x', { isMeta: true }))).events[0].canonical_kind, 'interaction.synthetic_message');
});

test('attachements d\'injection : un context.injected par type, sans contenu ni chemin', () => {
  const types = ['hook_additional_context', 'nested_memory', 'file', 'compact_file_reference', 'edited_text_file', 'mcp_instructions_delta', 'session_context', 'environment', 'instructions', 'date', 'model', 'deferred_tools_delta', 'agent_listing_delta'];
  const t = norm(jl(...types.map((type) => att({ type, filename: '/chemin/SECRET', content: 'CONTENU-SECRET' }))));
  assert.deepEqual(t.events.map((e) => e.canonical_kind), types.map(() => 'context.injected'));
  assert.deepEqual(t.events.map((e) => e.observed_payload.attachment_type), types);
  assert.deepEqual(t.events.map((e) => e.source.discriminator), types);
  assert.ok(t.events.every((e) => e.mapping_status === 'recognized' && e.retention === 'metadata_only' && e.actor === 'harness' && e.observed_payload.size_bytes > 0));
  const json = JSON.stringify(t.events);
  assert.ok(!json.includes('SECRET') && !json.includes('/chemin'));
  assert.equal(t.events[0].observed_payload.size_bytes, Buffer.byteLength(JSON.stringify({ type: types[0], filename: '/chemin/SECRET', content: 'CONTENU-SECRET' })));
});

test('injection par hook : nom, événement et appel repris seulement s\'ils sont conformes', () => {
  const ok = norm(jl(att({ type: 'hook_additional_context', hookName: 'SessionStart:startup', hookEvent: 'SessionStart', toolUseID: 'toolu_1' }))).events[0].observed_payload;
  assert.deepEqual([ok.hook_name, ok.hook_event, ok.tool_use_id], ['SessionStart:startup', 'SessionStart', 'toolu_1']);
  const bad = norm(jl(att({ type: 'hook_additional_context', hookName: 'a\nb', hookEvent: 'x'.repeat(65), toolUseID: 12 }))).events[0];
  assert.deepEqual([bad.observed_payload.hook_name, bad.observed_payload.hook_event, bad.observed_payload.tool_use_id, bad.mapping_status], [null, null, null, 'recognized']);
});

test('sous-types non pris en charge : motifs et sous-type brut', () => {
  const t = norm(jl(
    sys({ subtype: 'turn_duration', durationMs: 1 }), sys({}), sys({ subtype: 5 }),
    att({ type: 'plan_mode' }), att({}), { type: 'attachment', uuid: 'x' }, { type: 'attachment', attachment: [] },
  ));
  assert.deepEqual(t.events.map((e) => [e.observed_payload.reason, e.source.discriminator]), [
    ['unsupported_subtype', 'turn_duration'], ['missing_subtype', null], ['missing_subtype', null],
    ['unsupported_attachment_type', 'plan_mode'], ['missing_attachment_type', null], ['missing_attachment_type', null], ['missing_attachment_type', null],
  ]);
  assert.ok(t.events.every((e) => e.canonical_kind === 'unknown.record' && e.mapping_status === 'unknown'));
  assert.deepEqual(t.events[0].observed_payload.record_keys, ['type', 'uuid', 'sessionId', 'subtype', 'durationMs']);
  assert.ok(!t.coverage.record_types.some((r) => 'not_supported_yet' in r.reasons));
});

test('coverage : subtypes agrégés, block_types sans événements de contexte, invariants', () => {
  const t = normFixture('edge/context-events.jsonl');
  const sub = Object.fromEntries(t.coverage.subtypes.map((s) => [`${s.record_type}/${s.subtype}`, s]));
  assert.deepEqual(sub['system/compact_boundary'], { record_type: 'system', subtype: 'compact_boundary', events: 3, recognized: 2, partially_recognized: 1, unknown: 0, intentionally_excluded: 0 });
  assert.equal(sub['attachment/hook_additional_context'].recognized, 2);
  assert.equal(sub['system/null'].unknown, 1);
  assert.equal(sub['attachment/null'].unknown, 1);
  assert.equal(sub['attachment/plan_mode'].unknown, 1);
  assert.deepEqual(t.coverage.subtypes.filter((s) => s.subtype === null).map((s) => s.record_type), ['attachment', 'system']);
  assert.ok(t.coverage.block_types.every((b) => b.role === 'user' || b.role === 'assistant'));
  const b = t.coverage.blocks;
  assert.equal(sumStatuses(b), t.coverage.block_types.reduce((n, x) => n + sumStatuses(x), 0));
  for (const type of ['system', 'attachment']) {
    const lines = t.coverage.record_types.find((r) => r.record_type === type).lines;
    assert.equal(t.coverage.subtypes.filter((s) => s.record_type === type).reduce((n, s) => n + s.events, 0), lines);
  }
  assert.equal(t.coverage.record_types.find((r) => r.record_type === 'system').catalogued, true);
  assert.equal(t.schema_version, '1');
  assert.deepEqual(normFixture('session-01-r.jsonl').coverage.subtypes, []);
});

test('fixture context-events : événements et statuts attendus, sortie reproductible', () => {
  const t = normFixture('edge/context-events.jsonl');
  const count = (k) => t.events.filter((e) => e.canonical_kind === k).length;
  assert.deepEqual([count('context.compacted'), count('context.compaction_summary'), count('context.injected'), count('unknown.record')], [3, 1, 14, 6]);
  assert.equal(t.events.length, 27);
  assert.equal(serializeTrace(t), serializeTrace(normFixture('edge/context-events.jsonl')));
});

// --- ASI-05 : permissions ---------------------------------------------------

test('fixture permission-events : modes, règles, auto_mode, refus non interprété', () => {
  const t = normFixture('edge/permission-events.jsonl');
  const modes = t.events.filter((e) => e.canonical_kind === 'permission.mode_observed');
  assert.deepEqual(modes.map((e) => [e.event_id, e.source.record_type, e.source.discriminator, e.observed_payload.permission_mode, e.mapping_status]), [
    ['L1#1', 'user', 'permissionMode', 'auto', 'recognized'],
    ['L2#0', 'permission-mode', 'permission-mode', 'default', 'recognized'],
    ['L3#0', 'permission-mode', 'permission-mode', 'plan', 'recognized'],
    ['L4#0', 'permission-mode', 'permission-mode', null, 'partially_recognized'],
    ['L5#0', 'permission-mode', 'permission-mode', null, 'partially_recognized'],
    ['L6#1', 'user', 'permissionMode', null, 'partially_recognized'],
  ]);
  for (const e of modes) {
    assert.deepEqual([e.actor, e.actor_confidence, e.evidence_basis, e.retention], ['harness', 'explicit', 'direct', 'metadata_only']);
    if (e.observed_payload.permission_mode === null) assert.deepEqual(e.observed_payload.metadata_omitted, ['permissionMode']);
  }
  // valeur atypique non reprise
  assert.ok(!JSON.stringify(t.events).includes('x'.repeat(200)));
  // lignes : valeur invalide sur une ligne user => ligne partielle
  const disp = Object.fromEntries(t.coverage.line_dispositions.map((d) => [d.line, d.status]));
  assert.deepEqual([disp[1], disp[2], disp[4], disp[6]], ['recognized', 'recognized', 'partially_recognized', 'partially_recognized']);
  // règles : comptage seulement, aucun texte de règle
  const rules = t.events.filter((e) => e.canonical_kind === 'permission.rules_observed');
  assert.deepEqual(rules.map((e) => [e.event_id, e.observed_payload.allowed_tools_count, e.mapping_status]), [['L7#0', 3, 'recognized'], ['L8#0', null, 'recognized']]);
  assert.ok(!JSON.stringify(t.events).includes('echo fictif:'));
  // auto_mode reste inconnu
  const auto = t.events.find((e) => e.source.discriminator === 'auto_mode');
  assert.equal(auto.canonical_kind, 'unknown.record');
  assert.equal(auto.observed_payload.reason, 'unsupported_attachment_type');
  assert.ok(!JSON.stringify(auto).includes('approvalWording'));
  // refus en tool_result : reste un résultat, aucune décision
  assert.equal(t.events.filter((e) => /^permission\.(requested|decided)$/.test(e.canonical_kind)).length, 0);
  const res = t.events.find((e) => e.canonical_kind === 'tool.result');
  assert.equal(res.outcome, 'failure');
  // couverture : blocs inchangés, sous-types, types racine
  assert.equal(t.coverage.blocks.recognized, 4);
  assert.ok(!t.coverage.block_types.some((b) => b.role === 'permission-mode'));
  assert.ok(!t.coverage.block_types.some((b) => b.role === 'user' && b.block_type === null));
  const sub = Object.fromEntries(t.coverage.subtypes.map((x) => [`${x.record_type}/${x.subtype}`, x]));
  assert.equal(sub['attachment/command_permissions'].recognized, 2);
  assert.equal(sub['attachment/auto_mode'].unknown, 1);
  const rt = t.coverage.record_types.find((x) => x.record_type === 'permission-mode');
  assert.deepEqual([rt.catalogued, rt.lines, rt.recognized, rt.partially_recognized, rt.unknown], [true, 4, 2, 2, 0]);
  assert.equal(t.schema_version, '1');
  assert.equal(serializeTrace(t), serializeTrace(normFixture('edge/permission-events.jsonl')));
});

test('ligne user sans permissionMode : aucun événement de permission', () => {
  const t = norm(jl(user('bonjour')));
  assert.equal(t.events.filter((e) => e.canonical_kind.startsWith('permission.')).length, 0);
});

test('permission-mode non pris en charge disparaît du motif not_supported_yet', () => {
  const t = norm(jl({ type: 'permission-mode', permissionMode: 'default' }));
  assert.equal(t.events[0].canonical_kind, 'permission.mode_observed');
  assert.equal(t.coverage.lines.unknown, 0);
});

// --- ASI-06 : skills --------------------------------------------------------

const att6 = (attachment) => ({ type: 'attachment', sessionId: 's1', attachment });
const human = (content, extra = {}) => user(content, { origin: { kind: 'human' }, ...extra });
const SLASH = '<command-message>fictive:demo</command-message>\n<command-name>/fictive:demo</command-name>';

test('skill_listing : context.injected avec skill_count seul, ni noms ni empreintes ni contenu', () => {
  const t = normFixture('edge/skill-events.jsonl');
  const listings = t.events.filter((e) => e.observed_payload?.attachment_type === 'skill_listing');
  assert.deepEqual(listings.map((e) => [e.canonical_kind, e.mapping_status, e.observed_payload.skill_count]), [
    ['context.injected', 'recognized', 2], ['context.injected', 'recognized', null], ['context.injected', 'recognized', null],
  ]);
  assert.deepEqual(Object.keys(listings[0].observed_payload), ['attachment_type', 'size_bytes', 'hook_name', 'hook_event', 'tool_use_id', 'skill_count']);
  const json = JSON.stringify(listings);
  for (const secret of ['fictive:alpha', 'digest-fictif', 'INVENTAIRE FICTIF']) assert.ok(!json.includes(secret), secret);
  // les autres types d'injection n'ont pas la clé skill_count
  const other = norm(jl(att6({ type: 'file' }))).events[0];
  assert.ok(!('skill_count' in other.observed_payload));
});

test('skill_mention : nom borné, partiel sans nom exploitable, aucun lien', () => {
  const t = normFixture('edge/skill-events.jsonl');
  const m = t.events.filter((e) => e.canonical_kind === 'skill.mentioned');
  assert.deepEqual(m.map((e) => [e.mapping_status, e.observed_payload.skill_name, e.observed_payload.metadata_omitted]), [
    ['recognized', 'fictive:demo', []], ['partially_recognized', null, ['skillName']], ['partially_recognized', null, ['skillName']],
  ]);
  assert.deepEqual([m[0].actor, m[0].actor_confidence, m[0].evidence_basis, m[0].retention, m[0].source.discriminator], ['harness', 'explicit', 'direct', 'metadata_only', 'skill_mention']);
  assert.ok(!JSON.stringify(t).includes('m'.repeat(200)));
  assert.ok(m.every((e) => e.correlation === null && e.request_event_id === null));
  const sub = Object.fromEntries(t.coverage.subtypes.map((x) => [`${x.record_type}/${x.subtype}`, x]));
  assert.deepEqual([sub['attachment/skill_mention'].recognized, sub['attachment/skill_mention'].partially_recognized], [1, 2]);
});

test('invoked_skills : état sans path ni content, noms bornés, 50 au plus', () => {
  const t = normFixture('edge/skill-events.jsonl');
  const s = t.events.filter((e) => e.canonical_kind === 'skill.state_observed');
  assert.equal(s.length, 4);
  assert.deepEqual(s[0].observed_payload.skill_names, ['fictive:alpha', 'fictive:beta']);
  assert.deepEqual([s[0].mapping_status, s[0].observed_payload.skill_count, s[0].observed_payload.metadata_omitted], ['recognized', 2, []]);
  assert.deepEqual([s[1].mapping_status, s[1].observed_payload.skill_count, s[1].observed_payload.skill_names, s[1].observed_payload.metadata_omitted], ['partially_recognized', null, [], ['skills']]);
  assert.deepEqual([s[2].observed_payload.skill_count, s[2].observed_payload.skill_names, s[2].observed_payload.metadata_omitted], [3, ['fictive:ok'], ['skill_names']]);
  assert.deepEqual([s[3].observed_payload.skill_count, s[3].observed_payload.skill_names.length, s[3].observed_payload.metadata_omitted], [60, 50, ['skills_truncated']]);
  const json = JSON.stringify(s);
  for (const secret of ['CHEMIN-FICTIF', 'CORPS FICTIF', 'projectSettings', 'nom invalide']) assert.ok(!json.includes(secret), secret);
});

test("outil Skill : skill_name sur le tool.requested, sans événement supplémentaire ni changement de corrélation", () => {
  const t = normFixture('edge/skill-events.jsonl');
  const calls = t.events.filter((e) => e.canonical_kind === 'tool.requested');
  assert.deepEqual(calls.map((e) => e.observed_payload.skill_name), ['fictive:demo', null, null]);
  assert.deepEqual(Object.keys(calls[0].observed_payload), ['name', 'input', 'skill_name']);
  assert.ok(calls.every((e) => e.correlation === 'paired'));
  assert.equal(t.events.filter((e) => e.canonical_kind === 'tool.result').length, 3);
  assert.ok(!t.events.some((e) => e.observed_payload?.skill_name === 'n'.repeat(200)));
  // le corps de skill reste un message synthétique, sans lien déduit
  assert.equal(byId(t, 'L14#0').canonical_kind, 'interaction.synthetic_message');
  // autre outil : pas de clé
  const bash = norm(jl(asst([{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'x' } }]))).events[0];
  assert.deepEqual(Object.keys(bash.observed_payload), ['name', 'input']);
  const noInput = norm(jl(asst([{ type: 'tool_use', id: 't1', name: 'Skill' }]))).events[0];
  assert.equal(noInput.observed_payload.skill_name, null);
  assert.equal(noInput.mapping_status, 'recognized');
});

test('slash command : repérée seulement en début de texte, provenance humaine explicite, attribution inchangée', () => {
  const t = normFixture('edge/skill-events.jsonl');
  const at = (line) => byId(t, `L${line}#0`);
  assert.deepEqual(at(19).observed_payload.slash_command, { name: 'fictive:demo', args_present: true, rule: 'slash-command-tags' });
  assert.deepEqual(at(20).observed_payload.slash_command, { name: 'fictive:demo', args_present: false, rule: 'slash-command-tags' });
  for (const line of [1, 21, 22, 23, 24]) assert.ok(!('slash_command' in at(line).observed_payload), `L${line}`);
  for (const line of [19, 20]) {
    assert.deepEqual([at(line).canonical_kind, at(line).actor, at(line).actor_confidence, at(line).evidence_basis, at(line).retention], ['interaction.human_message', 'human', 'explicit', 'direct', 'full']);
  }
  assert.equal(at(23).actor_confidence, 'heuristic');
  assert.equal(at(24).canonical_kind, 'interaction.synthetic_message');
  assert.ok(!JSON.stringify(at(19).observed_payload.slash_command).includes('arguments fictifs'));
  // un seul événement par ligne
  assert.equal(t.events.filter((e) => e.source.line === 19).length, 1);
  // contenu en tableau de blocs : même règle
  const arr = norm(jl(human([{ type: 'text', text: SLASH }]))).events[0];
  assert.equal(arr.observed_payload.slash_command.name, 'fictive:demo');
  // nom de 70 caractères : non repéré
  assert.ok(!('slash_command' in norm(jl(human(`<command-message>x</command-message><command-name>/${'a'.repeat(70)}</command-name>`))).events[0].observed_payload));
});

test('skills : couverture cohérente, invariants et sortie reproductible', () => {
  const t = normFixture('edge/skill-events.jsonl');
  assert.deepEqual(t.coverage.events, { total: 25, recognized: 20, partially_recognized: 5, unknown: 0, malformed: 0, intentionally_excluded: 0 });
  assert.ok(t.coverage.block_types.every((b) => b.role === 'user' || b.role === 'assistant'));
  assert.equal(sumStatuses(t.coverage.blocks), t.coverage.block_types.reduce((n, x) => n + sumStatuses(x), 0));
  const attLines = t.coverage.record_types.find((r) => r.record_type === 'attachment').lines;
  assert.equal(t.coverage.subtypes.filter((s) => s.record_type === 'attachment').reduce((n, s) => n + s.events, 0), attLines);
  assert.equal(t.schema_version, '1');
  assert.equal(serializeTrace(t), serializeTrace(normFixture('edge/skill-events.jsonl')));
});

// --- ASI-07 : suivi de tâches ----------------------------------------------

const trackingOf = (t) => t.events.filter((e) => e.canonical_kind === 'tool.requested' && e.observed_payload.tracking);

test('suivi de tâches : tracking des cinq outils, métadonnées bornées, input conservé', () => {
  const t = normFixture('edge/planning-events.jsonl');
  const tr = trackingOf(t);
  assert.deepEqual(tr.map((e) => [e.source.discriminator, e.mapping_status]), [
    ['TodoWrite', 'recognized'], ['TodoWrite', 'recognized'], ['TodoWrite', 'recognized'], ['TodoWrite', 'recognized'],
    ['TodoWrite', 'partially_recognized'], ['TodoWrite', 'partially_recognized'],
    ['TaskCreate', 'recognized'], ['TaskUpdate', 'recognized'], ['TaskUpdate', 'partially_recognized'], ['TaskUpdate', 'recognized'],
    ['TaskGet', 'recognized'], ['TaskList', 'recognized'],
  ]);
  const [a, , c, d, e5, e6, create, upd, updNoId, updNoStatus, get, list] = tr.map((e) => e.observed_payload.tracking);
  assert.deepEqual(a, { tool: 'TodoWrite', item_count: 3, status_counts: { completed: 1, pending: 2 }, unclassified_items: 0, metadata_omitted: [] });
  // item sans statut, statut numérique, statut avec saut de ligne : non classés
  assert.deepEqual(c, { tool: 'TodoWrite', item_count: 4, status_counts: { pending: 1 }, unclassified_items: 3, metadata_omitted: [] });
  // douze statuts distincts : dix repris, deux non classés
  assert.equal(Object.keys(d.status_counts).length, 10);
  assert.equal(d.item_count, 12);
  assert.equal(d.unclassified_items, 2);
  assert.deepEqual(e5, { tool: 'TodoWrite', item_count: null, status_counts: null, unclassified_items: null, metadata_omitted: ['todos'] });
  assert.deepEqual(e6.metadata_omitted, ['input']);
  assert.deepEqual(create, { tool: 'TaskCreate', metadata_omitted: [] });
  assert.deepEqual(upd, { tool: 'TaskUpdate', task_id: 'fictive-1', declared_status: 'completed', metadata_omitted: [] });
  assert.deepEqual(updNoId, { tool: 'TaskUpdate', task_id: null, declared_status: 'completed', metadata_omitted: ['taskId'] });
  assert.deepEqual(updNoStatus, { tool: 'TaskUpdate', task_id: 'fictive-2', declared_status: null, metadata_omitted: [] });
  assert.deepEqual(get, { tool: 'TaskGet', task_id: 'fictive-1', metadata_omitted: [] });
  assert.deepEqual(list, { tool: 'TaskList', metadata_omitted: [] });
  // aucun sujet, description ni contenu d'item dans la couche dérivée ; input brut intact
  assert.ok(!JSON.stringify(tr.map((x) => x.observed_payload.tracking)).includes('FICTIF'));
  assert.equal(tr[7].observed_payload.input.subject, 'SUJET FICTIF À NE PAS REPRENDRE');
  assert.equal(tr[5].observed_payload.input.length, 3);
  assert.ok(tr.every((x) => x.retention === 'full' && x.actor === 'assistant'));
});

test('suivi de tâches : un autre outil, ExitPlanMode et attachements de planification ne sont pas interprétés', () => {
  const t = normFixture('edge/planning-events.jsonl');
  for (const name of ['ExitPlanMode', 'Read']) {
    const e = t.events.find((x) => x.canonical_kind === 'tool.requested' && x.source.discriminator === name);
    assert.ok(!('tracking' in e.observed_payload), name);
  }
  assert.ok(!t.events.some((e) => /^interaction\.plan_|^task\./.test(e.canonical_kind)));
  const unk = t.events.filter((e) => e.canonical_kind === 'unknown.record');
  assert.deepEqual(unk.map((e) => [e.observed_payload.reason, e.source.discriminator]), [
    ['unsupported_attachment_type', 'plan_mode'], ['unsupported_attachment_type', 'task_status'], ['unsupported_attachment_type', 'todo_reminder'],
  ]);
});

test('suivi de tâches : corrélation, outcome, nombre d\'événements inchangés ; aucun état déduit', () => {
  const t = normFixture('edge/planning-events.jsonl');
  assert.deepEqual(t.coverage.tool_correlation, { paired: 14, pending: 0, orphan: 0, ambiguous: 0 });
  const calls = t.events.filter((e) => e.canonical_kind === 'tool.requested');
  assert.equal(calls.length, 14);
  assert.ok(calls.every((e) => e.correlation === 'paired' && e.result_event_ids.length === 1));
  // un événement par bloc : 1 message humain + 14 appels + 14 résultats + 3 attachements
  assert.equal(t.events.length, 32);
  // aucun champ dérivé de transition, de total ou de lien entre appels
  const keys = new Set(trackingOf(t).flatMap((e) => Object.keys(e.observed_payload.tracking)));
  assert.deepEqual([...keys].sort(), ['declared_status', 'item_count', 'metadata_omitted', 'status_counts', 'task_id', 'tool', 'unclassified_items']);
});

test('suivi de tâches : statut non conforme ou clé piégée jamais repris tel quel', () => {
  const call = (input) => norm(jl({ type: 'assistant', sessionId: 's', message: { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'TodoWrite', input }] } })).events[0].observed_payload.tracking;
  // `__proto__` n'est pas conforme (ne commence pas par un caractère alphanumérique) ; `constructor` l'est et reste une clé ordinaire
  const trap = call({ todos: [{ status: '__proto__' }, { status: 'x'.repeat(200) }, { status: 'constructor' }] });
  assert.equal(Object.getPrototypeOf(trap.status_counts), Object.prototype);
  assert.deepEqual(Object.keys(trap.status_counts), ['constructor']);
  assert.equal(trap.status_counts.constructor, 1);
  assert.equal(trap.unclassified_items, 2);
  assert.deepEqual(call({ todos: [] }), { tool: 'TodoWrite', item_count: 0, status_counts: {}, unclassified_items: 0, metadata_omitted: [] });
  assert.equal(call({ todos: [null, 'texte', 4] }).unclassified_items, 3);
});

test('suivi de tâches : couverture, invariants et sortie reproductible', () => {
  const t = normFixture('edge/planning-events.jsonl');
  assert.equal(t.coverage.events.partially_recognized, 3);
  assert.equal(t.coverage.events.unknown, 3);
  assert.equal(t.schema_version, '1');
  assert.equal(serializeTrace(t), serializeTrace(normFixture('edge/planning-events.jsonl')));
});
