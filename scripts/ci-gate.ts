import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const IGNORE_DIRS = new Set(['node_modules', '.next', '.git', 'uploads']);
const PROHIBITED_EXTS = new Set(['.js', '.jsx', '.mjs', '.cjs']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.css']);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function fail(message: string): never {
  console.error(`\n[CI GATE FAILED] ${message}`);
  process.exit(1);
}

function runStep(label: string, command: string) {
  console.log(`\n==> ${label}: ${command}`);
  const result = spawnSync(command, {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });
  if (result.status !== 0) {
    fail(`Step "${label}" exited with status ${result.status ?? 1}.`);
  }
}

console.log('==> Checking repository hygiene & strict structure');
const allFiles = walk(root);

const prohibitedJsFiles = allFiles.filter((file) =>
  PROHIBITED_EXTS.has(path.extname(file))
);
if (prohibitedJsFiles.length > 0) {
  fail(
    `Prohibited JS files found:\n${prohibitedJsFiles.map((f) => path.relative(root, f)).join('\n')}`
  );
}

for (const forbiddenPath of [
  'supabase/migrations',
  'backend',
  'frontend',
  'middleware.ts',
  'src/middleware.ts',
]) {
  if (fs.existsSync(path.join(root, forbiddenPath))) {
    fail(`Forbidden legacy path exists: ${forbiddenPath}`);
  }
}

for (const requiredSql of ['supabase/schema.sql', 'supabase/seed.sql']) {
  if (!fs.existsSync(path.join(root, requiredSql))) {
    fail(`Required canonical SQL file missing: ${requiredSql}`);
  }
}

try {
  const tracked = execSync('git ls-files', { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const trackedEnv = tracked.filter((f) => /^\.env(\.local|\..+\.local)?$/.test(path.basename(f)));
  if (trackedEnv.length > 0) {
    fail(`Secret/env files tracked in git: ${trackedEnv.join(', ')}`);
  }
} catch {
}

const anyPattern = new RegExp('(:\\s*\\bany\\b|<\\bany\\b>|\\bas\\s+any\\b|\\bany\\[\\])');
const anyHits: string[] = [];
const commentHits: string[] = [];

for (const full of allFiles) {
  const rel = path.relative(root, full);
  if (!rel.startsWith('src/') && rel !== 'eslint.config.ts' && rel !== 'postcss.config.ts' && !rel.startsWith('scripts/')) {
    continue;
  }
  const ext = path.extname(full);
  if (!CODE_EXTS.has(ext)) continue;

  const lines = fs.readFileSync(full, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (rel !== 'scripts/ci-gate.ts' && anyPattern.test(line)) {
      anyHits.push(`${rel}:${idx + 1}: ${trimmed}`);
    }
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('{/*') ||
      /^\s*\/\*(?!\*\/)/.test(line)
    ) {
      commentHits.push(`${rel}:${idx + 1}: ${trimmed}`);
    }
  });
}

if (anyHits.length > 0) {
  fail(`Disallowed explicit "any" types found:\n${anyHits.join('\n')}`);
}
if (commentHits.length > 0) {
  fail(`Comments found in source files (zero-comments policy):\n${commentHits.join('\n')}`);
}

runStep('TypeScript strict check', 'npm run typecheck');
runStep('ESLint strict check (0 warnings allowed)', 'npm run lint');
runStep('Unit & route integration tests', 'npm test');
runStep('Next.js production build', 'npm run build');

console.log('\n[CI GATE PASSED] All strict checks are 100% green.');
