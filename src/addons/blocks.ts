/**
 * Marker-delimited blocks inside a file another tool or the user also writes to,
 * such as AGENTS.md (ADR-021). The same convention as Next.js uses for its own blocks:
 *
 *   <!-- BEGIN:stackjoist-<id> -->
 *   ...body...
 *   <!-- END:stackjoist-<id> -->
 *
 * Everything outside the markers belongs to others and is never changed.
 */

export function blockMarkers(id: string): { start: string; end: string } {
  return { start: `<!-- BEGIN:stackjoist-${id} -->`, end: `<!-- END:stackjoist-${id} -->` };
}

export type BlockLookup =
  | { kind: 'absent' }
  | { kind: 'malformed'; reason: string }
  /** `start`/`end` are offsets of the whole block (markers included); `body` is between them, LF. */
  | { kind: 'found'; start: number; end: number; body: string };

function count(text: string, needle: string): number {
  let n = 0;
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) n++;
  return n;
}

/** Finds the block. More than one, or a marker without its partner, is malformed. */
export function findBlock(text: string, id: string): BlockLookup {
  const { start, end } = blockMarkers(id);
  const starts = count(text, start);
  const ends = count(text, end);
  if (starts === 0 && ends === 0) return { kind: 'absent' };
  if (starts !== 1 || ends !== 1) {
    return {
      kind: 'malformed',
      reason: `expected one "${start}" and one "${end}", found ${starts} and ${ends}`,
    };
  }
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (to < from) return { kind: 'malformed', reason: `"${end}" comes before "${start}"` };
  const body = normalizeBody(text.slice(from + start.length, to));
  return { kind: 'found', start: from, end: to + end.length, body };
}

/** The body as stored: LF line endings, no leading or trailing newline. */
export function normalizeBody(body: string): string {
  return body.replace(/\r\n/g, '\n').replace(/^\n+/, '').replace(/\n+$/, '');
}

function eolOf(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function render(id: string, body: string, eol: string): string {
  const { start, end } = blockMarkers(id);
  return [start, normalizeBody(body), end].join('\n').replace(/\n/g, eol);
}

/**
 * Returns `text` with the block's body set to `body`: replaced in place when the block
 * exists, otherwise inserted at the top of the file (or as the whole file). Keeps the
 * file's line endings. Throws when the markers are malformed.
 */
export function upsertBlock(text: string | undefined, id: string, body: string): string {
  if (text === undefined || text.trim() === '') return `${render(id, body, '\n')}\n`;
  const eol = eolOf(text);
  const found = findBlock(text, id);
  if (found.kind === 'malformed') throw new Error(found.reason);
  const block = render(id, body, eol);
  if (found.kind === 'found') return text.slice(0, found.start) + block + text.slice(found.end);
  return `${block}${eol}${eol}${text.replace(/^(\r?\n)+/, '')}`;
}
