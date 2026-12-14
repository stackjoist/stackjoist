// Skills shared by OpenAI Codex and Google Antigravity: both read .agents/skills/<name>/SKILL.md
// (official docs read 2026-12-14). Codex documents only `name` and `description` in the
// frontmatter, so Claude Code's own fields are dropped here (ADR-023).
import { parseFrontmatter } from './validate.js';

export const SHARED_SKILLS_DIR = '.agents/skills';

/**
 * Rewrites a SKILL.md for Codex and Antigravity. Returns the new SKILL.md and, for skills
 * Claude Code may only run when asked (`disable-model-invocation: true`), Codex's
 * `agents/openai.yaml` that turns off implicit invocation the same way.
 */
export function sharedSkill(markdown: string): { skill: string; openaiYaml?: string } {
  const { fields, body } = parseFrontmatter(markdown);
  const name = fields['name'];
  const description = fields['description'];
  if (!name || !description) throw new Error('skill needs name and description');
  // Claude Code substitutes $ARGUMENTS; the other agents do not.
  const text = body.replace(/\$ARGUMENTS/g, 'the task the user gave with this skill');
  // Keep the original name/description lines, quoting included.
  const header = markdown
    .split(/\r?\n/)
    .slice(1, markdown.split(/\r?\n/).indexOf('---', 1))
    .filter((line) => /^(name|description):/.test(line));
  const skill = `---\n${header.join('\n')}\n---\n${text}`;
  return fields['disable-model-invocation'] === 'true'
    ? {
        skill,
        openaiYaml:
          '# Installed by StackJoist (managed file). Codex: run this skill only when asked.\n' +
          'policy:\n  allow_implicit_invocation: false\n',
      }
    : { skill };
}
