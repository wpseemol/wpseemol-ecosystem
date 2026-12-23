#!/usr/bin/env node
/**
 * Tailwind class check for every frontend — the "suggest canonical class"
 * hints the editor's Tailwind CSS IntelliSense marks in red/yellow
 * (`z-[1200]` → `z-1200`, `!px-4` → `px-4!`, `aspect-[4/3]` → `aspect-4/3`).
 *
 *   node scripts/tailwind-classes.mjs            # report
 *   node scripts/tailwind-classes.mjs --fix      # rewrite canonical classes
 *   node scripts/tailwind-classes.mjs locate     # one app
 *
 * Each app is checked against its own CSS theme (`--text-2xs` etc. differ).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APPS = {
  locate: "src/app/globals.css",
  "tic-tac-toe": "src/app/globals.css",
  wpseemol: "src/app/globals.css",
  social: "src/app/globals.css",
  "online-photoshop": "src/app/globals.css",
  sudoku: "src/app/globals.css",
  "admin-dashboard": "src/index.css",
};

const args = process.argv.slice(2);
const fix = args.includes("--fix");
const only = args.filter((a) => !a.startsWith("--"));

async function loadDesignSystem(appDir, cssRel) {
  const require = createRequire(path.join(appDir, "package.json"));
  const { __unstable__loadDesignSystem } = require("tailwindcss");
  const cssPath = path.join(appDir, cssRel);
  return __unstable__loadDesignSystem(fs.readFileSync(cssPath, "utf8"), {
    base: path.dirname(cssPath),
    async loadStylesheet(id, base) {
      let file;
      if (id.startsWith(".") || id.startsWith("/")) file = path.resolve(base, id);
      else if (id === "tailwindcss") file = require.resolve("tailwindcss/index.css");
      else if (id.startsWith("tailwindcss/"))
        file = require.resolve(id.endsWith(".css") ? id : `${id}.css`);
      else file = require.resolve(id);
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, "utf8") };
    },
  });
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : walk(p);
    return /\.(tsx?|jsx?)$/.test(e.name) ? [p] : [];
  });
}

/** Static text chunks of every string / template literal, with offsets. */
function literalChunks(src) {
  const out = [];
  const re = /(["'`])/g;
  let m;
  while ((m = re.exec(src))) {
    const q = m[1];
    const prev = src.slice(Math.max(0, m.index - 2), m.index);
    if (prev.endsWith("//")) continue;
    let i = m.index + 1;
    let start = i;
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "\\") { i += 2; continue; }
      if (q === "`" && depth === 0 && c === "$" && src[i + 1] === "{") {
        out.push({ text: src.slice(start, i), offset: start });
        depth = 1; i += 2; continue;
      }
      if (depth > 0) {
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) start = i + 1; }
        i++; continue;
      }
      if (c === q) break;
      if (q !== "`" && c === "\n") break;
      i++;
    }
    out.push({ text: src.slice(start, i), offset: start });
    re.lastIndex = i + 1;
  }
  return out;
}

const lineOf = (src, offset) => src.slice(0, offset).split("\n").length;

let total = 0;
for (const [app, css] of Object.entries(APPS)) {
  if (only.length && !only.includes(app)) continue;
  const appDir = path.join(ROOT, app);
  if (!fs.existsSync(appDir)) continue;
  const ds = await loadDesignSystem(appDir, css);
  const canon = new Map();
  const isClass = (t) =>
    t && /^[!a-z0-9[\-@:(]/.test(t) && ds.parseCandidate(t).length > 0;
  const canonical = (t) => {
    if (!canon.has(t)) canon.set(t, ds.canonicalizeCandidates([t], { rem: 16 })[0] ?? t);
    return canon.get(t);
  };

  for (const file of walk(path.join(appDir, "src"))) {
    let src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    const edits = [];
    for (const { text, offset } of literalChunks(src)) {
      const tokens = [...text.matchAll(/\S+/g)];
      const classes = tokens.filter((t) => isClass(t[0]));
      // canonical form
      for (const t of classes) {
        const c = canonical(t[0]);
        if (c !== t[0]) {
          total++;
          console.log(`${rel}:${lineOf(src, offset + t.index)}  ${t[0]} → ${c}`);
          edits.push({ at: offset + t.index, from: t[0], to: c });
        }
      }
    }
    if (fix && edits.length) {
      for (const e of edits.sort((a, b) => b.at - a.at)) {
        src = src.slice(0, e.at) + e.to + src.slice(e.at + e.from.length);
      }
      fs.writeFileSync(file, src);
    }
  }
}

console.log(total ? `\n${total} Tailwind hint(s)${fix ? " (canonical ones fixed)" : ""}.` : "Tailwind classes: clean.");
process.exitCode = total && !fix ? 1 : 0;
