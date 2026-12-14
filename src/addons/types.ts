import type { CheckStatus } from '../core/output.js';
import type { ProjectInfo } from '../core/project.js';

/**
 * A file the add-on owns completely. StackJoist tracks its hash and replaces it on
 * update only while the user has not edited it.
 */
export interface ManagedFile {
  kind: 'managed';
  path: string;
  content: string;
}

/**
 * A change merged into a file the user owns (for example `.claude/settings.json`).
 * `edit` must be idempotent: applying it to its own output returns the same text.
 * It throws if the existing content cannot be merged safely.
 */
export interface MergedFile {
  kind: 'merge';
  path: string;
  description: string;
  edit(current: string | undefined): string;
}

/**
 * A marker-delimited block that StackJoist owns inside a file others also write to
 * (ADR-021). Only the block's body is hash-tracked; the rest of the file is never changed.
 * A missing block is inserted at the top of the file.
 */
export interface BlockFile {
  kind: 'block';
  path: string;
  /** Marker id: `<!-- BEGIN:stackjoist-<id> -->`. */
  id: string;
  content: string;
}

export type FileChange = ManagedFile | MergedFile | BlockFile;

export interface AddonContext {
  project: ProjectInfo;
  /** Targets chosen for an add-on with `targets` (for example coding agents); else empty. */
  targets: readonly string[];
  /** Locally installed pnpm version, when the project uses pnpm and pnpm is available. */
  pnpmVersion: string | undefined;
}

export interface AddonCheck {
  name: string;
  status: CheckStatus;
  detail?: string;
}

/** Variants an add-on can install side by side, such as one per coding agent. */
export interface AddonTargets {
  /** Name of the CLI option that picks them, without dashes (shown in help and errors). */
  option: string;
  choices: ReadonlyArray<{ id: string; label: string }>;
  /** Used with --yes when nothing was chosen before. */
  default: readonly string[];
}

export interface Addon {
  id: string;
  title: string;
  description: string;
  version: string;
  /** Returns a reason when the add-on cannot be applied to this project. */
  targets?: AddonTargets;
  incompatibility(ctx: AddonContext): string | undefined;
  changes(ctx: AddonContext): Promise<FileChange[]>;
  /** Checks run after applying, against the files on disk. */
  verify(root: string, targets: readonly string[]): Promise<AddonCheck[]>;
  limitations: readonly string[];
  nextSteps: readonly string[];
  /** Extra limitations and next steps shown only when that target was chosen. */
  targetNotes?: Readonly<
    Record<string, { limitations?: readonly string[]; nextSteps?: readonly string[] }>
  >;
}
