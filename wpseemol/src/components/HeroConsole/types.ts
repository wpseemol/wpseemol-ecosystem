export type Token = { t: string; v: string };

export type TermLine = { kind: "in" | "out" | "err"; text: string };

export type CommandResult = {
  lines: TermLine[];
  clear?: boolean;
  clearEditor?: boolean;
  resetDemo?: boolean;
  nav?: string;
};
