import {
  execFileSync,
  type StdioOptions,
} from 'node:child_process';

const STDIO: StdioOptions = ['pipe', 'pipe', 'pipe'];
const MAX_BUFFER = 50 * 1024 * 1024;

export function execGit(args: string[]): string {
  return execFileSync('git', args, {
    encoding: 'utf-8',
    stdio: STDIO,
  }).trim();
}

export function execGitLarge(args: string[]): string {
  return execFileSync('git', args, {
    encoding: 'utf-8',
    stdio: STDIO,
    maxBuffer: MAX_BUFFER,
  });
}

export function execGitLines(args: string[]): string[] {
  const output = execGit(args);
  if (!output) {
    return [];
  }
  return output.split('\n');
}

export function execGitWithStdin(args: string[], input: string): string {
  return execFileSync('git', args, {
    encoding: 'utf-8',
    stdio: STDIO,
    input,
    maxBuffer: MAX_BUFFER,
  });
}
