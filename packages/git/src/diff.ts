import { execFileSync } from 'node:child_process';
import { unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { execGit, execGitLarge, execGitLines, execGitWithStdin } from './exec.js';
import { getRepoRoot } from './repo.js';

export function getDiff(args: string[] = []): string {
  return execGitLarge(['diff', ...args]);
}

export function getUntrackedFiles(): string[] {
  return execGitLines(['ls-files', '--others', '--exclude-standard']);
}

export function getUntrackedDiff(files: string[]): string {
  const diffs: string[] = [];

  for (const file of files) {
    try {
      execFileSync(
        'git',
        ['diff', '--no-index', '--', '/dev/null', file],
        { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 50 * 1024 * 1024 },
      );
    } catch (err: unknown) {
      const error = err as { stdout?: string; status?: number };
      if (error.status === 1 && error.stdout) {
        diffs.push(error.stdout);
      }
    }
  }

  return diffs.join('\n');
}

export type RefDiffArgs = { type: 'args'; args: string[]; includeUntracked: boolean };

export function resolveDiffArgs(ref: string): RefDiffArgs {
  switch (ref) {
    case 'staged':
      return { type: 'args', args: ['--staged'], includeUntracked: false };
    case 'unstaged':
      return { type: 'args', args: [], includeUntracked: false };
    case '.':
    case 'work':
      return { type: 'args', args: ['HEAD'], includeUntracked: true };
    default:
      return { type: 'args', args: [normalizeRef(ref)], includeUntracked: true };
  }
}

export function resolveRef(ref: string, extraArgs: string[] = []): string {
  const resolved = resolveDiffArgs(ref);

  let raw = getDiff([...resolved.args, ...extraArgs]);
  if (resolved.includeUntracked) {
    const untrackedFiles = getUntrackedFiles();
    if (untrackedFiles.length > 0) {
      raw += '\n' + getUntrackedDiff(untrackedFiles);
    }
  }
  return raw;
}

export function getDiffFiles(ref: string): string[] {
  const resolved = resolveDiffArgs(ref);

  const tracked = execGitLines(['diff', '--name-only', ...resolved.args]);
  if (resolved.includeUntracked) {
    const untracked = getUntrackedFiles();
    return [...new Set([...tracked, ...untracked])];
  }
  return tracked;
}

export function getDiffStat(args: string[] = []): string {
  try {
    return execGitLarge(['diff', '--stat', ...args]);
  } catch {
    return '';
  }
}

export function getDiffStatForRef(ref: string): string {
  const resolved = resolveDiffArgs(ref);

  let stat = getDiffStat(resolved.args);
  if (resolved.includeUntracked) {
    stat += '\n' + getUntrackedFiles().join('\n');
  }
  return stat;
}

function assertInsideRepo(relPath: string): string {
  const root = getRepoRoot();
  const abs = resolve(root, relPath);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  if (abs !== root && !abs.startsWith(rootWithSep)) {
    throw new Error(`Path escapes repository root: ${relPath}`);
  }
  return abs;
}

export function revertFile(filePath: string, isUntracked: boolean): void {
  const abs = assertInsideRepo(filePath);
  if (isUntracked) {
    unlinkSync(abs);
  } else {
    execGit(['checkout', 'HEAD', '--', filePath]);
  }
}

export function revertHunk(patch: string): void {
  execGitWithStdin(['apply', '--reverse', '--unidiff-zero'], patch);
}

// Validate a ref-like string contains no shell metacharacters or whitespace.
// Even with execFile (no shell), this guards against odd inputs reaching git.
const REF_PATTERN = /^[A-Za-z0-9_./@^~+={}:-]+$/;

function assertSafeRefComponent(ref: string): void {
  if (!REF_PATTERN.test(ref)) {
    throw new Error(`Unsafe ref string: ${ref}`);
  }
}

export function getMergeBase(a: string, b: string): string {
  assertSafeRefComponent(a);
  assertSafeRefComponent(b);
  return execGit(['merge-base', a, b]);
}

export function normalizeRef(ref: string): string {
  if (ref.includes('...')) {
    return ref;
  }
  const idx = ref.indexOf('..');
  if (idx !== -1) {
    const left = ref.slice(0, idx);
    const right = ref.slice(idx + 2);
    const base = getMergeBase(left, right);
    return `${base}..${right}`;
  }
  return getMergeBase(ref, 'HEAD');
}

export const WORKING_TREE_REFS = new Set(['work', '.', 'staged', 'unstaged']);

export function resolveBaseRef(ref: string): string {
  if (WORKING_TREE_REFS.has(ref)) {
    return 'HEAD';
  }

  const threeDotsIdx = ref.indexOf('...');
  if (threeDotsIdx !== -1) {
    const left = ref.slice(0, threeDotsIdx);
    const right = ref.slice(threeDotsIdx + 3);
    return getMergeBase(left, right);
  }

  const twoDotsIdx = ref.indexOf('..');
  if (twoDotsIdx !== -1) {
    const left = ref.slice(0, twoDotsIdx);
    const right = ref.slice(twoDotsIdx + 2);
    return getMergeBase(left, right);
  }

  return getMergeBase(ref, 'HEAD');
}

export function getFileContent(path: string, ref = 'HEAD'): string {
  assertSafeRefComponent(ref);
  return execGit(['show', `${ref}:${path}`]);
}

export function getFileLineCount(path: string, ref = 'HEAD'): number | null {
  try {
    assertSafeRefComponent(ref);
    const content = execGit(['show', `${ref}:${path}`]);
    return content.split('\n').length;
  } catch {
    return null;
  }
}
