#!/usr/bin/env node

import { execSync } from 'child_process';
import { dirname, resolve, join } from 'path';
import { existsSync, readdirSync, rmSync } from 'fs';
import { fileURLToPath } from 'url';
import concurrently from 'concurrently';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

execSync('tsx scripts/link-dev.ts && npm run build:skills', {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, DIFFITY_LINK_DEV_SKILLS: '1' },
});

const homeDir = process.env.HOME || process.env.USERPROFILE || '';
const globalClaudeSkillsDir = join(homeDir, '.claude', 'skills');
const DEV_PREFIX = 'diffity-dev-';

function cleanupDevSkills() {
  // Only remove diffity-dev-* directories. Previously this wiped the whole
  // ~/.claude/skills/ directory, deleting unrelated user-installed skills.
  if (!existsSync(globalClaudeSkillsDir)) return;
  try {
    let removed = 0;
    for (const entry of readdirSync(globalClaudeSkillsDir, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith(DEV_PREFIX)) {
        rmSync(join(globalClaudeSkillsDir, entry.name), { recursive: true, force: true });
        removed++;
      }
    }
    if (removed > 0) console.log(`Cleaned up ${removed} dev skill(s)`);
  } catch {}
}

process.on('SIGINT', () => {
  cleanupDevSkills();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanupDevSkills();
  process.exit(0);
});

concurrently(
  [
    { command: 'npm run dev -w @diffity/parser', name: 'parser' },
    { command: 'npm run dev -w @diffity/git', name: 'git' },
    { command: 'npm run dev -w @diffity/github', name: 'github' },
    { command: 'npm run dev:watch -w diffity', name: 'cli' },
    // `vite build --watch` instead of `vite dev` so the output lands in dist/ui
    // where the CLI server can serve it. `vite dev` only serves from memory.
    { command: 'npx -w @diffity/ui vite build --watch', name: 'ui' },
    {
      command: 'tsx --watch-path=packages/skills scripts/build-skills.ts',
      name: 'skills',
    },
  ],
  {
    prefixColors: ['blue', 'green', 'yellow', 'magenta', 'cyan'],
  }
).result.finally(() => {
  cleanupDevSkills();
});
