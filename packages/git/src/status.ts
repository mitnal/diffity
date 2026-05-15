import { execGit, execGitLines } from './exec.js';

export function getStagedFiles(): string[] {
  return execGitLines(['diff', '--staged', '--name-only']);
}

export function getUnstagedFiles(): string[] {
  return execGitLines(['diff', '--name-only']);
}

export function isDirty(): boolean {
  return execGit(['status', '--porcelain']).length > 0;
}
