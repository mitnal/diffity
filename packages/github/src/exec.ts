import { execFileSync, type StdioOptions } from 'node:child_process';

const STDIO: StdioOptions = ['pipe', 'pipe', 'pipe'];
const MAX_BUFFER = 10 * 1024 * 1024;

export function runFile(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, {
    encoding: 'utf-8',
    stdio: STDIO,
    maxBuffer: MAX_BUFFER,
  }).trim();
}

export function runFileJson<T>(cmd: string, args: string[]): T | null {
  try {
    const raw = runFile(cmd, args);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function runFileSilent(cmd: string, args: string[]): boolean {
  try {
    execFileSync(cmd, args, { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

export function runFileWithStdin(cmd: string, args: string[], input: string): string {
  return execFileSync(cmd, args, {
    encoding: 'utf-8',
    stdio: STDIO,
    input,
    maxBuffer: MAX_BUFFER,
  });
}
