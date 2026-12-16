import type { TermLine } from "./types";

export function seedTerminalText(runLine: string, outputs: string[]): string {
  const body = outputs.length ? `${outputs.join("\n")}\n` : "";
  return `$ ${runLine}\n${body}$ `;
}

export function appendCommandResult(
  buffer: string,
  cmd: string,
  lines: TermLine[],
): string {
  let next = buffer;
  if (!next.endsWith("\n") && next.length > 0) next += "\n";

  // If the buffer already ends with `$ cmd`, don't duplicate the input line
  const trimmedEnd = next.replace(/\s+$/, "");
  const lastLine = trimmedEnd.split("\n").pop() ?? "";
  const alreadyTyped =
    lastLine === `$ ${cmd}` || lastLine === `$${cmd}` || lastLine === `$ ${cmd} `;

  if (!alreadyTyped) {
    next += `$ ${cmd}\n`;
  } else if (!next.endsWith("\n")) {
    next += "\n";
  }

  for (const line of lines) {
    next += `${line.text}\n`;
  }
  next += "$ ";
  return next;
}
