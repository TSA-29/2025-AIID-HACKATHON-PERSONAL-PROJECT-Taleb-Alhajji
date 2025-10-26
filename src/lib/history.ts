// Guest/Player roles and multiplayer mode removed. Only Teacher/Student with solo learning remain.

type SavedSession = {
  id: string;
  topic: string;
  mode: "solo";
  score: number;
  total: number;
  totalTimeMs: number;
  endedAt: number;          // Date.now()
  summaryPath: string;      // e.g., /summary/ID
};

import { getUser } from "./user";

function key(userId: string) { return `history-${userId}`; }

function storeForCurrentUser(): Storage {
  // Always use localStorage for teacher/student roles
  return localStorage;
}

export function loadHistory(userId: string): SavedSession[] {
  try {
    const storage = storeForCurrentUser();
    return JSON.parse(storage.getItem(key(userId)) || "[]");
  } catch { return []; }
}

export function saveToHistory(userId: string, entry: SavedSession) {
  const list = loadHistory(userId);
  // Upsert by session id
  const idx = list.findIndex(it => it.id === entry.id);
  if (idx === -1) list.unshift(entry); else list[idx] = entry;
  const storage = storeForCurrentUser();
  storage.setItem(key(userId), JSON.stringify(list.slice(0, 100))); // cap
}