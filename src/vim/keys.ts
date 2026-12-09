export type KeyLike = {
  key: string;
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

// Normalises a keyboard event to a key name, or null when it must be left to the browser/OS.
export function eventToKey(e: KeyLike): string | null {
  if (e.metaKey) return null;
  if (e.key.startsWith("Arrow") && e.ctrlKey !== e.altKey) {
    return e.shiftKey ? null : `${e.ctrlKey ? "ctrl" : "alt"}-${e.key}`;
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
