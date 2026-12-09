export type KeyLike = {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
};

const NAMED = new Set([
  "Escape",
  "Enter",
  "Backspace",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

const VIM_ARROWS: Record<string, string> = {
  j: "ArrowDown",
  k: "ArrowUp",
  h: "ArrowLeft",
  l: "ArrowRight",
};

// Normalises a keyboard event to a key name, or null when it must be left to the browser/OS.
export function eventToKey(e: KeyLike): string | null {
  if (e.metaKey) return null;
  if (!!e.ctrlKey !== !!e.altKey && !e.shiftKey) {
    // Alt+letter yields a symbol on macOS, so letters are read from the physical key.
    const letter = e.altKey ? e.code?.replace(/^Key/, "").toLowerCase() : e.key;
    const arrow = e.key.startsWith("Arrow") ? e.key : VIM_ARROWS[letter ?? ""];
    if (arrow) return `${e.ctrlKey ? "ctrl" : "alt"}-${arrow}`;
  }
  if (e.altKey) return null;
  if (e.ctrlKey) {
    if (e.shiftKey) return null;
    if (e.key === "r") return "ctrl-r";
    if (e.key === "[") return "ctrl-[";
    return null;
  }
  if (NAMED.has(e.key) || e.key.length === 1) return e.key;
  return null;
}
