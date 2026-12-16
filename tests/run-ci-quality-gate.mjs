import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_LINES_ALLOWED = 499;
const TARGET_DIRS = ['backend/src', 'frontend/src', 'tests'];
const SECRET_PATTERNS = [
  /sk-[a-zA-Z0-9]{10,}-[a-zA-Z0-9-]{6,}/,
  /AIzaSy[0-9A-Za-z_-]{33}/,
  /ghp_[0-9A-Za-z]{30,}/,
];

function walkFiles(dirPath, acc = []) {
  if (!fs.existsSync(dirPath)) return acc;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, acc);
    } else if (entry.isFile()) {
      acc.push(full);
    }
  }
  return acc;
}

function main() {
  console.log('=== PACTVAULT SENIOR CODE QUALITY & SECURITY GATE ===');

  const requiredTemplates = [
    '.gitignore',
    'backend/.env.example',
    'frontend/.env.example',
    'backend/database/mysql_schema.sql',
  ];
  for (const rel of requiredTemplates) {
    if (!fs.existsSync(path.join(ROOT_DIR, rel))) {
      console.error(`[FAIL] Missing required repository file: ${rel}`);
      process.exit(1);
    }
  }
  console.log(`[PASS] Verified ${requiredTemplates.length} required configuration templates.`);

  let totalFiles = 0;
  let maxObserved = 0;
  let maxObservedFile = '';
  const violations = [];

  for (const relDir of TARGET_DIRS) {
    const files = walkFiles(path.join(ROOT_DIR, relDir));
    for (const fullPath of files) {
      totalFiles += 1;
      const relPath = path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/');
      const content = fs.readFileSync(fullPath, 'utf8');
      const lineCount = content.split(/\r?\n/).length;

      if (lineCount > maxObserved) {
        maxObserved = lineCount;
        maxObservedFile = relPath;
      }
      if (lineCount > MAX_LINES_ALLOWED) {
        violations.push(`${relPath} exceeds 500-line ceiling (${lineCount} lines)`);
      }

      for (const secretRe of SECRET_PATTERNS) {
        if (secretRe.test(content)) {
          violations.push(`Hardcoded secret token detected in ${relPath}`);
        }
      }
    }
  }

  // Also scan root & docs markdown files for accidental secret leaks
  const docFiles = [
    ...walkFiles(path.join(ROOT_DIR, 'docs')),
    path.join(ROOT_DIR, 'README.md'),
    path.join(ROOT_DIR, 'PACTVAULT-DOCUMENTATION.md'),
  ].filter((f) => fs.existsSync(f));

  for (const docPath of docFiles) {
    const content = fs.readFileSync(docPath, 'utf8');
    const relPath = path.relative(ROOT_DIR, docPath).replace(/\\/g, '/');
    for (const secretRe of SECRET_PATTERNS) {
      if (secretRe.test(content)) {
        violations.push(`Hardcoded secret token detected in doc ${relPath}`);
      }
    }
  }

  if (violations.length > 0) {
    console.error('\n[QUALITY GATE FAILED]:');
    for (const v of violations) console.error(` - ${v}`);
    process.exit(1);
  }

  console.log(
    `[PASS] Audited ${totalFiles} source & test files: 100% < 500 lines (largest: ${maxObservedFile} at ${maxObserved} lines).`,
  );
  console.log('[PASS] Secret scan clean: 0 leaked credentials.');
}

main();
