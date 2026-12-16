/**
 * Normalisation d'un transcript JSONL Claude Code en trace canonique.
 *
 * Fonction pure : aucune E/S, aucune horloge, aucun aléa. Le contenu du transcript
 * est une donnée non fiable : il est copié ou résumé, jamais interprété.
 */

export const SCHEMA_VERSION = '1';

/** Types d'enregistrements du catalogue (§2.1), hors `user`, `assistant`, `system` et `attachment`, non pris en charge ici. */
export const CATALOGUED_UNSUPPORTED_TYPES = [
  'progress',
  'queue-operation',
  'summary',
  'file-history-snapshot',
  'last-prompt',
  'custom-title',
  'ai-title',
  'agent-name',
  'agent-color',
  'tag',
  'pr-link',
  'mode',
  'atis-latch',
  'cost-state',
];

/** Types d'enregistrements dont au moins un sous-type est pris en charge. */
const SUPPORTED_TYPES = ['user', 'assistant', 'system', 'attachment', 'permission-mode'];

/**
 * Types d'attachements d'injection de contexte (ASI-04, étendus par ASI-15 et ASI-06 pour `skill_listing`). Les autres domaines relèvent d'ASI-07 et ASI-08.
 * `silent_turn_reminder` est volontairement absent : son sens n'est pas établi (ASI-15).
 */
export const CONTEXT_ATTACHMENT_TYPES = [
  'hook_additional_context',
  'nested_memory',
  'file',
  'compact_file_reference',
  'edited_text_file',
  'mcp_instructions_delta',
  'session_context',
  'environment',
  'instructions',
  'date',
  'model',
  'deferred_tools_delta',
  'agent_listing_delta',
  'skill_listing',
];

/** Valeur courte et usuelle, seule reprise telle quelle depuis la trace dans les métadonnées de contexte. */
const SAFE_VALUE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const safeValue = (v) => (typeof v === 'string' && SAFE_VALUE.test(v) ? v : null);
const isCount = (v) => Number.isInteger(v) && v >= 0;

/** Tri croissant, `null` en dernier. */
const compareNullLast = (a, b) => {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
};

/** Type de bloc de contenu observé ou déduit du `canonical_kind` d'un événement. */
function blockTypeOf(e) {
  switch (e.canonical_kind) {
    case 'interaction.human_message':
    case 'interaction.synthetic_message':
    case 'interaction.agent_message':
    case 'context.compaction_summary':
      return 'text';
    case 'tool.requested':
      return 'tool_use';
    case 'tool.result':
      return 'tool_result';
    case 'model.thinking_present':
      return e.source.discriminator;
    case 'unknown.content_block':
      return e.observed_payload?.block_type ?? null;
    default:
      return null;
  }
}

