import { execGit } from './exec.js';
import type { Commit } from './types.js';

interface CommitQuery {
  count: number;
  skip?: number;
  search?: string;
}

export function getRecentCommits(query: CommitQuery): Commit[] {
  const count = Number.isInteger(query.count) && query.count > 0 ? query.count : 10;
  const skip = Number.isInteger(query.skip) && query.skip! >= 0 ? query.skip! : 0;
  const search = query.search;

  const args = [
    'log',
    `-n${count}`,
    `--skip=${skip}`,
    '--format=%H|%h|%s|%cr',
  ];
  if (search) {
    args.push(`--grep=${search}`, '-i');
  }

  const output = execGit(args);

  if (!output) {
    return [];
  }

  return output.split('\n').map((line) => {
    const [hash, shortHash, message, relativeDate] = line.split('|');
    return { hash, shortHash, message, relativeDate };
  });
}
