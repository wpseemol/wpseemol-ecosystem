import { HELP_TEXT, SITE_PATHS } from "./constants";
import { runSandbox } from "./sandbox";
import type { CommandResult } from "./types";

/** Simple VS Code–style terminal commands. */
export function runCommand(raw: string, editorText: string): CommandResult {
  const cmd = raw.trim();
  if (!cmd) return { lines: [] };

  const [bin, ...args] = cmd.split(/\s+/);
  const binL = (bin || "").toLowerCase();
  const lower = cmd.toLowerCase().replace(/\s+/g, "");

  if (
    binL === "clear"
    || binL === "cls"
    || lower === "clear()"
    || lower === "console.clear()"
  ) {
    return { lines: [], clear: true };
  }

  if (binL === "help" || binL === "?") {
    return { lines: [{ kind: "out", text: HELP_TEXT }] };
  }

  if (binL === "ls") {
    return {
      lines: [
        {
          kind: "out",
          text: "seemol.config.ts  projects/  tools/  contact/  about/  services/",
        },
      ],
    };
  }

  if (binL === "pwd") {
    return { lines: [{ kind: "out", text: "/home/seemol/portfolio" }] };
  }

  if (binL === "whoami") {
    return { lines: [{ kind: "out", text: "seemol" }] };
  }

  if (binL === "echo") {
    return { lines: [{ kind: "out", text: args.join(" ") }] };
  }

  if (binL === "date") {
    return { lines: [{ kind: "out", text: new Date().toString() }] };
  }

  if (binL === "rm" || binL === "new") {
    return {
      lines: [{ kind: "out", text: "editor cleared" }],
      clearEditor: true,
      clear: true,
    };
  }

  if (binL === "reset" || binL === "demo") {
    return {
      lines: [{ kind: "out", text: "demo restored" }],
      resetDemo: true,
      clear: true,
    };
  }

  if (binL === "hire") return { lines: [], nav: "/contact" };

  if (binL === "cd" || binL === "open") {
    const key = (args[0] || "")
      .toLowerCase()
      .replace(/^\.\//, "")
      .replace(/\/+$/, "");
    const dest = key.startsWith("/") ? key : SITE_PATHS[key];
    if (!dest) {
      return {
        lines: [
          {
            kind: "err",
            text: "cd: path not found (contact | projects | tools | about | services)",
          },
        ],
      };
    }
    return { lines: [], nav: dest };
  }

  if (binL === "run" || binL === "node") {
    const result = runSandbox(editorText);
    if (result.err) return { lines: [{ kind: "err", text: result.err }] };
    if (!result.out.length) {
      return { lines: [{ kind: "out", text: "undefined" }] };
    }
    return {
      lines: result.out.map((t) => ({ kind: "out" as const, text: t })),
    };
  }

  const looksJs =
    /^(console\.|typeof\s|[a-zA-Z_$([{'"0-9!])/.test(cmd)
    && !/^(ls|pwd|help|cd|open|hire|echo|date|clear|cls|rm|new|reset|demo|run|node|whoami)\b/i.test(
      cmd,
    );

  if (looksJs) {
    const extra = /^(const|let|var|function|class|if|for|while)\b/.test(cmd)
      ? cmd
      : `console.log((${cmd.replace(/;+\s*$/, "")}))`;
    const result = runSandbox(editorText, extra);
    if (result.err) return { lines: [{ kind: "err", text: result.err }] };
    if (!result.out.length) {
      return { lines: [{ kind: "out", text: "undefined" }] };
    }
    return {
      lines: result.out.map((t) => ({ kind: "out" as const, text: t })),
    };
  }

  return { lines: [{ kind: "err", text: `command not found: ${bin}` }] };
}
