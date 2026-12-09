import { describe } from "../vim/cursor";
import { quarterOf, type VimState } from "../vim/reducer";

const MODE_LABEL = { normal: "-- NORMAL --", insert: "-- INSERT --", command: "-- COMMAND --" };

export function StatusLine({ vim }: { vim: VimState }) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center gap-x-6 gap-y-0.5 bg-gray-900 px-4 py-1.5 font-mono text-sm text-gray-100">
      <span aria-live="polite" role="status" className="font-bold" data-testid="mode">
        {MODE_LABEL[vim.mode]}
      </span>
      {vim.mode === "command" ? (
        <span data-testid="command-line">:{vim.command}▌</span>
      ) : (
        <span className="text-gray-300">{vim.message}</span>
      )}
      <span className="ml-auto flex gap-6">
        <span data-testid="pending">{vim.pending}</span>
        <span data-testid="position">{describe(quarterOf(vim), vim.tab, vim.cursor)}</span>
        <span className="text-gray-400">? help</span>
      </span>
    </footer>
  );
}
