import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  joinPolicy,
  REFERENCE_PATH,
  REFERENCE_SECTIONS,
  splitPolicy,
  validateReference,
} from '../../src/addons/ai-workflows/policy.js';
import { validatePolicy } from '../../src/addons/ai-workflows/validate.js';
import { ASSETS_ROOT } from '../../src/core/assets.js';

const toLf = (text: string) => text.replace(/\r\n/g, '\n');
const source = async () => readFile(path.join(ASSETS_ROOT, 'ai', 'AGENTS.md'), 'utf8');

describe('policy split (ADR-022)', () => {
  it('loses nothing: joining the parts gives the owner policy back', async () => {
    const policy = await source();
    expect(joinPolicy(splitPolicy(policy))).toBe(toLf(policy));
  });

  it('keeps AGENTS.md well under what Codex (32 KiB) and Antigravity (24,000 bytes) load', async () => {
    const { core, reference } = splitPolicy(await source());
    // Room is left for framework blocks such as the Next.js agent rules (about 600 bytes).
    expect(Buffer.byteLength(core)).toBeLessThan(20_000);
    expect(Buffer.byteLength(reference)).toBeLessThan(24_000);
  });

  it('keeps the required policy text in AGENTS.md and every moved section in the reference', async () => {
    const { core, reference } = splitPolicy(await source());
    expect(validatePolicy(`${core}\n${reference}`)).toEqual([]);
    expect(validateReference(reference)).toEqual([]);
    for (const n of REFERENCE_SECTIONS) {
      const heading = new RegExp(
        `^## ${n}\\. .+\\n\\nThis section is in \\[${REFERENCE_PATH}\\]`,
        'm',
      );
      expect(core, `pointer for section ${n}`).toMatch(heading);
    }
  });

  it('moves only whole sections, in order, with their numbers', async () => {
    const { core, reference } = splitPolicy(await source());
    const numbers = (text: string) => [...text.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1]));
    expect(numbers(reference)).toEqual([...REFERENCE_SECTIONS]);
    expect(numbers(core)).toEqual([...Array(16).keys()]);
  });

  it('gives the same result for CRLF and LF sources', async () => {
    const policy = await source();
    expect(splitPolicy(policy)).toEqual(splitPolicy(toLf(policy).replace(/\n/g, '\r\n')));
    expect(splitPolicy(policy)).toEqual(splitPolicy(toLf(policy)));
  });

  it('refuses a policy that lacks a section it should move', () => {
    expect(() => splitPolicy('# Policy\n\n## 1. Only\n\ntext\n')).toThrow(
      /no section 3, 4, 7, 8, 9, 11/,
    );
  });

  it('reports a reference file with a missing section', async () => {
    const { reference } = splitPolicy(await source());
    const without8 = reference.replace(/^## 8\. .*$/m, '## Eight');
    expect(validateReference(without8)).toEqual([`${REFERENCE_PATH} is missing section 8`]);
  });
});