/** Agrégats de couverture (événements par statut, types d'enregistrements, types de blocs). */
function summarizeCoverage(events, recordTypes) {
  const byStatus = { total: events.length, recognized: 0, partially_recognized: 0, unknown: 0, malformed: 0, intentionally_excluded: 0 };
  const blockMap = new Map();
  const subtypeMap = new Map();
  for (const e of events) {
    byStatus[e.mapping_status]++;
    const recordType = e.source.record_type;
    if (recordType === 'system' || recordType === 'attachment') {
      const subKey = JSON.stringify([recordType, e.source.discriminator]);
      if (!subtypeMap.has(subKey)) subtypeMap.set(subKey, { record_type: recordType, subtype: e.source.discriminator, events: 0, recognized: 0, partially_recognized: 0, unknown: 0, intentionally_excluded: 0 });
      const sub = subtypeMap.get(subKey);
      sub.events++;
      sub[e.mapping_status]++;
      continue;
    }
    if (e.canonical_kind === 'unknown.record' || e.canonical_kind === 'permission.mode_observed') continue;
    const role = e.source.record_type;
    const type = blockTypeOf(e);
    const key = JSON.stringify([role, type]);
    if (!blockMap.has(key)) blockMap.set(key, { role, block_type: type, events: 0, recognized: 0, partially_recognized: 0, unknown: 0, intentionally_excluded: 0 });
    const entry = blockMap.get(key);
    entry.events++;
    entry[e.mapping_status]++;
  }
  const blockTypes = [...blockMap.values()].sort((a, b) => compareNullLast(a.role, b.role) || compareNullLast(a.block_type, b.block_type));

  const subtypes = [...subtypeMap.values()].sort((a, b) => compareNullLast(a.record_type, b.record_type) || compareNullLast(a.subtype, b.subtype));

  const supported = new Set([...SUPPORTED_TYPES, ...CATALOGUED_UNSUPPORTED_TYPES]);
  const records = [...recordTypes.entries()]
    .map(([type, r]) => ({
      record_type: type,
      catalogued: type === null ? null : supported.has(type),
      lines: r.lines,
      recognized: r.recognized,
      partially_recognized: r.partially_recognized,
      unknown: r.unknown,
      intentionally_excluded: r.intentionally_excluded,
      malformed: r.malformed,
      reasons: Object.fromEntries(Object.entries(r.reasons).sort(([a], [b]) => (a < b ? -1 : 1))),
    }))
    .sort((a, b) => compareNullLast(a.record_type, b.record_type));
  return { events: byStatus, record_types: records, block_types: blockTypes, subtypes };
}

const str = (v) => (typeof v === 'string' ? v : null);

function normalizeTimestamp(raw) {
  if (raw === undefined || raw === null) return { timestamp: null, rawTimestamp: null };
  if (typeof raw === 'string' || typeof raw === 'number') {
    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) return { timestamp: date.toISOString(), rawTimestamp: null };
    return { timestamp: null, rawTimestamp: raw };
  }
  return { timestamp: null, rawTimestamp: null };
}

/** Construit un événement avec un ordre de clés fixe. */
function makeEvent(fields) {
  const f = fields;
  return {
    event_id: `L${f.line}#${f.blockIndex}`,
    sequence: null, // renseigné après coup
    canonical_kind: f.kind,
    source: {
      surface: 'transcript',
      file_alias: f.fileAlias,
      line: f.line,
      block_index: f.blockIndex,
      record_type: f.recordType ?? null,
      discriminator: f.discriminator ?? null,
      uuid: f.ids?.uuid ?? null,
      version: f.ids?.version ?? null,
      raw_timestamp: f.ids?.rawTimestamp ?? null,
    },
    session_id: f.ids?.sessionId ?? null,
    agent_id: f.ids?.agentId ?? null,
    is_sidechain: f.ids?.isSidechain ?? null,
    timestamp: f.ids?.timestamp ?? null,
    parent_uuid: f.ids?.parentUuid ?? null,
    prompt_id: f.ids?.promptId ?? null,
    message_id: f.messageId ?? null,
    request_id: f.ids?.requestId ?? null,
    actor: f.actor ?? null,
    actor_confidence: f.actorConfidence ?? null,
    evidence_basis: f.evidenceBasis ?? null,
    classification_rule: f.rule ?? null,
    outcome: f.outcome ?? null,
    retention: f.retention,
    mapping_status: f.status,
    observed_payload: f.payload ?? null,
    tool_use_id: f.toolUseId ?? null,
    correlation: null,
    request_event_id: null,
    result_event_ids: null,
  };
}

function extractIds(record) {
  const { timestamp, rawTimestamp } = normalizeTimestamp(record.timestamp);
  return {
    uuid: str(record.uuid),
    version: str(record.version),
    sessionId: str(record.sessionId),
    agentId: str(record.agentId),
    isSidechain: typeof record.isSidechain === 'boolean' ? record.isSidechain : null,
    timestamp,
    rawTimestamp,
    parentUuid: str(record.parentUuid),
    promptId: str(record.promptId),
    requestId: str(record.requestId),
  };
}

