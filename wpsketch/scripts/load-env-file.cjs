/**
 * CommonJS loader for Next configs (require-friendly).
 * Loads `.env.dev` (default) or `.env.pro` (production).
 * Kept inside each app so Vercel Root Directory deploys still work.
 */
const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');

function envFileName(mode = process.env.APP_ENV || process.env.NODE_ENV) {
  return mode === 'production' || mode === 'pro' ? '.env.pro' : '.env.dev';
}

function loadEnvFile(cwd = process.cwd(), mode) {
  const name = envFileName(mode);
  const path = resolve(cwd, name);
  const fallback = resolve(cwd, '.env');
  const file = existsSync(path) ? path : existsSync(fallback) ? fallback : null;
  if (!file) return { file: null, name };

  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }

  return { file, name };
}

module.exports = { envFileName, loadEnvFile };
