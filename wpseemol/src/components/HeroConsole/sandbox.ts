function stringify(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "undefined") return "undefined";
  try {
    return JSON.stringify(v) ?? String(v);
  } catch {
    return String(v);
  }
}

/** Tiny browser sandbox — runs editor code + optional extra statement. */
export function runSandbox(
  source: string,
  extra = "",
): { out: string[]; err?: string } {
  const logs: string[] = [];
  const fakeConsole = {
    log: (...args: unknown[]) => {
      logs.push(args.map(stringify).join(" "));
    },
    error: (...args: unknown[]) => {
      logs.push(args.map(stringify).join(" "));
    },
    clear: () => {
      logs.length = 0;
    },
  };

  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function("console", `"use strict";\n${source}\n${extra}\n`);
    fn(fakeConsole);
    return { out: logs };
  } catch (e) {
    return {
      out: logs,
      err: e instanceof Error ? e.message : String(e),
    };
  }
}