function unknownRecordEvent({ line, fileAlias, recordType, ids, status, reason, payload, discriminator }) {
  return makeEvent({
    line,
    blockIndex: 0,
    fileAlias,
    kind: 'unknown.record',
    recordType,
    discriminator,
    ids,
    retention: 'metadata_only',
    status,
    payload: { reason, ...payload },
  });
}

function unknownBlockEvent(base, blockIndex, block, path) {
  return makeEvent({
    ...base,
    blockIndex,
    kind: 'unknown.content_block',
    discriminator: block && typeof block === 'object' ? str(block.type) : null,
    retention: 'metadata_only',
    status: 'unknown',
    payload: {
      block_type: block && typeof block === 'object' ? str(block.type) : null,
      path: `${path}[${blockIndex}]`,
    },
  });
}

function toolResultPayload(block) {
  const content = block.content;
  if (typeof content === 'string') return { payload: { content_text: content, omitted_blocks: [] }, partial: false };
  if (Array.isArray(content)) {
    const texts = [];
    const omitted = [];
    content.forEach((b, index) => {
      if (b && typeof b === 'object' && b.type === 'text' && typeof b.text === 'string') texts.push(b.text);
      else omitted.push({ index, type: b && typeof b === 'object' ? str(b.type) : null });
    });
    return {
      payload: { content_text: texts.join('\n'), omitted_blocks: omitted },
      partial: omitted.length > 0,
    };
  }
  // content absent ou de forme inattendue : rien à copier, signalé comme partiel si présent
  const present = content !== undefined && content !== null;
  return {
    payload: { content_text: null, omitted_blocks: present ? [{ index: null, type: typeof content }] : [] },
    partial: present,
  };
}

/** Attribution de l'acteur d'un texte `user` d'après des champs structurels seulement. */
function classifyUserText(record) {
  const origin = record.origin;
  const hasOrigin = origin !== undefined && origin !== null;
  const originKind = hasOrigin && typeof origin === 'object' ? str(origin.kind) : null;

  if (originKind === 'human') {
    return { kind: 'interaction.human_message', actor: 'human', confidence: 'explicit', basis: 'direct', rule: null, discriminator: 'human' };
  }
  if (record.isCompactSummary === true) {
    return { kind: 'context.compaction_summary', actor: 'harness', confidence: 'explicit', basis: 'direct', rule: null, discriminator: originKind };
  }
  if (record.isMeta === true) {
    return { kind: 'interaction.synthetic_message', actor: 'harness', confidence: 'explicit', basis: 'direct', rule: null, discriminator: originKind };
  }
  if (originKind !== null) {
    return { kind: 'interaction.synthetic_message', actor: 'external', confidence: 'explicit', basis: 'direct', rule: null, discriminator: originKind };
  }
  if (hasOrigin) {
    return { kind: 'interaction.synthetic_message', actor: 'unknown', confidence: 'unknown', basis: null, rule: null, discriminator: null };
  }
  return { kind: 'interaction.human_message', actor: 'human', confidence: 'heuristic', basis: 'derived', rule: 'user-text-default', discriminator: null };
}

/** Nom de skill d'un appel de l'outil `Skill` : `input.skill` borné, `null` sinon (ASI-06). */
function skillNameOf(input) {
  return input && typeof input === 'object' && !Array.isArray(input) ? safeValue(input.skill) : null;
}

/**
 * Métadonnées dérivées des appels d'outils de suivi de tâches (ASI-07). Reconnaissance par le nom de l'outil seul ;
 * noms de champs d'`input` à confirmer sur traces réelles. Jamais de sujet, description, contenu d'item ni dépendance :
 * les statuts sont des états déclarés, bornés par `safeValue`, jamais interprétés. `input` brut reste repris par ailleurs.
 */
