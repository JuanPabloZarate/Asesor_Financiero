#!/usr/bin/env node
/**
 * Cross-platform release script:
 * 1. Verifies git repo & clean working tree
 * 2. Runs `npm run check` (typecheck, lint, build)
 * 3. Bumps version in package.json (and package-lock.json if present)
 * 4. Commits `chore(release): vX.Y.Z` and creates annotated tag `vX.Y.Z`
 * 5. Pushes with `--follow-tags` if confirmed (or prints the exact command)
 */

import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const VALID_BUMPS = new Set(['patch', 'minor', 'major']);

function printHelp() {
  console.log(`Uso: node scripts/release.mjs [patch|minor|major] [opciones]

Opciones:
  --dry-run       Muestra los pasos sin modificar archivos ni crear commits/tags
  --skip-checks   Omite 'npm run check' (no recomendado)
  --push          Hace push automatico si el remoto 'origin' existe
  -h, --help      Muestra esta ayuda
`);
}

function run(cmd, options = {}) {
  return execSync(cmd, {
    encoding: 'utf8',
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    ...options,
  });
}

function tryRun(cmd) {
  try {
    return run(cmd, { capture: true }).trim();
  } catch {
    return null;
  }
}

function bumpSemver(version, type) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  if (!match) {
    throw new Error(`Version invalida en package.json: "${version}". Se esperaba formato X.Y.Z.`);
  }
  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);

  if (type === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (type === 'minor') {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }

  return `${major}.${minor}.${patch}`;
}

async function confirmPush(branch, tag) {
  if (!process.stdin.isTTY) {
    return false;
  }
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(
      `\n¿Publicar ahora en origin (rama ${branch} + tag ${tag})? [s/N]: `
    );
    return ['s', 'si', 'sí', 'y', 'yes'].includes(answer.trim().toLowerCase());
  } finally {
    rl.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    printHelp();
    return;
  }

  const dryRun = args.includes('--dry-run');
  const skipChecks = args.includes('--skip-checks');
  const autoPush = args.includes('--push');
  const positional = args.filter((a) => !a.startsWith('-'));
  const bumpType = positional[0] || 'patch';

  if (!VALID_BUMPS.has(bumpType)) {
    console.error(`Error: tipo de version invalido "${bumpType}". Usa: patch | minor | major.`);
    process.exit(1);
  }

  // 1. Verificar repositorio git
  const isGitRepo = tryRun('git rev-parse --is-inside-work-tree');
  if (isGitRepo !== 'true') {
    console.error(
      'Error: este directorio no es un repositorio Git.\n' +
        'Ejecuta primero:\n  git init\n  git add .\n  git commit -m "chore: initial commit"'
    );
    process.exit(1);
  }

  const branch = tryRun('git rev-parse --abbrev-ref HEAD') || 'main';
  if (branch === 'HEAD') {
    console.error('Error: HEAD esta en estado detached. Cambia a una rama (ej. main) antes de liberar.');
    process.exit(1);
  }

  // 2. Verificar working tree limpio
  const status = tryRun('git status --porcelain');
  if (status) {
    if (dryRun) {
      console.warn('[dry-run] Aviso: hay cambios sin confirmar en git:\n' + status);
    } else {
      console.error(
        'Error: el arbol de trabajo de Git no esta limpio. Haz commit o stash de tus cambios primero:\n' +
          status
      );
      process.exit(1);
    }
  }

  // 3. Calcular nueva version y verificar que el tag no exista
  const rootDir = process.cwd();
  const pkgPath = path.join(rootDir, 'package.json');
  const lockPath = path.join(rootDir, 'package-lock.json');

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const nextVersion = bumpSemver(pkg.version, bumpType);
  const tagName = `v${nextVersion}`;

  const existingTag = tryRun(`git rev-parse -q --verify refs/tags/${tagName}`);
  if (existingTag) {
    console.error(`Error: el tag ${tagName} ya existe en Git.`);
    process.exit(1);
  }

  console.log(`Preparando release ${tagName} (${pkg.version} -> ${nextVersion}) en rama "${branch}"...`);

  // 4. Ejecutar validaciones
  if (!skipChecks) {
    console.log('\nEjecutando verificaciones (npm run check)...');
    run('npm run check');
  } else {
    console.log('\nOmitiendo verificaciones (--skip-checks).');
  }

  if (dryRun) {
    console.log(`\n[dry-run] Se omiten cambios en archivos, commit y tag ${tagName}.`);
    console.log(`[dry-run] Comando final seria: git push origin ${branch} --follow-tags`);
    return;
  }

  // 5. Actualizar package.json y package-lock.json (si existe)
  pkg.version = nextVersion;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

  const filesToStage = ['package.json'];
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
    lock.version = nextVersion;
    if (lock.packages && lock.packages['']) {
      lock.packages[''].version = nextVersion;
    }
    writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n', 'utf8');
    filesToStage.push('package-lock.json');
  }

  // 6. Commit y tag
  const commitMsg = `chore(release): ${tagName}`;
  run(`git add ${filesToStage.join(' ')}`);
  run(`git commit -m "${commitMsg}"`);
  run(`git tag -a ${tagName} -m "${commitMsg}"`);

  console.log(`\nRelease local creado: commit "${commitMsg}" y tag "${tagName}".`);

  // 7. Push o instrucciones
  const originUrl = tryRun('git remote get-url origin');
  if (!originUrl) {
    console.log(
      '\nNo hay remoto "origin" configurado. Cuando conectes GitHub, ejecuta:\n' +
        `  git remote add origin <URL_DE_TU_REPO>\n` +
        `  git push -u origin ${branch} --follow-tags`
    );
    return;
  }

  const pushCmd = `git push origin ${branch} --follow-tags`;
  const shouldPush = autoPush || (await confirmPush(branch, tagName));

  if (shouldPush) {
    console.log(`\nEjecutando: ${pushCmd}`);
    run(pushCmd);
    console.log(`\nPublicado ${tagName} en origin.`);
  } else {
    console.log(`\nPara publicar esta version en GitHub y disparar el despliegue, ejecuta:\n  ${pushCmd}`);
  }
}

main().catch((err) => {
  console.error('\nError en release:', err instanceof Error ? err.message : err);
  process.exit(1);
});
