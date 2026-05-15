import { runFile, runFileSilent } from './exec.js';
import type { GitHubRemote, GitHubDetails } from './types.js';

export function getRemote(): { owner: string; repo: string } | null {
  try {
    const url = runFile('git', ['remote', 'get-url', 'origin']);
    const match = url.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
    if (match) {
      return { owner: match[1], repo: match[2] };
    }
    return null;
  } catch {
    return null;
  }
}

export function isCliInstalled(): boolean {
  return runFileSilent('gh', ['--version']);
}

export function isAuthenticated(): boolean {
  return runFileSilent('gh', ['auth', 'status']);
}

export function detectRemote(): GitHubRemote | null {
  const remote = getRemote();
  if (!remote) {
    return null;
  }
  return remote;
}

export function fetchDetails(owner: string, repo: string): GitHubDetails | null {
  if (!isCliInstalled() || !isAuthenticated()) {
    return null;
  }

  const pr = getPr();
  if (!pr) {
    return null;
  }

  const commentCount = getReviewCommentCount(owner, repo, pr.number);

  return {
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.url,
    prCreatedAt: pr.createdAt,
    headSha: pr.headSha,
    commentCount,
  };
}

interface PrData {
  number: number;
  title: string;
  url: string;
  headSha: string;
  createdAt: string;
}

function getPr(): PrData | null {
  try {
    const json = runFile('gh', [
      'pr',
      'view',
      '--json',
      'number,title,url,headRefOid,createdAt',
    ]);
    const data = JSON.parse(json);
    if (data.number && data.url && data.headRefOid) {
      return {
        number: data.number,
        title: data.title,
        url: data.url,
        headSha: data.headRefOid,
        createdAt: data.createdAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function assertSafeOwnerRepo(owner: string, repo: string): void {
  const safe = /^[A-Za-z0-9_.-]+$/;
  if (!safe.test(owner) || !safe.test(repo)) {
    throw new Error(`Unsafe owner/repo: ${owner}/${repo}`);
  }
}

function getReviewCommentCount(owner: string, repo: string, prNumber: number): number {
  try {
    assertSafeOwnerRepo(owner, repo);
    if (!Number.isInteger(prNumber)) {
      return 0;
    }
    const raw = runFile('gh', [
      'api',
      `repos/${owner}/${repo}/pulls/${prNumber}/comments`,
      '--jq',
      'length',
    ]);
    return parseInt(raw, 10) || 0;
  } catch {
    return 0;
  }
}