const TRACKING_TOOLS = ['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet'];
const MAX_DISTINCT_STATUSES = 10;
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function trackingOf(name, input) {
  const omitted = [];
  const tracking = { tool: name };
  const obj = isPlainObject(input);
  if (name === 'TodoWrite') {
    if (obj && Array.isArray(input.todos)) {
      const counts = new Map();
      let unclassified = 0;
      for (const item of input.todos) {
        const status = isPlainObject(item) ? safeValue(item.status) : null;
        if (status === null || (!counts.has(status) && counts.size >= MAX_DISTINCT_STATUSES)) unclassified += 1;
        else counts.set(status, (counts.get(status) ?? 0) + 1);
      }
      tracking.item_count = input.todos.length;
      tracking.status_counts = Object.fromEntries(counts);
      tracking.unclassified_items = unclassified;
    } else {
      tracking.item_count = null;
      tracking.status_counts = null;
      tracking.unclassified_items = null;
      omitted.push(obj ? 'todos' : 'input');
    }
  } else if (name === 'TaskUpdate' || name === 'TaskGet') {
    tracking.task_id = obj ? safeValue(input.taskId) : null;
    if (name === 'TaskUpdate') tracking.declared_status = obj ? safeValue(input.status) : null;
    if (!obj) omitted.push('input');
    else if (tracking.task_id === null) omitted.push('taskId');
  }
  tracking.metadata_omitted = omitted;
  return tracking;
}

/**
 * Slash command saisie par l'humain (ASI-06). Seule exception à l'absence de recherche de balises :
 * repérage ancré en début de texte, réservé à une provenance humaine explicite ; n'altère ni acteur ni confiance.
 */
const SLASH_COMMAND = /^<command-message>[^<]{0,128}<\/command-message>\s*<command-name>\/([A-Za-z0-9][A-Za-z0-9_.:-]{0,63})<\/command-name>/;
function slashCommandOf(text, classification) {
  if (classification.kind !== 'interaction.human_message' || classification.confidence !== 'explicit') return null;
  const m = SLASH_COMMAND.exec(text);
  if (m === null) return null;
  const args = /<command-args>([^<]*)<\/command-args>/.exec(text.slice(m[0].length));
  return { name: m[1], args_present: args !== null && args[1].trim() !== '', rule: 'slash-command-tags' };
}

