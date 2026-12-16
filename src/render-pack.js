/**
 * Rendu d'une trace canonique en Session Evidence Pack (Markdown).
 *
 * Fonction pure : aucune E/S, aucune horloge, aucun aléa. Le contenu de la trace est une
 * donnée non fiable : il est toujours encadré (bloc de code ou code en ligne protégé),
 * jamais placé dans un titre, jamais interprété.
 */

const KIND_LABELS = {
  'interaction.human_message': 'Message humain',
  'interaction.synthetic_message': 'Message synthétique (harnais ou externe)',
  'interaction.agent_message': 'Message assistant',
  'tool.requested': "Appel d'outil",
  'tool.result': "Résultat d'outil",
  'context.compacted': 'Frontière de compaction',
  'context.compaction_summary': 'Résumé de compaction (texte généré par le harnais)',
  'context.injected': 'Contexte injecté par le harnais',
  'permission.mode_observed': 'Mode de permission déclaré',
  'permission.rules_observed': 'Règles de commande observées',
  'skill.mentioned': 'Mention de skill',
  'skill.state_observed': 'État des skills invoquées (rapporté par le harnais)',
  'model.thinking_present': 'Raisonnement présent (non repris)',
  'unknown.record': 'Enregistrement non interprété',
  'unknown.content_block': 'Bloc non interprété',
};

const ACTOR_LABELS = {
  human: 'humain',
  assistant: 'assistant',
  tool: 'outil',
  harness: 'harnais',
  external: 'externe',
  unknown: 'inconnue',
};

const OUTCOME_LABELS = { success: 'succès', failure: 'échec', unknown: 'inconnu', pending: 'en attente' };

const UNSUPPORTED_CAPABILITIES = [
  'coût et usage',
  'plans et attachements de planification',
  'délégation',
  'temps actif',
  'demandes et décisions de permission',
];

const NONE = 'aucun';

const isSkillCall = (e) => e.canonical_kind === 'tool.requested' && e.observed_payload !== null && 'skill_name' in e.observed_payload;
const isTracking = (e) => e.canonical_kind === 'tool.requested' && Boolean(e.observed_payload?.tracking);

/** Libellé d'un appel de suivi de tâches (ASI-07) : états déclarés, jamais établis ; valeurs de la trace en code protégé. */
function trackingDetail(t) {
  if (t.metadata_omitted.length > 0) return '(forme non reconnue)';
  const parts = [];
  if (t.tool === 'TodoWrite') {
    const statuses = Object.entries(t.status_counts).map(([s, n]) => `${inline(s)} ×${n}`);
    parts.push(`${plural(t.item_count, 'item', 'items')}${statuses.length > 0 ? ` (${statuses.join(', ')})` : ''}`);
    if (t.unclassified_items > 0) parts.push(`non classés : ${t.unclassified_items}`);
  } else {
    if (t.task_id !== undefined && t.task_id !== null) parts.push(`tâche ${inline(t.task_id)}`);
    if (t.declared_status !== undefined && t.declared_status !== null) parts.push(`statut déclaré ${inline(t.declared_status)}`);
  }
  return parts.join(' · ');
}
const trackingLabel = (t) => {
  const detail = trackingDetail(t);
  const head = `Suivi de tâches : ${inline(t.tool)}`;
  if (detail === '') return head;
  return detail.startsWith('(') ? `${head} ${detail}` : `${head} · ${detail}`;
};
const isSlashCommand = (e) => e.canonical_kind === 'interaction.human_message' && Boolean(e.observed_payload?.slash_command);

function longestRun(text, char) {
  let max = 0;
  let run = 0;
  for (const c of text) {
    run = c === char ? run + 1 : 0;
    if (run > max) max = run;
  }
  return max;
}

