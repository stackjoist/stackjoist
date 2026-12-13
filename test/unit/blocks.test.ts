import { describe, expect, it } from 'vitest';
import { blockMarkers, findBlock, upsertBlock } from '../../src/addons/blocks.js';

const { start, end } = blockMarkers('policy');

describe('marker blocks', () => {
  it('creates a file that holds only the block', () => {
    expect(upsertBlock(undefined, 'policy', 'Body\n')).toBe(`${start}\nBody\n${end}\n`);
    expect(upsertBlock('  \n', 'policy', 'Body')).toBe(`${start}\nBody\n${end}\n`);
  });

  it('inserts a missing block at the top and keeps the rest byte for byte', () => {
    const theirs =
      '\n\n<!-- BEGIN:nextjs-agent-rules -->\nrules\n<!-- END:nextjs-agent-rules -->\n';
    expect(upsertBlock(theirs, 'policy', 'Body')).toBe(
      `${start}\nBody\n${end}\n\n${theirs.replace(/^\n+/, '')}`,
    );
  });

  it('replaces only the body of an existing block', () => {
    const text = `intro\n${start}\nold\n${end}\noutro\n`;
    expect(upsertBlock(text, 'policy', 'new\nlines')).toBe(
      `intro\n${start}\nnew\nlines\n${end}\noutro\n`,
    );
  });

  it('is idempotent', () => {
    const once = upsertBlock('# Theirs\n', 'policy', 'Body');
    expect(upsertBlock(once, 'policy', 'Body')).toBe(once);
  });

  it('keeps CRLF files CRLF and reads their body as LF', () => {
    const crlf = 'a\r\nb\r\n';
    const result = upsertBlock(crlf, 'policy', 'x\ny');
    expect(result).toBe(`${start}\r\nx\r\ny\r\n${end}\r\n\r\na\r\nb\r\n`);
    expect(result.replace(/\r\n/g, '')).not.toContain('\n');
    const found = findBlock(result, 'policy');
    expect(found).toMatchObject({ kind: 'found', body: 'x\ny' });
  });

  it('ignores blank lines around the body when comparing', () => {
    const a = findBlock(`${start}\n\nBody\n\n\n${end}`, 'policy');
    expect(a).toMatchObject({ kind: 'found', body: 'Body' });
  });

  it.each([
    ['a start without an end', `${start}\nx\n`],
    ['an end without a start', `x\n${end}\n`],
    ['two blocks', `${start}\na\n${end}\n${start}\nb\n${end}\n`],
    ['the end before the start', `${end}\nx\n${start}\n`],
  ])('treats %s as malformed and refuses to write', (_case, text) => {
    expect(findBlock(text, 'policy').kind).toBe('malformed');
    expect(() => upsertBlock(text, 'policy', 'Body')).toThrow();
  });

  it('does not confuse blocks with other ids', () => {
    const text = `${blockMarkers('other').start}\nx\n${blockMarkers('other').end}\n`;
    expect(findBlock(text, 'policy').kind).toBe('absent');
  });
});
