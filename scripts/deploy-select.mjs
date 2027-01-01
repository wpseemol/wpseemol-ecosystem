#!/usr/bin/env node
/**
 * Interactive deploy picker — same keys as `pnpm dev`.
 * ↑/↓ move · space toggle · enter continue · a all · q quit
 *
 * Prints one project dir per line on stdout after the user picks.
 * Confirmation happens in deploy.sh so a leftover Enter cannot cancel it.
 * social is omitted on purpose (still under development).
 *
 * Usage:
 *   node scripts/deploy-select.mjs deploy
 *   node scripts/deploy-select.mjs env
 */
const PROJECTS = [
  { dir: 'backend-api', hint: 'api.wpseemol.com' },
  { dir: 'wpseemol', hint: 'www.wpseemol.com' },
  { dir: 'locate', hint: 'locate.wpseemol.com' },
  { dir: 'tic-tac-toe', hint: 'tictactoe.wpseemol.com' },
  { dir: 'wpsketch', hint: 'sketch.wpseemol.com' },
  { dir: 'sudoku', hint: 'sudoku.wpseemol.com' },
  { dir: 'admin-dashboard', hint: 'admin.wpseemol.com' },
];

const mode = process.argv[2] === 'env' ? 'env' : 'deploy';

function isEnter(key) {
  return key === '\r' || key === '\n' || key === '\r\n';
}

function drainStdin(ms = 80) {
  const { stdin } = process;
  return new Promise((resolve) => {
    if (stdin.isTTY) stdin.setRawMode(false);
    stdin.resume();
    stdin.setEncoding('utf8');
    const sink = () => {};
    stdin.on('data', sink);
    setTimeout(() => {
      stdin.off('data', sink);
      stdin.pause();
      resolve();
    }, ms);
  });
}

async function promptSelect(projects) {
  if (!process.stdin.isTTY) {
    console.error(
      mode === 'env'
        ? 'No TTY — pass a project, e.g. bash deploy.sh env locate'
        : 'No TTY — pass a project, e.g. bash deploy.sh all',
    );
    process.exit(1);
  }

  const selected = new Set();
  let cursor = 0;
  const { stdin, stderr } = process;

  const hide = () => stderr.write('\x1b[?25l');
  const show = () => stderr.write('\x1b[?25h');
  const clear = (n) => {
    stderr.write(`\x1b[${n}A\x1b[0J`);
  };

  const title =
    mode === 'env'
      ? 'Select project(s) to upload .env.pro'
      : 'Select project(s) to deploy';

  const render = (first = false) => {
    if (!first) clear(projects.length + 5);
    stderr.write(`${title}\n`);
    stderr.write('↑/↓ move · space toggle · enter continue · a all · q quit\n\n');
    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      const mark = selected.has(i) ? '●' : '○';
      const pointer = i === cursor ? '❯' : ' ';
      const label = `${p.dir.padEnd(16)} ${p.hint}`;
      const line =
        i === cursor
          ? `\x1b[36m${pointer} ${mark} ${label}\x1b[0m`
          : `  ${mark} ${label}`;
      stderr.write(`${line}\n`);
    }
    stderr.write('\n');
  };

  return new Promise((resolvePromise) => {
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    hide();
    render(true);

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      show();
    };

    const finish = (value) => {
      cleanup();
      stderr.write('\n');
      resolvePromise(value);
    };

    const onData = (key) => {
      if (key === '\u0003' || key === 'q' || key === 'Q') {
        cleanup();
        stderr.write('\nCancelled.\n');
        process.exit(1);
      }
      if (key === '\u001b[A') {
        cursor = (cursor - 1 + projects.length) % projects.length;
        render();
        return;
      }
      if (key === '\u001b[B') {
        cursor = (cursor + 1) % projects.length;
        render();
        return;
      }
      if (key === ' ') {
        if (selected.has(cursor)) selected.delete(cursor);
        else selected.add(cursor);
        render();
        return;
      }
      if (key === 'a' || key === 'A') {
        if (selected.size === projects.length) selected.clear();
        else projects.forEach((_, i) => selected.add(i));
        render();
        return;
      }
      if (isEnter(key)) {
        if (selected.size === 0) selected.add(cursor);
        const picks = [...selected]
          .sort((a, b) => a - b)
          .map((i) => projects[i]);
        finish(picks);
      }
    };

    stdin.on('data', onData);
  });
}

const picks = await promptSelect(PROJECTS);
await drainStdin();

const action = mode === 'env' ? 'Upload Production env for' : 'Deploy';
process.stderr.write(`${action}:\n`);
for (const p of picks) {
  process.stderr.write(`  • ${p.dir}  (${p.hint})\n`);
}
if (mode === 'deploy') {
  process.stderr.write('Each selected project will upload its .env.pro to Vercel Production first.\n');
}
if (mode === 'deploy' && picks.some((p) => p.dir === 'backend-api')) {
  process.stderr.write('API will deploy first, then the selected sites.\n');
}

for (const p of picks) {
  process.stdout.write(`${p.dir}\n`);
}
