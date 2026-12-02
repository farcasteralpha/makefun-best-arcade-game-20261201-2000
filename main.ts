// NOVA BLOOM — the hand-in program (Node 22, standard library only).
// It stages a clean copy of the entry (game/ + screenshots/) into the
// output directory and writes dossier.json there with the vendored
// make.fun library, so the gate can re-derive the same dossier byte
// for byte. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output, e.g. `MAKEFUN_OUTPUT_DIR=out node main.ts`.
//
// The program refuses loudly before writing anything bad: it checks
// the gate's caps itself (file counts, sizes, screenshot shapes) and
// lists every violation, so a local run fails the same way the gate
// would instead of shipping a dossier the scorer rejects.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, from the kit's gate: the dossier text is cut
// at 160 KiB; screenshots are at most 4, each at most 256 KiB; game/
// holds at most 993 entries and 48 MiB, and no path under it is longer
// than 1000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface EntryFile {
  rel: string;
  bytes: number;
}

function walk(dir: string, base: string, found: EntryFile[]): void {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, name.name);
    if (name.isSymbolicLink()) {
      found.push({ rel: relative(base, full), bytes: -1 });
    } else if (name.isDirectory()) {
      walk(full, base, found);
    } else if (name.isFile()) {
      found.push({ rel: relative(base, full), bytes: statSync(full).size });
    }
  }
}

function listEntries(dir: string): EntryFile[] {
  const found: EntryFile[] = [];
  if (existsSync(dir)) walk(dir, dir, found);
  return found;
}

// Every cap the scorer would refuse, as plain sentences. An empty list
// means the entry is shaped the way the gate wants it.
function collectRefusals(): string[] {
  const problems: string[] = [];
  const gameDir = join(repoRoot, 'game');
  const shotDir = join(repoRoot, 'screenshots');

  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
    return problems;
  }
  const gameFiles = listEntries(gameDir);
  for (const file of gameFiles) {
    if (file.bytes === -1) problems.push(`game/${file.rel} is a symlink, not a plain file`);
    if (Buffer.byteLength(file.rel, 'utf8') > caps.game_path_max_bytes) {
      problems.push(`game/${file.rel} has a path longer than ${caps.game_path_max_bytes} bytes`);
    }
  }
  if (gameFiles.length > caps.game_max_files) {
    problems.push(`game/ holds ${gameFiles.length} entries, over the ${caps.game_max_files} cap`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
  if (gameBytes > caps.game_max_bytes) {
    problems.push(`game/ is ${gameBytes} bytes, over the ${caps.game_max_bytes} cap`);
  }
  const indexBytes = statSync(join(gameDir, 'index.html')).size;
  if (indexBytes > 1024 * 1024) problems.push('game/index.html is over 1 MiB');

  const shots = existsSync(shotDir)
    ? readdirSync(shotDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > caps.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images, needs 3 or 4`);
  }
  for (const shot of shots) {
    const name = shot.name;
    if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('-') || name.length > 128) {
      problems.push(`screenshots/${name} has a name the gate rejects`);
    }
    if (!/\.(png|jpg|jpeg)$/i.test(name)) {
      problems.push(`screenshots/${name} is not a PNG or JPEG`);
    }
    const size = statSync(join(shotDir, name)).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
    }
  }
  return problems;
}

// The grader's output folder is a mount point the program must never
// remove, recreate or chmod: only its contents belong to the program.
// Files copied out of the repository arrive read-only (mode 0444) and
// directories arrive 0555, so every staged entry gets the grader's own
// modes after the copy: 0644 for files, 0755 for directories.
function fixModes(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      fixModes(full);
      chmodSync(full, 0o755);
    } else if (entry.isFile()) {
      chmodSync(full, 0o644);
    }
  }
}

function stage(): boolean {
  // Never wipe the repository itself or the filesystem root if a bad
  // MAKEFUN_OUTPUT_DIR ever points there: staging deletes first.
  const resolvedOut = resolve(outDir);
  if (resolvedOut === repoRoot || resolvedOut === '/' || resolvedOut === dirname(repoRoot)) {
    console.error(`main.ts: refused — output directory ${resolvedOut} is not safe to wipe`);
    return false;
  }
  mkdirSync(outDir, { recursive: true });
  // Clear only what is inside the output directory; the directory
  // itself stays exactly where the grader mounted it.
  for (const entry of readdirSync(outDir)) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  fixModes(outDir);
  return true;
}

function main(): void {
  const refusals = collectRefusals();
  if (refusals.length > 0) {
    for (const problem of refusals) console.error(`main.ts: refused — ${problem}`);
    process.exitCode = 1;
    return;
  }
  if (!stage()) {
    process.exitCode = 1;
    return;
  }
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written — buildDossier refuses: ${err.message}`);
    } else {
      throw err;
    }
    process.exitCode = 1;
    return;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  chmodSync(join(outDir, 'dossier.json'), 0o644);
  const gameFiles = listEntries(join(outDir, 'game'));
  const shots = listEntries(join(outDir, 'screenshots'));
  console.log(
    `NOVA BLOOM handed in: ${gameFiles.length} game files, ${shots.length} screenshots, `
    + `dossier.json ${dossier.byteLength} bytes -> ${outDir}`,
  );
}

main();
