import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execa } from 'execa';
import { describe, expect, it } from 'vitest';
import { tempDir } from '../helpers.js';

// Runs the real release gate against a temp project, always offline (no git remote or npm).
const script = fileURLToPath(new URL('../../scripts/release-check.mjs', import.meta.url));

const CHANGELOG = `# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [0.1.0] - 2026-12-13

### Added

- First release.

## [0.0.1] - 2026-01-01

### Added

- Old entry.

[unreleased]: https://example.com/compare/v0.1.0...HEAD
[0.1.0]: https://example.com/releases/tag/v0.1.0
`;

async function project(version: string, changelog: string | null = CHANGELOG) {
  const root = await tempDir();
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'x', version }));
  if (changelog !== null) await writeFile(path.join(root, 'CHANGELOG.md'), changelog);
  return root;
}

async function run(args: string[]) {
  const r = await execa(process.execPath, [script, ...args], { reject: false });
  return { exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr };
}

const fails = (stdout: string) => stdout.split(/\r?\n/).filter((l) => l.startsWith('FAIL'));

describe('release-check', () => {
  it('passes for a ready release and writes the notes', async () => {
    const root = await project('0.1.0');
    const notes = path.join(root, 'notes.md');
    const r = await run(['0.1.0', '--root', root, '--offline', '--notes-out', notes]);
    expect(fails(r.stdout)).toEqual([]);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SKIP  remote tag and npm registry checks (--offline)');
    expect(await readFile(notes, 'utf8')).toBe('### Added\n\n- First release.\n');
  });

  it('accepts a prerelease and the last section without footer links', async () => {
    const root = await project('1.0.0-beta.1', CHANGELOG.replace('[0.0.1]', '[1.0.0-beta.1]'));
    const notes = path.join(root, 'notes.md');
    const r = await run(['1.0.0-beta.1', '--root', root, '--offline', '--notes-out', notes]);
    expect(fails(r.stdout)).toEqual([]);
    expect(r.exitCode).toBe(0);
    expect(await readFile(notes, 'utf8')).toBe('### Added\n\n- Old entry.\n');
  });

  it('fails when package.json has another version', async () => {
    const root = await project('0.2.0');
    const r = await run(['0.1.0', '--root', root, '--offline']);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toEqual(['FAIL  package.json version (0.2.0) equals 0.1.0']);
  });

  it('rejects 0.0.0', async () => {
    const root = await project('0.0.0', CHANGELOG.replace('[0.1.0]', '[0.0.0]'));
    const r = await run(['0.0.0', '--root', root, '--offline']);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toEqual(['FAIL  0.0.0 is not 0.0.0']);
  });

  it.each(['1.0', 'v1.0.0', '01.0.0', '1.0.0+build.1', '1.0.0-', 'latest'])(
    'rejects invalid semver %s',
    async (version) => {
      const root = await project(version);
      const r = await run([version, '--root', root, '--offline']);
      expect(r.exitCode).toBe(1);
      expect(fails(r.stdout)).toContain(
        `FAIL  ${version} is a valid semver version (x.y.z[-prerelease])`,
      );
    },
  );

  it('fails when the changelog has no section for the version', async () => {
    const root = await project('0.3.0');
    const notes = path.join(root, 'notes.md');
    const r = await run(['0.3.0', '--root', root, '--offline', '--notes-out', notes]);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toEqual([
      'FAIL  CHANGELOG.md has a "## [0.3.0] - YYYY-MM-DD" section',
      `FAIL  release notes written to ${notes} (no changelog section to write)`,
    ]);
    await expect(readFile(notes, 'utf8')).rejects.toThrow();
  });

  it('fails when the section has no date', async () => {
    const root = await project('0.1.0', CHANGELOG.replace('[0.1.0] - 2026-12-13', '[0.1.0]'));
    const r = await run(['0.1.0', '--root', root, '--offline']);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toEqual(['FAIL  CHANGELOG.md has a "## [0.1.0] - YYYY-MM-DD" section']);
  });

  it('fails when CHANGELOG.md is missing', async () => {
    const root = await project('0.1.0', null);
    const r = await run(['0.1.0', '--root', root, '--offline']);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toHaveLength(1);
    expect(fails(r.stdout)[0]).toMatch(/^FAIL {2}CHANGELOG\.md is readable/);
  });

  it('fails when the section is empty', async () => {
    const empty = CHANGELOG.replace('### Added\n\n- First release.\n', '\n');
    const root = await project('0.1.0', empty);
    const r = await run(['0.1.0', '--root', root, '--offline']);
    expect(r.exitCode).toBe(1);
    expect(fails(r.stdout)).toEqual(['FAIL  CHANGELOG.md section for 0.1.0 is not empty']);
  });

  it('works with CRLF line endings', async () => {
    const root = await project('0.1.0', CHANGELOG.replace(/\n/g, '\r\n'));
    const r = await run(['0.1.0', '--root', root, '--offline']);
    expect(fails(r.stdout)).toEqual([]);
    expect(r.exitCode).toBe(0);
  });

  it.each([[[]], [['--offline']], [['0.1.0', '--root']], [['0.1.0', '--bogus']], [['1', '2']]])(
    'exits 2 on bad usage %j',
    async (args) => {
      const r = await run(args);
      expect(r.exitCode).toBe(2);
      expect(r.stderr).toContain('Usage: node scripts/release-check.mjs');
    },
  );
});
