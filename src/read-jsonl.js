import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/**
 * Lecture d'un transcript JSONL.
 *
 * Le fichier est lu une seule fois, en lecture seule ; la taille et le SHA-256
 * décrivent exactement les octets analysés. Aucune ligne n'est interprétée au-delà
 * de « vide / JSON invalide / valeur non objet / objet ».
 */

/** Analyse un tampon d'octets (fonction pure, utilisée aussi par les tests). */
export function parseJsonlBuffer(buffer) {
  const sizeBytes = buffer.length;
  const sha256 = createHash('sha256').update(buffer).digest('hex');

  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  const endsWithNewline = text.endsWith('\n');
  const rawLines = text === '' ? [] : text.split('\n');
  if (endsWithNewline) rawLines.pop();

  let incompleteLastLine = false;
  const lines = rawLines.map((raw, index) => {
    const line = index + 1;
    const content = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const bytes = Buffer.byteLength(content, 'utf8');
    if (content.trim() === '') return { line, state: 'empty', bytes };

    let value;
    try {
      value = JSON.parse(content);
    } catch {
      const isLast = index === rawLines.length - 1;
      if (isLast && !endsWithNewline) {
        incompleteLastLine = true;
        return { line, state: 'malformed', reason: 'incomplete_last_line', bytes };
      }
      return { line, state: 'malformed', reason: 'invalid_json', bytes };
    }
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return { line, state: 'malformed', reason: 'not_an_object', bytes };
    }
    return { line, state: 'record', record: value, bytes };
  });

  return { sizeBytes, sha256, physicalLines: lines.length, incompleteLastLine, lines };
}

/** Lit le fichier désigné (une seule lecture) et l'analyse. */
export function readJsonl(path) {
  return parseJsonlBuffer(readFileSync(path));
}
