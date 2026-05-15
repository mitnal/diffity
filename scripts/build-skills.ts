import { createHash } from 'crypto';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readSkills, renderSkill, writeFile, cleanDir } from './lib/utils.js';
import { claudeCode } from './lib/transformers/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const sourceDir = join(rootDir, 'packages', 'skills');
const outputDir = join(rootDir, 'skills');
const homeDir = process.env.HOME || process.env.USERPROFILE || '';
const globalClaudeSkillsDir = join(homeDir, '.claude', 'skills');
const DEV_PREFIX = 'diffity-dev-';

// Build the dist for the diffity repo (own output dir — safe to wipe).
const skills = readSkills(sourceDir);
console.log(`Found ${skills.length} skills`);

cleanDir(outputDir);
const renderedSkills: string[] = [];
for (const skill of skills) {
  const content = renderSkill(skill, { binary: 'diffity' });
  writeFile(join(outputDir, skill.name, 'SKILL.md'), content);
  renderedSkills.push(content);
}
console.log(`Built ${skills.length} skills to skills/`);

const skillsHash = createHash('sha256').update(renderedSkills.sort().join('')).digest('hex').slice(0, 12);
writeFile(
  join(rootDir, 'packages', 'cli', 'src', 'generated', 'skills-hash.ts'),
  `export const SKILLS_HASH = '${skillsHash}';\n`,
);
console.log(`Skills hash: ${skillsHash}`);

// Sync dev skills into ~/.claude/skills/ only if the user opted in.
// Previously this wiped the entire directory unconditionally, destroying
// any unrelated skills the user had installed.
const shouldLinkDevSkills = process.env.DIFFITY_LINK_DEV_SKILLS === '1';

if (shouldLinkDevSkills) {
  if (!existsSync(globalClaudeSkillsDir)) {
    mkdirSync(globalClaudeSkillsDir, { recursive: true });
  }
  // Only remove diffity-dev-* directories — never touch other skills.
  for (const entry of readdirSync(globalClaudeSkillsDir, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name.startsWith(DEV_PREFIX)) {
      rmSync(join(globalClaudeSkillsDir, entry.name), { recursive: true, force: true });
    }
  }
  for (const skill of skills) {
    claudeCode(skill, homeDir, { binary: 'diffity-dev', namePrefix: 'diffity-dev', slashPrefix: '/diffity-dev-', installHint: 'run `npm run dev` from the diffity repo root to link the CLI' });
  }
  console.log(`Synced ${skills.length} dev skills to ~/.claude/skills/ (diffity-dev-* only)`);
} else {
  console.log('Skipping ~/.claude/skills/ sync (set DIFFITY_LINK_DEV_SKILLS=1 to enable).');
}
