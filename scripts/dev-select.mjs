#!/usr/bin/env node
/**
 * Interactive monorepo `pnpm dev` picker.
 * ↑/↓ move · space toggle · enter run · q quit
 *
 * Non-interactive:
 *   pnpm dev wpseemol
 *   pnpm dev backend-api locate
 *   DEV_PROJECT=wpseemol pnpm dev
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function workspaceDirs() {
  const pkg = readJson(join(root, 'package.json'));
  const listed = Array.isArray(pkg.workspaces) ? pkg.workspaces : [];
  const yamlPath = join(root, 'pnpm-workspace.yaml');
  if (existsSync(yamlPath)) {
    const yaml = readFileSync(yamlPath, 'utf8');
    for (const line of yaml.split('\n')) {
      const m = line.match(/^\s*-\s*["']?([^"'\s#]+)/);
      if (m) listed.push(m[1]);
    }
  }
  return [...new Set(listed)]
    .map((dir) => dir.replace(/\/$/, ''))
    .filter((dir) => existsSync(join(root, dir, 'package.json')));
}

function discoverProjects() {
  return workspaceDirs()
    .map((dir) => {
      const pkg = readJson(join(root, dir, 'package.json'));
      if (!pkg.scripts?.dev) return null;
      return {
        dir,
        name: pkg.name || dir,
        description: typeof pkg.description === 'string' ? pkg.description : '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.dir.localeCompare(b.dir));
}

function resolveFromArgs(projects, args) {
  const env = process.env.DEV_PROJECT?.trim();
  const tokens = [...args];
  if (env) tokens.unshift(...env.split(/[,\s]+/).filter(Boolean));

  const picked = [];
  for (const token of tokens) {
    const hit = projects.find(
      (p) => p.dir === token || p.name === token || p.dir.endsWith(`/${token}`),
    );
    if (!hit) {
      console.error(`Unknown project: ${token}`);
      console.error(`Available: ${projects.map((p) => p.dir).join(', ')}`);
      process.exit(1);
    }
    if (!picked.includes(hit)) picked.push(hit);
  }
  return picked;
}

function runProjects(projects) {
  if (projects.length === 1) {
    const p = projects[0];
    console.log(`\n→ Running ${p.dir} (${p.name})\n`);
    const child = spawn('pnpm', ['--dir', p.dir, 'run', 'dev'], {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('exit', (code, signal) => {
      if (signal) process.kill(process.pid, signal);
      process.exit(code ?? 1);
    });
    return;
  }

  console.log(`\n→ Running ${projects.length} projects in parallel\n`);
  const children = projects.map((p) => {
    const child = spawn('pnpm', ['--dir', p.dir, 'run', 'dev'], {
      cwd: root,
      stdio: ['inherit', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });
    const prefix = `[${p.dir}] `;
    const pipe = (stream) => {
      const rl = createInterface({ input: stream });
      rl.on('line', (line) => process.stdout.write(`${prefix}${line}\n`));
    };
    pipe(child.stdout);
    pipe(child.stderr);
    child.on('exit', (code) => {
      if (code && code !== 0) {
        console.error(`${prefix}exited with code ${code}`);
      }
    });
    return child;
  });

  const shutdown = (signal) => {
    for (const child of children) {
      if (!child.killed) child.kill(signal);
    }
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

async function promptSelect(projects) {
  if (!process.stdin.isTTY) {
    console.error('No TTY — pass a project name, e.g. pnpm dev wpseemol');
    process.exit(1);
  }

  const selected = new Set([0]);
  let cursor = 0;
  const { stdin, stdout } = process;

  const hide = () => stdout.write('\x1b[?25l');
  const show = () => stdout.write('\x1b[?25h');
  const clear = (n) => {
    stdout.write(`\x1b[${n}A\x1b[0J`);
  };

  const render = (first = false) => {
    if (!first) clear(projects.length + 4);
    stdout.write('Select project(s) to run\n');
    stdout.write('↑/↓ move · space toggle · enter run · a all · q quit\n\n');
    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      const mark = selected.has(i) ? '●' : '○';
      const pointer = i === cursor ? '❯' : ' ';
      const label = `${p.dir.padEnd(14)} ${p.name}`;
      const line =
        i === cursor
          ? `\x1b[36m${pointer} ${mark} ${label}\x1b[0m`
          : `  ${mark} ${label}`;
      stdout.write(`${line}\n`);
    }
  };

  return new Promise((resolvePromise, reject) => {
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
      stdout.write('\n');
      resolvePromise(value);
    };

    const onData = (key) => {
      if (key === '\u0003' || key === 'q' || key === 'Q') {
        cleanup();
        stdout.write('\nCancelled.\n');
        process.exit(0);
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
      if (key === '\r' || key === '\n') {
        if (selected.size === 0) {
          selected.add(cursor);
        }
        const picks = [...selected].sort((a, b) => a - b).map((i) => projects[i]);
        finish(picks);
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  const projects = discoverProjects();
  if (!projects.length) {
    console.error('No workspace packages with a "dev" script were found.');
    process.exit(1);
  }

  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  let chosen = resolveFromArgs(projects, args);

  if (!chosen.length) {
    chosen = await promptSelect(projects);
  }

  runProjects(chosen);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
