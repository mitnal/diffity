import { runFile } from './exec.js';

const PR_URL_REGEX = /(?:https?:\/\/)?github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/;

export function isGitHubPrUrl(value: string): boolean {
  return PR_URL_REGEX.test(value);
}

export function parseGitHubPrUrl(url: string): { owner: string; repo: string; number: number } | null {
  const match = url.match(PR_URL_REGEX);
  if (!match) {
    return null;
  }

  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/, ''),
    number: parseInt(match[3], 10),
  };
}

function assertPrNumber(prNumber: number): void {
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    throw new Error(`Invalid PR number: ${prNumber}`);
  }
}

export function checkoutPr(prNumber: number): void {
  assertPrNumber(prNumber);
  runFile('gh', ['pr', 'checkout', String(prNumber)]);
}

export function getPrBaseRef(prNumber: number): string {
  assertPrNumber(prNumber);
  return runFile('gh', [
    'pr',
    'view',
    String(prNumber),
    '--json',
    'baseRefName',
    '--jq',
    '.baseRefName',
  ]);
}