/** Code en ligne protégé : une seule ligne, clôture plus longue que toute suite de backticks. */
function inline(value) {
  const text = String(value).replace(/\r\n|[\n\r\u2028\u2029]/g, ' ');
  const fence = '`'.repeat(Math.max(1, longestRun(text, '`') + 1));
  const pad = text === '' || text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** Bloc de code encadrant un contenu non fiable : clôture strictement plus longue que le contenu (min. 3). */
function block(text) {
  if (text === null || text === undefined || text === '') return '(vide)';
  const content = String(text);
  const fence = '`'.repeat(Math.max(3, longestRun(content, '`') + 1));
  return `${fence}\n${content}\n${fence}`;
}

/** Références `E<n>` : n = sequence + 1, largeur max(2, chiffres du total). */
function buildRefs(events) {
  const width = Math.max(2, String(events.length).length);
  const byEventId = new Map();
  const refs = events.map((e) => {
    const ref = `E${String(e.sequence + 1).padStart(width, '0')}`;
    byEventId.set(e.event_id, ref);
    return ref;
  });
  return { refs, byEventId };
}

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

function correlationGroups(events, refs) {
  const groups = new Map();
  events.forEach((e, i) => {
    if (e.correlation !== 'ambiguous' || e.tool_use_id === null) return;
    const key = JSON.stringify([e.session_id, e.tool_use_id]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(refs[i]);
  });
  return groups;
}

function renderEntry(e, ref, ctx) {
  const { byEventId, groups, multiSession } = ctx;
  const label = KIND_LABELS[e.canonical_kind] ?? 'Événement';
  const meta = [`Événement : ${inline(e.event_id)}`];
  const payload = e.observed_payload ?? {};
  let body;

  if (!(e.canonical_kind in KIND_LABELS)) meta.push(`Type : ${inline(e.canonical_kind)}`);

  if (e.actor !== null) {
    let origin = `Origine : ${ACTOR_LABELS[e.actor] ?? inline(e.actor)}`;
    if (e.actor_confidence !== 'explicit') {
      const rule = e.classification_rule !== null ? `, règle ${inline(e.classification_rule)}` : '';
      origin += ` (attribution : heuristique${rule})`;
    }
    meta.push(origin);
  }

  if (multiSession && e.session_id !== null) meta.push(`Session : ${inline(e.session_id)}`);
  if (e.agent_id !== null) meta.push(`Agent : ${inline(e.agent_id)}`);
  if (e.is_sidechain === true) meta.push('Sidechain : oui');

  switch (e.canonical_kind) {
    case 'interaction.human_message':
    case 'interaction.synthetic_message':
    case 'interaction.agent_message':
      if (payload.slash_command) {
        meta.push(`Slash command : ${inline(`/${payload.slash_command.name}`)} (repérée par balises ; nature non établie)`);
        if (payload.slash_command.args_present) meta.push('Arguments : présents');
      }
      body = block(payload.text);
      break;

    case 'tool.requested':
      meta.push(`Outil : ${payload.name === null || payload.name === undefined ? '(inconnu)' : inline(payload.name)}`);
      if (e.tool_use_id !== null) meta.push(`Appel : ${inline(e.tool_use_id)}`);
      if ('skill_name' in payload) meta.push(`Skill invoquée par l'outil : ${payload.skill_name === null ? '(nom non repris)' : inline(payload.skill_name)}`);
      if (payload.tracking) meta.push(trackingLabel(payload.tracking));
      body = payload.input === null || payload.input === undefined ? '(aucune entrée)' : block(JSON.stringify(payload.input));
      break;

    case 'tool.result': {
      if (e.tool_use_id !== null) meta.push(`Appel : ${inline(e.tool_use_id)}`);
      meta.push(`Statut déclaré par l'outil : ${OUTCOME_LABELS[e.outcome] ?? inline(e.outcome)}`);
      const omitted = payload.omitted_blocks ?? [];
      if (omitted.length > 0) {
        const list = omitted
          .map((b) => `${b.type === null ? '(type absent)' : inline(b.type)} ${b.index === null ? '(forme inattendue)' : `à l'index ${b.index}`}`)
          .join(', ');
        meta.push(`Blocs non repris : ${list}`);
      }
      body = block(payload.content_text);
      break;
    }

    case 'context.compacted': {
      if (payload.trigger !== null && payload.trigger !== undefined) meta.push(`Déclencheur : ${inline(payload.trigger)}`);
      if (payload.pre_tokens !== null && payload.pre_tokens !== undefined) meta.push(`Tokens avant : ${payload.pre_tokens} (rapportés par la source)`);
      if (payload.post_tokens !== null && payload.post_tokens !== undefined) meta.push(`Tokens après : ${payload.post_tokens} (rapportés par la source)`);
      if (payload.logical_parent_uuid !== null && payload.logical_parent_uuid !== undefined) meta.push(`Parent logique : ${inline(payload.logical_parent_uuid)}`);
      const omitted = payload.metadata_omitted ?? [];
      if (omitted.length > 0) meta.push(`Champs non repris : ${omitted.map(inline).join(', ')}`);
      body = null;
      break;
    }

    case 'context.compaction_summary':
      meta.push('Nature : texte généré, non vérifié');
      body = block(payload.text);
      break;

    case 'context.injected':
      meta.push(`Type d'attachement : ${inline(payload.attachment_type)}`);
      meta.push(`Taille : ${payload.size_bytes} octets`);
      if (payload.skill_count !== null && payload.skill_count !== undefined) meta.push(`Skills listées : ${payload.skill_count} (rapportées par la source)`);
      if (payload.hook_name !== null && payload.hook_name !== undefined) meta.push(`Hook : ${inline(payload.hook_name)}`);
      if (payload.hook_event !== null && payload.hook_event !== undefined) meta.push(`Événement de hook : ${inline(payload.hook_event)}`);
      if (payload.tool_use_id !== null && payload.tool_use_id !== undefined) meta.push(`Appel : ${inline(payload.tool_use_id)}`);
      meta.push('Contenu non repris : contexte injecté (métadonnées seulement)');
      body = null;
      break;

    case 'skill.mentioned': {
      meta.push(`Skill : ${payload.skill_name === null || payload.skill_name === undefined ? '(non repris)' : inline(payload.skill_name)}`);
      const omitted = payload.metadata_omitted ?? [];
      if (omitted.length > 0) meta.push(`Champs non repris : ${omitted.map(inline).join(', ')}`);
      body = null;
      break;
    }

    case 'skill.state_observed': {
      meta.push(`Skills : ${payload.skill_count === null || payload.skill_count === undefined ? '(nombre non repris)' : payload.skill_count}`);
      const names = payload.skill_names ?? [];
      if (names.length > 0) meta.push(`Noms : ${names.map(inline).join(', ')}`);
      meta.push(`Taille : ${payload.size_bytes} octets`);
      const omitted = payload.metadata_omitted ?? [];
      if (omitted.length > 0) meta.push(`Champs non repris : ${omitted.map(inline).join(', ')}`);
      meta.push('Contenu non repris : contenu et chemins des skills (métadonnées seulement)');
      body = null;
      break;
    }

    case 'permission.mode_observed': {
      meta.push(`Mode : ${payload.permission_mode === null || payload.permission_mode === undefined ? '(non repris)' : inline(payload.permission_mode)}`);
      const omitted = payload.metadata_omitted ?? [];
      if (omitted.length > 0) meta.push(`Champs non repris : ${omitted.map(inline).join(', ')}`);
      body = null;
      break;
    }

    case 'permission.rules_observed':
      meta.push(`Taille : ${payload.size_bytes} octets`);
      if (payload.allowed_tools_count !== null && payload.allowed_tools_count !== undefined) meta.push(`Règles autorisées : ${payload.allowed_tools_count}`);
      meta.push('Contenu non repris : règles de commande (métadonnées seulement)');
      body = null;
      break;

    case 'model.thinking_present':
      meta.push('Contenu non repris : raisonnement exclu');
      body = null;
      break;

    case 'unknown.record': {
      meta.push(`Motif : ${inline(payload.reason ?? '(aucun)')}`);
      meta.push(`Type brut : ${e.source.record_type === null ? '(aucun)' : inline(e.source.record_type)}`);
      if (e.source.discriminator !== null) meta.push(`Sous-type : ${typeLabel(e.source.discriminator)}`);
      if (Array.isArray(payload.record_keys)) {
        meta.push(`Clés : ${payload.record_keys.length === 0 ? '(aucune)' : payload.record_keys.map(inline).join(', ')}`);
      }
      if (payload.size_bytes !== undefined) meta.push(`Taille : ${payload.size_bytes} octets`);
      meta.push('Contenu non repris : enregistrement non interprété');
      body = null;
      break;
    }

    case 'unknown.content_block':
      meta.push(`Type de bloc : ${payload.block_type === null || payload.block_type === undefined ? '(aucun)' : inline(payload.block_type)}`);
      meta.push(`Index du bloc : ${e.source.block_index}`);
      meta.push('Contenu non repris : bloc non interprété');
      body = null;
      break;

    default:
      // Type non prévu : rien n'est perdu, la charge observée est reprise telle quelle.
      body = e.observed_payload === null ? null : block(JSON.stringify(e.observed_payload));
  }

  const resolve = (id) => byEventId.get(id) ?? inline(id);
  if (e.correlation === 'paired') {
    if (e.canonical_kind === 'tool.requested') meta.push(`Résultat : ${resolve(e.result_event_ids[0])}`);
    else meta.push(`Apparié à : ${resolve(e.request_event_id)}`);
  } else if (e.correlation === 'pending') {
    meta.push('Aucun résultat dans la source');
  } else if (e.correlation === 'orphan') {
    meta.push('Aucun appel correspondant');
  } else if (e.correlation === 'ambiguous') {
    const group = groups.get(JSON.stringify([e.session_id, e.tool_use_id])) ?? [];
    meta.push(`Appariement ambigu : ${group.join(', ')}`);
  }

  const lines = [`### ${ref} · ${label}`, `- ${meta.join(' · ')}`];
  if (body !== null) lines.push('', body);
  return lines.join('\n');
}

function refList(items) {
  return items.length === 0 ? NONE : items.join(', ');
}

const SAFE_TYPE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const MAX_REFS = 5;

/** Type brut affiché dans le bilan : reproduit seulement s'il est court et usuel, sinon sa longueur. */
function typeLabel(value) {
  if (value === null || value === undefined) return '(aucun)';
  const text = String(value);
  return SAFE_TYPE.test(text) ? inline(text) : `(type non affiché : ${[...text].length} caractères)`;
}

const STATUS_PHRASES = [
  ['recognized', 'reconnu', 'reconnus'],
  ['partially_recognized', 'partiellement reconnu', 'partiellement reconnus'],
  ['unknown', 'inconnu', 'inconnus'],
  ['intentionally_excluded', 'exclu volontairement', 'exclus volontairement'],
  ['malformed', 'malformé', 'malformés'],
];

function statusPhrase(entry, keys) {
  return STATUS_PHRASES
    .filter(([key]) => keys.includes(key) && entry[key] > 0)
    .map(([key, one, many]) => `${entry[key]} ${entry[key] > 1 ? many : one}`)
    .join(', ');
}

const GAP_KEYS = ['unknown', 'partially_recognized', 'malformed'];
const OK_KEYS = ['recognized', 'intentionally_excluded'];
const gaps = (entry) => GAP_KEYS.reduce((n, k) => n + (entry[k] ?? 0), 0);

function refSuffix(refs) {
  if (refs.length === 0) return '';
  const shown = refs.slice(0, MAX_REFS).join(', ');
  return ` · ${shown}${refs.length > MAX_REFS ? ` +${refs.length - MAX_REFS} autres` : ''}`;
}

/** Tri : lacunes décroissantes, puis clé croissante (`null` en dernier). */
function sortBy(entries, weightOf, keyOf) {
  const byKey = (a, b) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1);
  return [...entries].sort((a, b) => weightOf(b) - weightOf(a) || byKey(keyOf(a), keyOf(b)));
}
const sortGaps = (entries, keyOf) => sortBy(entries, gaps, keyOf);

function blockTypeOf(e) {
  switch (e.canonical_kind) {
    case 'interaction.human_message':
    case 'interaction.synthetic_message':
    case 'interaction.agent_message':
    case 'context.compaction_summary': return 'text';
    case 'tool.requested': return 'tool_use';
    case 'tool.result': return 'tool_result';
    case 'model.thinking_present': return e.source.discriminator;
    default: return e.observed_payload?.block_type ?? null;
  }
}

function renderCoverageOverview(trace, refs) {
  const { events, coverage } = trace;
  const ev = coverage.events;
  const out = ['### Lecture du bilan'];
  out.push('- Lignes comptabilisées : toutes les lignes non vides de la source, quel que soit leur statut.');
  out.push('- « Reconnu » désigne une structure interprétée par cette version : le sens du contenu n\'est pas évalué, et une attribution heuristique reste une hypothèse.');
  out.push('- Un type « à traiter » compte au moins une ligne ou un bloc inconnu, partiellement reconnu ou malformé.');
  out.push('- Un type de plus de 64 caractères, ou contenant des caractères autres que lettres, chiffres, `_`, `.`, `:` et `-`, n\'est pas reproduit : sa longueur et ses références sont indiquées.');

  out.push('', '### Événements par statut');
  out.push(`- Événements : ${ev.total} (une ligne peut en produire plusieurs)`);
  out.push(`- Reconnus : ${ev.recognized}`);
  out.push(`- Partiellement reconnus : ${ev.partially_recognized}`);
  out.push(`- Inconnus : ${ev.unknown}`);
  out.push(`- Exclus volontairement : ${ev.intentionally_excluded}`);
  out.push(`- Malformés : ${ev.malformed}`);

  const list = (title, items) => {
    out.push('', `### ${title}`);
    out.push(...(items.length > 0 ? items : [`- ${NONE}`]));
  };

  const recordRefs = (type) => events.flatMap((e, i) => (e.canonical_kind === 'unknown.record' && e.source.record_type === type ? [refs[i]] : []));
  const records = coverage.record_types;
  const recordName = (r) => (r.record_type === null ? '(sans type exploitable)' : typeLabel(r.record_type));
  const catalogue = (r) => (r.catalogued === null ? [] : [`catalogue : ${r.catalogued ? 'oui' : 'non'}`]);

  list('Types d\'enregistrements reconnus ou exclus', sortBy(records.filter((r) => OK_KEYS.some((k) => r[k] > 0)), (r) => r.lines, (r) => r.record_type)
    .map((r) => `- ${[recordName(r), ...catalogue(r), statusPhrase(r, OK_KEYS)].join(' · ')}`));

  list('Types d\'enregistrements à traiter', sortGaps(records.filter((r) => gaps(r) > 0), (r) => r.record_type).map((r) => {
    const reasons = Object.entries(r.reasons).map(([reason, n]) => `${inline(reason)} ×${n}`);
    const parts = [recordName(r), ...catalogue(r), statusPhrase(r, GAP_KEYS)];
    if (reasons.length > 0) parts.push(`motifs : ${reasons.join(', ')}`);
    return `- ${parts.join(' · ')}${refSuffix(recordRefs(r.record_type))}`;
  }));

  const blockRefs = (b) => events.flatMap((e, i) => (e.canonical_kind !== 'unknown.record' && e.source.record_type === b.role && blockTypeOf(e) === b.block_type
    && GAP_KEYS.includes(e.mapping_status) ? [refs[i]] : []));
  const blocks = coverage.block_types;
  const blockName = (b) => `${typeLabel(b.role)} / ${b.block_type === null ? '(type absent)' : typeLabel(b.block_type)}`;
  const blockKey = (b) => (b.block_type === null ? null : `${b.role}/${b.block_type}`);

  list('Types de blocs reconnus ou exclus', sortBy(blocks.filter((b) => OK_KEYS.some((k) => b[k] > 0)), (b) => b.events, blockKey)
    .map((b) => `- ${blockName(b)} · ${statusPhrase(b, OK_KEYS)}`));

  list('Types de blocs à traiter', sortGaps(blocks.filter((b) => gaps(b) > 0), blockKey)
    .map((b) => `- ${blockName(b)} · ${statusPhrase(b, GAP_KEYS)}${refSuffix(blockRefs(b))}`));

  const subtypeRefs = (st) => events.flatMap((e, i) => (e.source.record_type === st.record_type && e.source.discriminator === st.subtype
    && GAP_KEYS.includes(e.mapping_status) ? [refs[i]] : []));
  const subtypeName = (st) => `${typeLabel(st.record_type)} / ${st.subtype === null ? '(sans sous-type)' : typeLabel(st.subtype)}`;
  const subtypeKey = (st) => (st.subtype === null ? null : `${st.record_type}/${st.subtype}`);
  list('Sous-types (système, attachement)', sortGaps(coverage.subtypes, subtypeKey)
    .map((st) => `- ${subtypeName(st)} · ${statusPhrase(st, [...OK_KEYS, ...GAP_KEYS])}${refSuffix(subtypeRefs(st))}`));

  return out;
}

function renderCoverage(trace, refs) {
  const { events, coverage, source } = trace;
  const count = (kind) => events.filter((e) => e.canonical_kind === kind).length;
  const refsOf = (pred) => events.flatMap((e, i) => (pred(e) ? [refs[i]] : []));
  const out = ['## Couverture et limites', ''];

  out.push('### Événements');
  out.push(`- Événements : ${events.length}`);
  out.push(`- Messages humains : ${count('interaction.human_message')}`);
  out.push(`- Messages synthétiques : ${count('interaction.synthetic_message')}`);
  out.push(`- Messages assistant : ${count('interaction.agent_message')}`);
  out.push(`- Frontières de compaction : ${count('context.compacted')}`);
  out.push(`- Résumés de compaction : ${count('context.compaction_summary')}`);
  out.push(`- Contextes injectés : ${count('context.injected')}`);
  out.push(`- Modes de permission déclarés : ${count('permission.mode_observed')}`);
  out.push(`- Règles de commande observées : ${count('permission.rules_observed')}`);
  out.push(`- Mentions de skill : ${count('skill.mentioned')}`);
  out.push(`- États de skills invoquées : ${count('skill.state_observed')}`);
  out.push(`- Appels de l'outil Skill : ${events.filter(isSkillCall).length}`);
  out.push(`- Slash commands humaines : ${events.filter(isSlashCommand).length}`);
  out.push(`- Appels de suivi de tâches : ${events.filter(isTracking).length}`);
  out.push(`- Appels d'outils : ${count('tool.requested')}`);
  out.push(`- Résultats d'outils : ${count('tool.result')}`);
  out.push(`- Raisonnements présents : ${count('model.thinking_present')}`);
  out.push(`- Enregistrements non interprétés : ${count('unknown.record')}`);
  out.push(`- Blocs non interprétés : ${count('unknown.content_block')}`);
  const heuristic = refsOf((e) => e.canonical_kind === 'interaction.human_message' && e.actor_confidence !== 'explicit');
  out.push(`- Messages humains à attribution heuristique : ${heuristic.length}${heuristic.length > 0 ? ` (${heuristic.join(', ')})` : ''}`);

  const l = coverage.lines;
  out.push('', '### Lignes');
  out.push(`- Lignes physiques : ${source.physical_lines} (non vides : ${l.non_empty}, vides : ${l.empty})`);
  out.push(`- Lignes reconnues : ${l.recognized}`);
  out.push(`- Lignes partiellement reconnues : ${l.partially_recognized}`);
  out.push(`- Lignes inconnues : ${l.unknown}`);
  out.push(`- Lignes exclues : ${l.intentionally_excluded}`);
  out.push(`- Lignes malformées : ${l.malformed}`);
  out.push(`- Dernière ligne du fichier incomplète : ${source.incomplete_last_line ? 'oui' : 'non'}`);

  out.push('', ...renderCoverageOverview(trace, refs));

  out.push('', '### Enregistrements non interprétés');
  const unknownRecords = events.flatMap((e, i) => (e.canonical_kind === 'unknown.record'
    ? [`- ${refs[i]} : type brut ${typeLabel(e.source.record_type)}, motif ${inline(e.observed_payload?.reason ?? '(aucun)')}`]
    : []));
  out.push(...(unknownRecords.length > 0 ? unknownRecords : [`- ${NONE}`]));

  out.push('', '### Blocs non interprétés');
  const unknownBlocks = events.flatMap((e, i) => (e.canonical_kind === 'unknown.content_block'
    ? [`- ${refs[i]} : type ${typeLabel(e.observed_payload?.block_type)}, index ${e.source.block_index}`]
    : []));
  out.push(...(unknownBlocks.length > 0 ? unknownBlocks : [`- ${NONE}`]));

  out.push('', '### Raisonnement non repris');
  const thinking = refsOf((e) => e.canonical_kind === 'model.thinking_present');
  out.push(`- ${thinking.length === 0 ? NONE : `${plural(thinking.length, 'bloc', 'blocs')} : ${thinking.join(', ')}`}`);

  out.push('', '### Contexte et compaction');
  const countRefs = (label, kind) => {
    const found = refsOf((e) => e.canonical_kind === kind);
    out.push(`- ${label} : ${found.length === 0 ? `0 (${NONE})` : `${found.length}${refSuffix(found)}`}`);
    return found.length;
  };
  const boundaries = countRefs('Frontières de compaction', 'context.compacted');
  const summaries = countRefs('Résumés de compaction', 'context.compaction_summary');
  const injected = countRefs('Contextes injectés', 'context.injected');
  const byType = new Map();
  for (const e of events) {
    if (e.canonical_kind !== 'context.injected') continue;
    const t = e.observed_payload?.attachment_type ?? null;
    byType.set(t, (byType.get(t) ?? 0) + 1);
  }
  const typeLines = [...byType.entries()].sort(([a], [b]) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1))
    .map(([t, n]) => `${t === null ? '(type absent)' : inline(t)} ×${n}`);
  out.push(`- Contextes injectés par type : ${typeLines.length === 0 ? NONE : typeLines.join(', ')}`);
  if (summaries > 0) out.push('- Limite : un résumé de compaction est un texte généré par le harnais : ce n\'est ni un fait vérifié ni un message humain.');
  if (boundaries > 0) out.push('- Limite : l\'historique antérieur à une frontière de compaction peut être absent ou partiel dans la source.');
  if (injected > 0) out.push('- Limite : un contexte injecté prouve que le harnais l\'a ajouté, pas que l\'agent l\'a lu ou utilisé ; son contenu n\'est pas repris.');
  if (boundaries > 0 && summaries > 0) out.push('- Limite : aucun lien entre frontière et résumé n\'est déduit de leur proximité.');

  out.push('', '### Permissions');
  const modeRefs = events.flatMap((e, i) => (e.canonical_kind === 'permission.mode_observed'
    ? [`${refs[i]} ${e.observed_payload?.permission_mode == null ? '(non repris)' : inline(e.observed_payload.permission_mode)}`]
    : []));
  const ruleRefs = refsOf((e) => e.canonical_kind === 'permission.rules_observed');
  out.push(`- Modes de permission déclarés : ${modeRefs.length === 0 ? `0 (${NONE})` : `${modeRefs.length} · ${modeRefs.join(', ')}`}`);
  out.push(`- Règles de commande observées : ${ruleRefs.length === 0 ? `0 (${NONE})` : `${ruleRefs.length}${refSuffix(ruleRefs)}`}`);
  if (modeRefs.length > 0) {
    out.push('- Limite : un mode de permission est un état déclaré, pas une décision sur un outil ni une action humaine.');
    out.push('- Limite : aucun changement de mode n\'est déduit entre deux enregistrements.');
  }
  if (ruleRefs.length > 0) out.push('- Limite : les règles de commande observées ne sont pas reprises.');
  out.push('- Limite : les demandes et décisions de permission ne sont pas extraites ; un refus d\'outil apparaît seulement comme résultat d\'outil avec son statut déclaré. Refus de permission, refus de hook et refus du modèle ne sont pas distingués par cette version.');

  out.push('', '### Skills');
  const familyRefs = (label, pred) => {
    const found = refsOf(pred);
    out.push(`- ${label} : ${found.length === 0 ? `0 (${NONE})` : `${found.length}${refSuffix(found)}`}`);
    return found.length;
  };
  const namesLine = (label, pred, nameOf) => {
    const tally = new Map();
    for (const e of events) if (pred(e)) { const n = nameOf(e) ?? null; tally.set(n, (tally.get(n) ?? 0) + 1); }
    const parts = [...tally.entries()].sort(([a], [b]) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1))
      .map(([n, c]) => `${n === null ? '(non repris)' : inline(n)} ×${c}`);
    if (parts.length > 0) out.push(`- ${label} : ${parts.join(', ')}`);
  };
  const isListing = (e) => e.canonical_kind === 'context.injected' && e.observed_payload?.attachment_type === 'skill_listing';
  const isMention = (e) => e.canonical_kind === 'skill.mentioned';
  const isState = (e) => e.canonical_kind === 'skill.state_observed';
  const listings = familyRefs('Inventaires de skills', isListing);
  if (listings > 0) {
    const reported = events.flatMap((e, i) => (isListing(e) ? [`${refs[i]} ${e.observed_payload.skill_count === null ? '(non rapporté)' : e.observed_payload.skill_count}`] : []));
    out.push(`- Skills listées rapportées par inventaire : ${reported.slice(0, MAX_REFS).join(', ')}${reported.length > MAX_REFS ? ` +${reported.length - MAX_REFS} autres` : ''}`);
  }
  const mentions = familyRefs('Mentions de skill', isMention);
  namesLine('Mentions par nom', isMention, (e) => e.observed_payload?.skill_name);
  const calls = familyRefs("Invocations par l'outil Skill", isSkillCall);
  namesLine("Invocations par l'outil par nom", isSkillCall, (e) => e.observed_payload.skill_name);
  const slashes = familyRefs('Slash commands humaines', isSlashCommand);
  namesLine('Slash commands par nom', isSlashCommand, (e) => e.observed_payload.slash_command.name);
  const states = familyRefs('États de skills invoquées', isState);
  if (listings > 0) out.push('- Limite : une skill listée est disponible, pas utilisée.');
  if (mentions > 0) out.push('- Limite : une mention de skill n\'est ni une activation ni une invocation.');
  if (calls > 0) out.push('- Limite : une invocation par l\'outil prouve que l\'appel a été demandé ; le statut du résultat est celui déclaré par l\'outil et n\'établit pas que la skill a été suivie.');
  if (slashes > 0) out.push('- Limite : une slash command est repérée par ses balises ; sa nature (skill, commande personnalisée ou intégrée) n\'est pas établie.');
  if (states > 0) out.push('- Limite : l\'état des skills invoquées est rapporté par le harnais ; il n\'est pas additionné aux invocations.');
  out.push('- Limite : aucun lien n\'est déduit entre inventaire, mention, invocation, slash command et message portant le corps de la skill ; les signaux de skills dynamiques ne sont pas extraits.');

  out.push('', '### Planification');
  const tracked = familyRefs('Appels de suivi de tâches', isTracking);
  namesLine('Appels de suivi par outil', isTracking, (e) => e.observed_payload.tracking.tool);
  const todoCalls = events.flatMap((e, i) => (isTracking(e) && e.observed_payload.tracking.tool === 'TodoWrite'
    ? [`${refs[i]} : ${trackingDetail(e.observed_payload.tracking)}`]
    : []));
  for (const line of todoCalls.slice(0, MAX_REFS)) out.push(`- Répartition déclarée par TodoWrite, ${line}`);
  if (todoCalls.length > MAX_REFS) out.push(`- Répartitions déclarées par TodoWrite : +${todoCalls.length - MAX_REFS} autres`);
  if (tracked > 0) {
    out.push('- Limite : un statut de tâche est déclaré par l\'agent : `completed` se lit « déclarée terminée », pas validée ni vérifiée, et ne prouve pas l\'exécution.');
    out.push('- Limite : les répartitions ne sont pas additionnées et aucune transition d\'état n\'est déduite entre deux appels.');
  }
  out.push('- Limite : les plans (`EnterPlanMode`, `ExitPlanMode`), leur approbation et les attachements de planification ne sont pas extraits ; aucune décision sur un plan n\'est déduite.');

  const tc = coverage.tool_correlation;
  out.push('', '### Corrélation des outils');
  out.push(`- Appariés : ${tc.paired}`);
  out.push(`- Appels sans résultat : ${tc.pending} (${refList(refsOf((e) => e.correlation === 'pending'))})`);
  out.push(`- Résultats sans appel (orphelins) : ${tc.orphan} (${refList(refsOf((e) => e.correlation === 'orphan'))})`);
  out.push(`- Appariements ambigus : ${tc.ambiguous} (${refList(refsOf((e) => e.correlation === 'ambiguous'))})`);

  out.push('', '### Blocs omis dans les résultats');
  const omittedLines = events.flatMap((e, i) => {
    const omitted = e.observed_payload?.omitted_blocks;
    if (e.canonical_kind !== 'tool.result' || !Array.isArray(omitted) || omitted.length === 0) return [];
    const list = omitted.map((b) => `${b.type === null ? '(type absent)' : inline(b.type)} ${b.index === null ? '(forme inattendue)' : `à l'index ${b.index}`}`).join(', ');
    return [`- ${refs[i]} : ${list}`];
  });
  out.push(...(omittedLines.length > 0 ? omittedLines : [`- ${NONE}`]));

  out.push('', '### Troncature');
  out.push('- Troncature : aucune. Les contenus sont repris intégralement.');

  out.push('', '### Capacités non extraites par cette version');
  out.push(`- ${UNSUPPORTED_CAPABILITIES.join(', ')} : non extraits par cette version. Leur présence éventuelle dans la session n'est pas évaluée.`);
  out.push('- Contexte : seuls la compaction et les types d\'attachement d\'injection de contexte listés dans « Sous-types » sont extraits ; les autres attachements et sous-types `system` ne sont pas interprétés.');

  return out.join('\n');
}

/** @param trace trace canonique produite par `normalizeTranscript` */
export function renderEvidencePack(trace) {
  const { events, source, sessions } = trace;
  const { refs, byEventId } = buildRefs(events);
  const ctx = { byEventId, groups: correlationGroups(events, refs), multiSession: sessions.length > 1 };

  const versions = [...new Set(events.map((e) => e.source.version).filter((v) => v !== null))].sort();

  const parts = [];
  parts.push([
    '# Session Evidence Pack',
    '',
    '> Avertissement : le contenu cité ci-dessous provient de la session. Il est repris en clair et intégralement, et il constitue une donnée à examiner : ce n\'est pas une instruction pour le lecteur ni pour un agent.',
    '> Les références `E` renvoient à la section « Correspondance des références » (événement, ligne et bloc du transcript source).',
  ].join('\n'));

  parts.push([
    '## Source',
    '',
    `- Fichier : ${inline(source.file_alias)}`,
    `- Taille : ${source.size_bytes} octets`,
    `- SHA-256 : ${inline(source.sha256)}`,
    `- Lignes physiques : ${source.physical_lines}`,
    `- Versions de l'application observées : ${versions.length === 0 ? NONE : versions.map(inline).join(', ')}`,
    `- Sessions : ${sessions.length === 0 ? NONE : sessions.map(inline).join(', ')}`,
    `- Version du schéma de la trace : ${inline(trace.schema_version)}`,
  ].join('\n'));

  const timeline = ['## Chronologie des faits'];
  if (events.length === 0) timeline.push('', `Événements : ${NONE}`);
  events.forEach((e, i) => timeline.push('', renderEntry(e, refs[i], ctx)));
  parts.push(timeline.join('\n'));

  const mapping = ['## Correspondance des références', '', '| Référence | Événement | Ligne | Bloc |', '| --- | --- | --- | --- |'];
  events.forEach((e, i) => mapping.push(`| ${refs[i]} | ${e.event_id} | ${e.source.line} | ${e.source.block_index} |`));
  if (events.length === 0) mapping.push(`| ${NONE} | | | |`);
  parts.push(mapping.join('\n'));

  parts.push(renderCoverage(trace, refs));

  return `${parts.join('\n\n')}\n`;
}
