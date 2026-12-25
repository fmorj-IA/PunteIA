#!/usr/bin/env node
/**
 * Script único de verificación automática para PunteIA.
 * Ejecutar SIEMPRE antes de cualquier revisión por IA o cierre de hito:
 *   node scripts/verify.mjs
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, extname } from 'node:path';

const ROOT = process.cwd();
const IGNORED_DIRS = new Set(['.git', 'node_modules', '.next', 'dist', 'build', 'coverage']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.sql']);
const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /sk-[A-Za-z0-9]{20,}/,
  /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/,
];

let failed = false;

function logStep(title) {
  console.log(`\n==> ${title}`);
}

function runCmd(cmd) {
  try {
    execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
    return true;
  } catch {
    failed = true;
    return false;
  }
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

logStep('1. Higiene de archivos y control de secretos');
const requiredDocs = ['AGENTS.md', 'ANTIGRAVITY_RULES.md', 'PROJECT_SPEC.md', 'MAP.md', 'HANDOFF.md'];
for (const doc of requiredDocs) {
  if (!existsSync(join(ROOT, doc))) {
    console.error(`ERROR: Falta archivo de control obligatorio: ${doc}`);
    failed = true;
  }
}

const handoffLines = readFileSync(join(ROOT, 'HANDOFF.md'), 'utf8').trimEnd().split('\n').length;
if (handoffLines > 20) {
  console.error(`ERROR: HANDOFF.md tiene ${handoffLines} líneas (máximo 20).`);
  failed = true;
}

const allFiles = walk(ROOT);
const oversized = [];
for (const file of allFiles) {
  const rel = file.slice(ROOT.length + 1);
  if (rel === 'scripts/verify.mjs' || rel.endsWith('.env.example')) continue;
  const ext = extname(file);
  if (!CODE_EXTS.has(ext) && !rel.endsWith('.md') && !rel.endsWith('.toml')) continue;

  const content = readFileSync(file, 'utf8');
  for (const re of SECRET_PATTERNS) {
    if (re.test(content)) {
      console.error(`ERROR: Posible secreto hardcodeado en ${rel}`);
      failed = true;
    }
  }
  if (CODE_EXTS.has(ext) && rel.startsWith('src/')) {
    const lineCount = content.split('\n').length;
    if (lineCount > 250) oversized.push(`${rel} (${lineCount} líneas)`);
  }
}
if (oversized.length > 0) {
  console.warn(`AVISO (>250 líneas): ${oversized.join(', ')}`);
}
if (!failed) console.log('OK: Higiene, documentos de control y escaneo de secretos en verde.');

const pkgPath = join(ROOT, 'package.json');
if (!existsSync(pkgPath)) {
  logStep('2. Proyecto Node/Next.js');
  console.log('INFO: package.json aún no existe (pre-Hito 1). Se omiten tsc/lint/test/build.');
} else {
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const scripts = pkg.scripts || {};

  if (existsSync(join(ROOT, 'tsconfig.json'))) {
    logStep('2. TypeScript (npx tsc --noEmit)');
    runCmd('npx tsc --noEmit');
  }
  if (scripts.lint) {
    logStep('3. Linter (npm run lint)');
    runCmd('npm run lint');
  }
  if (scripts.test) {
    logStep('4. Tests (npm test)');
    runCmd('npm test');
  }
  if (scripts.build) {
    logStep('5. Build (npm run build)');
    runCmd('npm run build');
  }
}

console.log(failed ? '\nRESULTADO: FAIL' : '\nRESULTADO: PASS');
process.exit(failed ? 1 : 0);
