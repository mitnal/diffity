import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { execGit } from './exec.js';
import { WORKING_TREE_REFS } from './diff.js';
import type { RepoInfo } from './types.js';

export function isGitRepo(): boolean {
  try {
    execGit(['rev-parse', '--is-inside-work-tree']);
    return true;
  } catch {
    return false;
  }
}

export function getRepoRoot(): string {
  return execGit(['rev-parse', '--show-toplevel']);
}

export function getRepoName(): string {
  const root = getRepoRoot();
  return root.split('/').pop() || root;
}

export function getCurrentBranch(): string {
  try {
    return execGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  } catch {
    return 'HEAD';
  }
}

export function getRepoInfo(): RepoInfo {
  return {
    name: getRepoName(),
    branch: getCurrentBranch(),
    root: getRepoRoot(),
  };
}

export function getHeadHash(): string {
  return execGit(['rev-parse', 'HEAD']);
}

export function getDiffityDirPath(): string {
  const repoRoot = getRepoRoot();
  const hash = createHash('sha256').update(repoRoot).digest('hex').slice(0, 12);
  return join(homedir(), '.diffity', hash);
}

export function getDiffityDir(): string {
  const dir = getDiffityDirPath();
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function isValidGitRef(ref: string): boolean {
  if (ref.includes('...')) {
    const parts = ref.split('...');
    return parts.every((p) => isValidGitRef(p));
  }

  if (ref.includes('..')) {
    const parts = ref.split('..');
    return parts.every((p) => isValidGitRef(p));
  }

  try {
    execGit(['rev-parse', '--verify', ref]);
    return true;
  } catch {
    return false;
  }
}

export interface RefCapabilities {
  reviews: boolean;
  revert: boolean;
  staleness: boolean;
}

export function getRefCapabilities(ref?: string): RefCapabilities {
  if (!ref) {
    return { reviews: true, revert: false, staleness: false };
  }
  const isWorkingTree = WORKING_TREE_REFS.has(ref);
  return {
    reviews: true,
    revert: isWorkingTree,
    staleness: true,
  };
}
