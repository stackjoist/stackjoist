/**
 * Splits the owner's policy into a short core for AGENTS.md and a reference file (ADR-022).
 * Codex loads at most 32 KiB of AGENTS.md text and Antigravity cuts each file at 24,000 bytes,
 * so the whole policy (about 33 KB) would be truncated. Both parts are verbatim slices of the
 * one source; `joinPolicy` turns them back into it.
 */

/** Where the reference sections are installed, relative to the project root. */
export const REFERENCE_PATH = 'docs/ai/policy-reference.md';
/** Policy sections moved out of AGENTS.md: design, documentation, stacks, testing, SEO, operations. */
export const REFERENCE_SECTIONS: readonly number[] = [3, 4, 7, 8, 9, 11];

const SECTION = /^## (\d+)\. .*$/gm;
const toLf = (text: string): string => text.replace(/\r\n/g, '\n');
const REFERENCE_HEADER =
  '# AI Development Operating System: reference sections\n\n' +
  'These sections are part of the policy in [AGENTS.md](../../AGENTS.md). They live here so that ' +
  'AGENTS.md stays within what coding agents load; the numbers match AGENTS.md. ' +
  'Managed by StackJoist.\n\n';

function pointer(heading: string): string {
  return (
    `${heading}\n\n` +
    `This section is in [${REFERENCE_PATH}](${REFERENCE_PATH}). ` +
    'It is part of this policy: read it before work in this area.\n\n---\n\n'
  );
}

interface Section {
  number: number;
  heading: string;
  text: string;
}

/** The text before the first numbered section, and the numbered sections in order. */
function sections(policy: string): { preamble: string; sections: Section[] } {
  const text = toLf(policy);
  const starts = [...text.matchAll(SECTION)];
  const first = starts[0]?.index ?? text.length;
  return {
    preamble: text.slice(0, first),
    sections: starts.map((match, i) => ({
      number: Number(match[1]),
      heading: match[0],
      text: text.slice(match.index, starts[i + 1]?.index ?? text.length),
    })),
  };
}

export interface PolicySplit {
  /** AGENTS.md block body: preamble, core sections, and a pointer for each moved section. */
  core: string;
  /** Content of REFERENCE_PATH: a short header and the moved sections, verbatim. */
  reference: string;
}

export function splitPolicy(policy: string): PolicySplit {
  const parsed = sections(policy);
  const missing = REFERENCE_SECTIONS.filter((n) => !parsed.sections.some((s) => s.number === n));
  if (missing.length) {
    throw new Error(`The policy has no section ${missing.join(', ')} to move (ADR-022).`);
  }
  let core = parsed.preamble;
  let reference = REFERENCE_HEADER;
  for (const section of parsed.sections) {
    if (REFERENCE_SECTIONS.includes(section.number)) {
      core += pointer(section.heading);
      reference += section.text;
    } else {
      core += section.text;
    }
  }
  return { core, reference };
}

/** Problems with an installed reference file: every moved section must be there. */
export function validateReference(text: string): string[] {
  const present = new Set(sections(text).sections.map((s) => s.number));
  return REFERENCE_SECTIONS.filter((n) => !present.has(n)).map(
    (n) => `${REFERENCE_PATH} is missing section ${n}`,
  );
}

/** Inverse of `splitPolicy` (LF line endings): proves the split loses nothing. */
export function joinPolicy({ core, reference }: PolicySplit): string {
  const moved = new Map(
    sections(reference.slice(REFERENCE_HEADER.length)).sections.map((s) => [s.number, s.text]),
  );
  const parsed = sections(core);
  return (
    parsed.preamble +
    parsed.sections
      .map((s) => (REFERENCE_SECTIONS.includes(s.number) ? (moved.get(s.number) ?? '') : s.text))
      .join('')
  );
}
