export type MatchNote = {
  note: string;
  updatedAt: string;
};

type NotesMap = Record<string, MatchNote>;

function key(userId: string) {
  return `ttt-match-notes:${userId}`;
}

export function loadMatchNotes(userId: string): NotesMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as NotesMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getMatchNote(userId: string, gameId: string): string {
  return loadMatchNotes(userId)[gameId]?.note ?? "";
}

export function saveMatchNote(
  userId: string,
  gameId: string,
  note: string,
): void {
  if (typeof window === "undefined") return;
  const all = loadMatchNotes(userId);
  const trimmed = note.trim();
  if (!trimmed) {
    delete all[gameId];
  } else {
    all[gameId] = { note: trimmed, updatedAt: new Date().toISOString() };
  }
  try {
    localStorage.setItem(key(userId), JSON.stringify(all));
  } catch {
    // quota / private mode
  }
}