function normalizeMessageRecord({ record, line, fileAlias, ids, recordType }) {
  const message = record.message && typeof record.message === 'object' ? record.message : null;
  const content = message ? message.content : undefined;
  const base = { line, fileAlias, recordType, ids, messageId: message ? str(message.id) : null };

  let blocks;
  if (typeof content === 'string') blocks = [{ type: 'text', text: content }];
  else if (Array.isArray(content) && content.length > 0) blocks = content;
  else {
    return {
      events: [
        unknownRecordEvent({
          line, fileAlias, recordType, ids, status: 'unknown', reason: 'unexpected_content_shape',
          payload: { record_keys: Object.keys(record) },
        }),
      ],
      blockStatuses: [],
      lineStatus: 'unknown',
    };
  }

  const fromString = typeof content === 'string';
  const events = blocks.map((block, index) => {
    const isObject = block && typeof block === 'object' && !Array.isArray(block);
    const type = isObject ? str(block.type) : null;

    if (recordType === 'assistant') {
      if (type === 'text' && typeof block.text === 'string') {
        return makeEvent({ ...base, blockIndex: index, kind: 'interaction.agent_message', actor: 'assistant', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'full', status: 'recognized', payload: { text: block.text } });
      }
      if (type === 'tool_use') {
        const tracking = TRACKING_TOOLS.includes(block.name) ? trackingOf(block.name, block.input) : null;
        const partial = tracking !== null && tracking.metadata_omitted.length > 0;
        return makeEvent({ ...base, blockIndex: index, kind: 'tool.requested', discriminator: str(block.name), actor: 'assistant', actorConfidence: 'explicit', evidenceBasis: 'direct', outcome: 'unknown', retention: 'full', status: partial ? 'partially_recognized' : 'recognized', toolUseId: str(block.id), payload: { name: block.name ?? null, input: block.input ?? null, ...(block.name === 'Skill' ? { skill_name: skillNameOf(block.input) } : {}), ...(tracking === null ? {} : { tracking }) } });
      }
      if (type === 'thinking' || type === 'redacted_thinking') {
        return makeEvent({ ...base, blockIndex: index, kind: 'model.thinking_present', discriminator: type, actor: 'assistant', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'excluded', status: 'intentionally_excluded' });
      }
      return unknownBlockEvent(base, index, block, 'message.content');
    }

    // user
    if (type === 'tool_result') {
      const { payload, partial } = toolResultPayload(block);
      const outcome = block.is_error === true ? 'failure' : block.is_error === false ? 'success' : 'unknown';
      return makeEvent({ ...base, blockIndex: index, kind: 'tool.result', actor: 'tool', actorConfidence: 'explicit', evidenceBasis: 'direct', outcome, retention: 'full', status: partial ? 'partially_recognized' : 'recognized', toolUseId: str(block.tool_use_id), payload });
    }
    if (type === 'text' && typeof block.text === 'string') {
      const c = classifyUserText(record);
      const slashCommand = slashCommandOf(block.text, c);
      return makeEvent({ ...base, blockIndex: index, kind: c.kind, discriminator: c.discriminator, actor: c.actor, actorConfidence: c.confidence, evidenceBasis: c.basis, rule: c.rule, retention: 'full', status: 'recognized', payload: slashCommand === null ? { text: block.text } : { text: block.text, slash_command: slashCommand } });
    }
    return unknownBlockEvent(base, index, block, 'message.content');
  });

  const statuses = events.map((e) => e.mapping_status);
  // Champ `permissionMode` d'une ligne user : événement ajouté après les blocs, hors comptes de blocs,
  // mais son statut compte dans celui de la ligne pour ne pas masquer une valeur invalide.
  let lineStatuses = statuses;
  if (recordType === 'user' && record.permissionMode !== undefined) {
    const modeEvent = permissionModeEvent({ record, line, fileAlias, ids, blockIndex: events.length, discriminator: 'permissionMode' });
    events.push(modeEvent);
    lineStatuses = [...statuses, modeEvent.mapping_status];
  }
  return { events, blockStatuses: statuses, lineStatus: lineStatusFromBlocks(lineStatuses), fromString };
}

/**
 * Mode de permission déclaré (type racine `permission-mode` ou champ `permissionMode` d'une ligne user).
 * Valeur brute bornée, jamais interprétée ; état déclaré, ni décision ni origine humaine.
 */
function permissionModeEvent({ record, line, fileAlias, ids, blockIndex, discriminator }) {
  const mode = safeValue(record.permissionMode);
  return makeEvent({
    line, blockIndex, fileAlias, kind: 'permission.mode_observed', recordType: str(record.type), discriminator, ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only',
    status: mode === null ? 'partially_recognized' : 'recognized',
    payload: mode === null ? { permission_mode: null, metadata_omitted: ['permissionMode'] } : { permission_mode: mode },
  });
}

/** `attachment` `command_permissions` : métadonnées seulement, aucun nom de règle ni motif repris. */
function normalizeCommandPermissions({ attachment, line, fileAlias, ids }) {
  return makeEvent({
    line, blockIndex: 0, fileAlias, kind: 'permission.rules_observed', recordType: 'attachment', discriminator: attachment.type, ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only', status: 'recognized',
    payload: {
      size_bytes: Buffer.byteLength(JSON.stringify(attachment), 'utf8'),
      allowed_tools_count: Array.isArray(attachment.allowedTools) ? attachment.allowedTools.length : null,
    },
  });
}

