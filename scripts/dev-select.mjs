#!/usr/bin/env node
/**
 * Interactive monorepo `pnpm dev` picker.
 * ↑/↓ move · space toggle · enter run · a all · q quit
 *
 * Assigns a free port per project so wpseemol / locate / backend-api
 * can run together without colliding.
 *
 * Non-interactive:
 *   pnpm dev wpseemol
 *   pnpm dev backend-api locate
 *   pnpm dev all
 *   DEV_PROJECT=wpseemol pnpm dev
 */
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Preferred ports — kept when free; otherwise next free port is used. */
const PREFERRED_PORTS = {
  wpseemol: 3000,
  locate: 3001,
  'tic-tac-toe': 3002,
  'admin-dashboard': 3003,
  social: 3004,
  'online-photoshop': 3005,
  sudoku: 3006,
  'backend-api': 4000,
};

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
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      return {
        dir,
        runner: deps.next ? 'next' : deps.vite ? 'vite' : 'script',
        name: pkg.name || dir,
        preferredPort: PREFERRED_PORTS[dir] ?? 3100,
        description: typeof pkg.description === 'string' ? pkg.description : '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.dir.localeCompare(b.dir));
}

function isPortFree(port) {
  return new Promise((resolvePromise) => {
    const server = createServer();
    server.unref();
    server.on('error', () => resolvePromise(false));
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolvePromise(true));
    });
  });
}

async function findFreePort(start, used) {
  let port = start;
  for (let i = 0; i < 80; i++) {
    if (!used.has(port) && (await isPortFree(port))) return port;
    port += 1;
  }
  throw new Error(`No free port near ${start}`);
}

async function assignPorts(projects) {
  const used = new Set();
  const assigned = [];
  for (const p of projects) {
    const port = await findFreePort(p.preferredPort, used);
    used.add(port);
    assigned.push({ ...p, port });
  }
  return assigned;
}

function resolveFromArgs(projects, args) {
  const env = process.env.DEV_PROJECT?.trim();
  const tokens = [...args];
  if (env) tokens.unshift(...env.split(/[,\s]+/).filter(Boolean));

  if (tokens.some((t) => t === 'all' || t === '*')) {
    return [...projects];
  }

  const picked = [];
  for (const token of tokens) {
    if (token === 'all' || token === '*') continue;
    const hit = projects.find(
      (p) => p.dir === token || p.name === token || p.dir.endsWith(`/${token}`),
    );
    if (!hit) {
      console.error(`Unknown project: ${token}`);
      console.error(`Available: ${projects.map((p) => p.dir).join(', ')}, all`);
      process.exit(1);
    }
    if (!picked.includes(hit)) picked.push(hit);
  }
  return picked;
}

function buildEnv(project, all) {
  const env = { ...process.env, PORT: String(project.port) };
  const api = all.find((p) => p.dir === 'backend-api');
  const portfolio = all.find((p) => p.dir === 'wpseemol');
  const locate = all.find((p) => p.dir === 'locate');

  if (project.dir === 'backend-api') {
    const origins = new Set([
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ]);
    if (portfolio) {
      origins.add(`http://localhost:${portfolio.port}`);
      origins.add(`http://127.0.0.1:${portfolio.port}`);
      env.FRONTEND_URL = `http://localhost:${portfolio.port}`;
    }
    if (locate) {
      origins.add(`http://localhost:${locate.port}`);
      origins.add(`http://127.0.0.1:${locate.port}`);
    }
    env.CORS_ORIGINS = [...origins].join(',');
  }

  if (project.dir === 'wpseemol' && api) {
    env.NEXT_PUBLIC_API_URL = `http://localhost:${api.port}`;
  }

  return env;
}

function runProjects(projects) {
  console.log('\nPorts');
  for (const p of projects) {
    const note =
      p.port === p.preferredPort ? '' : ` (preferred ${p.preferredPort} busy)`;
    console.log(`  ${p.dir.padEnd(14)} http://localhost:${p.port}${note}`);
  }
  console.log('');

  const children = projects.map((p) => {
    const env = buildEnv(p, projects);
    // Next apps → `next dev`, Vite apps (admin-dashboard) → `vite`, others → their dev script.
    const args =
      p.runner === 'next'
        ? ['--dir', p.dir, 'exec', 'next', 'dev', '-p', String(p.port)]
        : p.runner === 'vite'
          ? ['--dir', p.dir, 'exec', 'vite', '--port', String(p.port), '--strictPort']
          : ['--dir', p.dir, 'run', 'dev'];

    const child = spawn('pnpm', args, {
      cwd: root,
      env,
      stdio: projects.length === 1 ? 'inherit' : ['inherit', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });

    if (projects.length > 1) {
      const prefix = `[${p.dir}:${p.port}] `;
      const pipe = (stream) => {
        const rl = createInterface({ input: stream });
        rl.on('line', (line) => process.stdout.write(`${prefix}${line}\n`));
      };
      pipe(child.stdout);
      pipe(child.stderr);
    }

    child.on('exit', (code, signal) => {
      if (projects.length === 1) {
        if (signal) process.kill(process.pid, signal);
        process.exit(code ?? 1);
      }
      if (code && code !== 0) {
        console.error(`[${p.dir}:${p.port}] exited with code ${code}`);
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
    console.error('No TTY — pass a project name, e.g. pnpm dev all');
    process.exit(1);
  }

  // Nothing pre-selected — space to toggle, enter runs selection (or cursor if empty).
  const selected = new Set();
  let cursor = 0;
  const { stdin, stdout } = process;

  const hide = () => stdout.write('\x1b[?25l');
  const show = () => stdout.write('\x1b[?25h');
  const clear = (n) => {
    stdout.write(`\x1b[${n}A\x1b[0J`);
  };

  const render = (first = false) => {
    if (!first) clear(projects.length + 5);
    stdout.write('Select project(s) to run\n');
    stdout.write('↑/↓ move · space toggle · enter run · a all · q quit\n\n');
    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      const mark = selected.has(i) ? '●' : '○';
      const pointer = i === cursor ? '❯' : ' ';
      const label = `${p.dir.padEnd(14)} :${p.preferredPort}  ${p.name}`;
      const line =
        i === cursor
          ? `\x1b[36m${pointer} ${mark} ${label}\x1b[0m`
          : `  ${mark} ${label}`;
      stdout.write(`${line}\n`);
    }
    stdout.write('\n');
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

  const withPorts = await assignPorts(chosen);
  runProjects(withPorts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
