import { writeFileSync, readFileSync, chmodSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const binDir = join(rootDir, '.bin');
const cliEntry = join(rootDir, 'packages', 'cli', 'dist', 'index.js');
const watchDir = join(rootDir, 'packages', 'cli', 'dist');
const linkPath = join(binDir, 'diffity-dev');

if (!existsSync(cliEntry)) {
  console.log('CLI not built yet, building packages first...');
  execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });
}

mkdirSync(binDir, { recursive: true });

if (existsSync(linkPath)) {
  unlinkSync(linkPath);
}

const script = `#!/usr/bin/env bash
# Only use --watch for the server (no subcommand). One-off commands like "agent list" run and exit.
if [ $# -eq 0 ] || [ "$1" = "--no-open" ]; then
  exec node --watch-path="${watchDir}" "${cliEntry}" --no-open "$@"
else
  exec node "${cliEntry}" "$@"
fi
`;

writeFileSync(linkPath, script);
chmodSync(linkPath, 0o755);

const pathIncludes = process.env.PATH?.includes(binDir);
console.log(`Created diffity-dev (auto-restarts on changes)`);
if (!pathIncludes) {
  const profileName = process.env.SHELL?.includes('zsh') ? '.zshrc' : '.bashrc';
  const exportLine = `export PATH="${binDir}:$PATH"`;

  // Previously this silently appended to the user's shell profile.
  // Now we just print the line and let the user opt in.
  console.log(`\n.bin/ is not on your PATH. To use the diffity-dev command, add this`);
  console.log(`line to ~/${profileName} (or your shell's equivalent):`);
  console.log(`\n  ${exportLine}\n`);
  console.log(`Then run:  source ~/${profileName}`);
  console.log(`Or invoke directly:  ${linkPath} [args]`);
}
