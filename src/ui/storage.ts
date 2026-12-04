// Autosave to the browser, plus export/import of save files. Every access is guarded:
// private windows and blocked storage must never break the game.
import { deserialize, SAVE_KEY, serialize } from "../engine/game";
import { formatDate } from "../engine/dates";
import type { GameState } from "../engine/types";

export function autosave(s: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, serialize(s));
  } catch {
    /* storage unavailable: the game still works, just without autosave */
  }
}

export function loadAutosave(): GameState | null {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? deserialize(text) : null;
  } catch {
    return null;
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function exportSave(s: GameState) {
  const blob = new Blob([JSON.stringify(s, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `cityrail-${s.ceo.name.replace(/\W+/g, "_")}-${formatDate(s.date).replace(" ", "")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importSave(file: File): Promise<GameState> {
  return deserialize(await file.text());
}
