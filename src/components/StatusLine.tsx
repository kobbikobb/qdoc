import { describe } from "../vim/cursor";
import { quarterOf, type VimState } from "../vim/reducer";

const MODE_LABEL = { normal: "-- NORMAL --", insert: "-- INSERT --", command: "-- COMMAND --" };

export const INSERT_HINT = "Esc done · Ctrl/Alt+↓ next · Ctrl/Alt+→ field";
export const NORMAL_HINT = "j/k move · i edit · o add · x toggle · u undo · counts start 5–9";

export function StatusLine({
  vim,
  onHelp,
  showHint,
}: {
  vim: VimState;
  onHelp: () => void;
  showHint: boolean;
}) {
  const hint = vim.mode === "insert" ? INSERT_HINT : showHint ? NORMAL_HINT : "";
  return (
    <footer className="fixed inset-x-0 bottom-0 z-20 flex flex-nowrap items-center gap-x-3 sm:gap-x-6 bg-gray-900 px-4 py-1.5 font-mono text-sm text-gray-100">
      <span aria-live="polite" role="status" className="shrink-0 font-bold" data-testid="mode">
        {MODE_LABEL[vim.mode]}
      </span>
      {vim.mode === "command" ? (
        <span data-testid="command-line">:{vim.command}▌</span>
      ) : (
        <span aria-live="polite" className="min-w-0 truncate text-gray-300">
          {vim.message || hint}
        </span>
      )}
      <span className="ml-auto flex min-w-0 items-center gap-3 text-xs sm:gap-6 sm:text-sm">
        <span data-testid="pending">{vim.pending}</span>
        <span data-testid="position" className="truncate">
          {describe(quarterOf(vim), vim.tab, vim.cursor)}
        </span>
        <button
          onClick={onHelp}
          aria-label="Show keyboard help"
          className="rounded px-2 py-0.5 text-gray-300 underline-offset-2 hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-gray-300 coarse:min-h-11 coarse:px-3"
        >
          ?<span className="hidden sm:inline"> help</span>
        </button>
      </span>
    </footer>
  );
}