/** `system` / `compact_boundary` : métadonnées facultatives, reprises seulement si bien formées. */
function normalizeCompactBoundary({ record, line, fileAlias, ids }) {
  const payload = { trigger: null, pre_tokens: null, post_tokens: null, logical_parent_uuid: null, metadata_omitted: [] };
  const omit = (name) => payload.metadata_omitted.push(name);

  if (record.logicalParentUuid !== undefined && record.logicalParentUuid !== null) {
    if (typeof record.logicalParentUuid === 'string') payload.logical_parent_uuid = record.logicalParentUuid;
    else omit('logicalParentUuid');
  }
  const meta = record.compactMetadata;
  if (meta !== undefined && meta !== null) {
    if (typeof meta !== 'object' || Array.isArray(meta)) omit('compactMetadata');
    else {
      if (meta.trigger !== undefined && meta.trigger !== null) {
        payload.trigger = safeValue(meta.trigger);
        if (payload.trigger === null) omit('trigger');
      }
      for (const [field, key] of [['preTokens', 'pre_tokens'], ['postTokens', 'post_tokens']]) {
        if (meta[field] === undefined || meta[field] === null) continue;
        if (isCount(meta[field])) payload[key] = meta[field];
        else omit(field);
      }
    }
  }
  const status = payload.metadata_omitted.length > 0 ? 'partially_recognized' : 'recognized';
  return makeEvent({
    line, blockIndex: 0, fileAlias, kind: 'context.compacted', recordType: 'system', discriminator: 'compact_boundary', ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only', status, payload,
  });
}

/** `attachment` d'injection de contexte : métadonnées seulement, jamais de contenu ni de chemin. */
function normalizeContextAttachment({ attachment, line, fileAlias, ids }) {
  return makeEvent({
    line, blockIndex: 0, fileAlias, kind: 'context.injected', recordType: 'attachment', discriminator: attachment.type, ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only', status: 'recognized',
    payload: {
      attachment_type: attachment.type,
      size_bytes: Buffer.byteLength(JSON.stringify(attachment), 'utf8'),
      hook_name: safeValue(attachment.hookName),
      hook_event: safeValue(attachment.hookEvent),
      tool_use_id: safeValue(attachment.toolUseID),
      // Inventaire de skills : seul le compte rapporté est repris, jamais les noms, empreintes ni contenu (ASI-06).
      ...(attachment.type === 'skill_listing' ? { skill_count: isCount(attachment.skillCount) ? attachment.skillCount : null } : {}),
    },
  });
}

/** `attachment` `skill_mention` : nom de skill borné seulement. Une mention n'est ni une activation ni une invocation. */
function normalizeSkillMention({ attachment, line, fileAlias, ids }) {
  const skillName = safeValue(attachment.skillName);
  return makeEvent({
    line, blockIndex: 0, fileAlias, kind: 'skill.mentioned', recordType: 'attachment', discriminator: attachment.type, ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only',
    status: skillName === null ? 'partially_recognized' : 'recognized',
    payload: { skill_name: skillName, metadata_omitted: skillName === null ? ['skillName'] : [] },
  });
}

const MAX_SKILL_NAMES = 50;

/** `attachment` `invoked_skills` : état rapporté par le harnais ; ni `path` ni `content`. */
function normalizeInvokedSkills({ attachment, line, fileAlias, ids }) {
  const omitted = [];
  let count = null;
  const names = [];
  if (!Array.isArray(attachment.skills)) omitted.push('skills');
  else {
    count = attachment.skills.length;
    let truncated = false;
    let invalid = false;
    for (const entry of attachment.skills) {
      const name = entry && typeof entry === 'object' && !Array.isArray(entry) ? safeValue(entry.name) : null;
      if (name === null) invalid = true;
      else if (names.length < MAX_SKILL_NAMES) names.push(name);
      else truncated = true;
    }
    if (invalid) omitted.push('skill_names');
    if (truncated) omitted.push('skills_truncated');
  }
  return makeEvent({
    line, blockIndex: 0, fileAlias, kind: 'skill.state_observed', recordType: 'attachment', discriminator: attachment.type, ids,
    actor: 'harness', actorConfidence: 'explicit', evidenceBasis: 'direct', retention: 'metadata_only',
    status: omitted.length > 0 ? 'partially_recognized' : 'recognized',
    payload: { skill_count: count, skill_names: names, size_bytes: Buffer.byteLength(JSON.stringify(attachment), 'utf8'), metadata_omitted: omitted },
  });
}

/** Dispatch par sous-type des enregistrements `system` et `attachment`. */
function normalizeSubtypedRecord({ record, line, fileAlias, ids, recordType, bytes }) {
  const unknown = (reason, discriminator) => unknownRecordEvent({
    line, fileAlias, recordType, ids, status: 'unknown', reason, discriminator,
    payload: { record_keys: Object.keys(record), size_bytes: bytes },
  });

  if (recordType === 'system') {
    const subtype = str(record.subtype);
    if (subtype === 'compact_boundary') return normalizeCompactBoundary({ record, line, fileAlias, ids });
    return unknown(subtype === null ? 'missing_subtype' : 'unsupported_subtype', subtype);
  }
  const attachment = record.attachment && typeof record.attachment === 'object' && !Array.isArray(record.attachment) ? record.attachment : null;
  const type = attachment ? str(attachment.type) : null;
  if (type === null) return unknown('missing_attachment_type', null);
  if (type === 'command_permissions') return normalizeCommandPermissions({ attachment, line, fileAlias, ids });
  if (type === 'skill_mention') return normalizeSkillMention({ attachment, line, fileAlias, ids });
  if (type === 'invoked_skills') return normalizeInvokedSkills({ attachment, line, fileAlias, ids });
  if (CONTEXT_ATTACHMENT_TYPES.includes(type)) return normalizeContextAttachment({ attachment, line, fileAlias, ids });
  return unknown('unsupported_attachment_type', type);
}

function lineStatusFromBlocks(statuses) {
  if (statuses.every((s) => s === 'intentionally_excluded')) return 'intentionally_excluded';
  if (statuses.every((s) => s === 'unknown')) return 'unknown';
  if (statuses.some((s) => s === 'unknown' || s === 'partially_recognized')) return 'partially_recognized';
  return 'recognized';
}

function correlate(events) {
  const requests = new Map();
  const results = new Map();
  const keyOf = (e) => JSON.stringify([e.session_id, e.tool_use_id]);
  const push = (map, e) => {
    const k = keyOf(e);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  };
  for (const e of events) {
    if (e.canonical_kind === 'tool.requested') push(requests, e);
    else if (e.canonical_kind === 'tool.result') push(results, e);
  }

  const counts = { paired: 0, pending: 0, orphan: 0, ambiguous: 0 };
  const keys = new Set([...requests.keys(), ...results.keys()]);
  for (const key of keys) {
    const reqs = requests.get(key) ?? [];
    const ress = results.get(key) ?? [];
    const nullId = JSON.parse(key)[1] === null;
    if (nullId) {
      // Sans identifiant, aucun appariement n'est possible.
      for (const r of reqs) { r.correlation = 'pending'; r.outcome = 'pending'; r.result_event_ids = []; counts.pending++; }
      for (const r of ress) { r.correlation = 'orphan'; counts.orphan++; }
      continue;
    }
    if (reqs.length > 1 || ress.length > 1) {
      const ids = ress.map((r) => r.event_id);
      for (const r of reqs) { r.correlation = 'ambiguous'; r.result_event_ids = ids; }
      for (const r of ress) r.correlation = 'ambiguous';
      counts.ambiguous++;
    } else if (reqs.length === 1 && ress.length === 1) {
      reqs[0].correlation = 'paired';
      reqs[0].result_event_ids = [ress[0].event_id];
      ress[0].correlation = 'paired';
      ress[0].request_event_id = reqs[0].event_id;
      counts.paired++;
    } else if (reqs.length === 1) {
      reqs[0].correlation = 'pending';
      reqs[0].outcome = 'pending';
      reqs[0].result_event_ids = [];
      counts.pending++;
    } else {
      ress[0].correlation = 'orphan';
      counts.orphan++;
    }
  }
  return counts;
}

/**
 * @param reading résultat de `readJsonl` / `parseJsonlBuffer`
 * @param options.fileAlias nom de base du fichier source
 */
export function normalizeTranscript(reading, { fileAlias }) {
  const events = [];
  const dispositions = [];
  const sessions = [];
  const lines = { non_empty: 0, empty: 0, valid_object: 0, malformed: 0, recognized: 0, partially_recognized: 0, unknown: 0, intentionally_excluded: 0 };
  const recordTypes = new Map();
  const tally = (type, status, reason) => {
    if (!recordTypes.has(type)) recordTypes.set(type, { lines: 0, recognized: 0, partially_recognized: 0, unknown: 0, intentionally_excluded: 0, malformed: 0, reasons: {} });
    const r = recordTypes.get(type);
    r.lines++;
    r[status]++;
    if (reason) r.reasons[reason] = (r.reasons[reason] ?? 0) + 1;
  };
  const blocks = { recognized: 0, partially_recognized: 0, unknown: 0, intentionally_excluded: 0 };

  for (const entry of reading.lines) {
    if (entry.state === 'empty') { lines.empty++; continue; }
    lines.non_empty++;

    if (entry.state === 'malformed') {
      lines.malformed++;
      dispositions.push({ line: entry.line, status: 'malformed' });
      tally(null, 'malformed', entry.reason);
      events.push(unknownRecordEvent({
        line: entry.line, fileAlias, recordType: null, ids: null, status: 'malformed', reason: entry.reason,
        payload: { size_bytes: entry.bytes },
      }));
      continue;
    }

    lines.valid_object++;
    const record = entry.record;
    const ids = extractIds(record);
    if (ids.sessionId !== null && !sessions.includes(ids.sessionId)) sessions.push(ids.sessionId);
    const type = str(record.type);

    let lineStatus;
    let lineReason = null;
    if (type === 'user' || type === 'assistant') {
      const r = normalizeMessageRecord({ record, line: entry.line, fileAlias, ids, recordType: type });
      events.push(...r.events);
      lineStatus = r.lineStatus;
      if (r.events.length === 1 && r.events[0].canonical_kind === 'unknown.record') lineReason = r.events[0].observed_payload.reason;
      for (const s of r.blockStatuses) blocks[s]++;
    } else if (type === 'permission-mode') {
      const event = permissionModeEvent({ record, line: entry.line, fileAlias, ids, blockIndex: 0, discriminator: 'permission-mode' });
      events.push(event);
      lineStatus = event.mapping_status;
    } else if (type === 'system' || type === 'attachment') {
      const event = normalizeSubtypedRecord({ record, line: entry.line, fileAlias, ids, recordType: type, bytes: entry.bytes });
      events.push(event);
      lineStatus = event.mapping_status;
      if (event.canonical_kind === 'unknown.record') lineReason = event.observed_payload.reason;
    } else {
      let reason;
      if (type === null) reason = 'missing_type';
      else if (CATALOGUED_UNSUPPORTED_TYPES.includes(type)) reason = 'not_supported_yet';
      else reason = 'unrecognized_type';
      lineStatus = 'unknown';
      lineReason = reason;
      events.push(unknownRecordEvent({
        line: entry.line, fileAlias, recordType: type, ids, status: 'unknown', reason,
        payload: { record_keys: Object.keys(record), size_bytes: entry.bytes },
      }));
    }
    lines[lineStatus]++;
    tally(type, lineStatus, lineReason);
    dispositions.push({ line: entry.line, status: lineStatus });
  }

  events.forEach((e, i) => { e.sequence = i; });
  const toolCorrelation = correlate(events);

  return {
    schema_version: SCHEMA_VERSION,
    source: {
      surface: 'transcript',
      file_alias: fileAlias,
      size_bytes: reading.sizeBytes,
      sha256: reading.sha256,
      physical_lines: reading.physicalLines,
      incomplete_last_line: reading.incompleteLastLine,
    },
    sessions,
    coverage: { lines, blocks, tool_correlation: toolCorrelation, line_dispositions: dispositions, ...summarizeCoverage(events, recordTypes) },
    events,
  };
}

export function serializeTrace(trace) {
  return `${JSON.stringify(trace, null, 2)}\n`;
}
