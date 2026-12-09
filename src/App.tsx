import { useCallback, useEffect, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import { GoalsSection } from "./components/GoalsSection";
import { HabitsSection } from "./components/HabitsSection";
import { QuarterSwitcher } from "./components/QuarterSwitcher";
import { ReviewSection } from "./components/ReviewSection";
import { ThemeSection } from "./components/ThemeSection";
import { quarterToMarkdown } from "./export";
import { currentQuarterKey, type Quarter } from "./quarter";
import { HelpOverlay } from "./components/HelpOverlay";
import { StatusLine } from "./components/StatusLine";
import { locate, type RowKind } from "./vim/cursor";
import { eventToKey } from "./vim/keys";
import { initVim, quarterOf } from "./vim/reducer";
import { useVim } from "./vim/useVim";
import { loadState, saveState } from "./storage";

function downloadMarkdown(markdown: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "qdoc.md";
  a.click();
  URL.revokeObjectURL(url);
}

const isTextField = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !["checkbox", "range"].includes(el.type));

const isEditable = (
  el: Element | null,
): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
  isTextField(el) || el instanceof HTMLSelectElement;

const isInteractive = (el: Element | null) =>
  el instanceof HTMLButtonElement ||
  el instanceof HTMLSelectElement ||
  el instanceof HTMLInputElement;

export function App({ today = new Date() }: { today?: Date }) {
  const current = currentQuarterKey(today);
  const [vim, dispatch] = useVim(() => initVim(loadState(), current));
  const { key, mode, cursor } = vim;
  const quarter = quarterOf(vim);

  useEffect(() => saveState(vim.data), [vim.data]);

  const update = useCallback(
    (fn: (q: Quarter) => Quarter) => void dispatch({ type: "update", fn }),
    [dispatch],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = eventToKey(e);
      if (!k) return;
      const target = e.target instanceof Element ? e.target : null;
      // Enter/Space on a focused control keep their native meaning.
      if ((k === "Enter" || k === " ") && isInteractive(target) && !isTextField(target)) return;
      let out!: ReturnType<typeof dispatch>;
      // Flush synchronously so the field is focused before the next keystroke arrives.
      flushSync(() => {
        out = dispatch({ type: "key", key: k, id: crypto.randomUUID() });
      });
      const { effects, handled, state } = out;
      if (handled) e.preventDefault();
      for (const effect of effects) {
        if (effect.type === "export")
          downloadMarkdown(quarterToMarkdown(state.key, quarterOf(state)));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch]);

  useEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-pos="${cursor.row}:${cursor.cell}"]`);
    if (mode === "insert" && isEditable(el)) {
      if (document.activeElement !== el) {
        el.focus();
        if (el instanceof HTMLInputElement && el.type === "number") el.select();
        else if (!(el instanceof HTMLSelectElement)) {
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }
    } else if (mode !== "insert" && isEditable(document.activeElement)) {
      document.activeElement.blur();
    }
    el?.scrollIntoView?.({ block: "nearest" });
  }, [mode, cursor.row, cursor.cell, quarter.goals.length, quarter.habits.length]);

  const onFocus = (e: FocusEvent) => {
    const el = (e.target as Element).closest("[data-pos]");
    if (!el) return;
    const [row, cell] = el.getAttribute("data-pos")!.split(":").map(Number);
    dispatch({ type: "focus", row, cell, text: isEditable(el) });
  };
  const onBlur = (e: FocusEvent) => {
    // Moving between fields is handled by the focus event of the next field.
    if (e.relatedTarget instanceof Element && e.relatedTarget.closest("[data-pos]")) return;
    if (isEditable(e.target as Element)) dispatch({ type: "blur" });
  };

  const loc = locate(quarter, cursor);
  const at = (kind: RowKind) => (loc.kind === kind ? { index: loc.index, cell: loc.cell } : null);
  const goalsBase = 1;
  const habitsBase = goalsBase + quarter.goals.length;
  const reviewBase = habitsBase + quarter.habits.length;
  const review =
    loc.kind === "wins"
      ? { index: 0, cell: 0 }
      : loc.kind === "lessons"
        ? { index: 1, cell: 0 }
        : null;

  return (
    <main
      onFocus={onFocus}
      onBlur={onBlur}
      className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-4 py-8 pb-20 font-serif text-gray-900 sm:px-6 lg:px-10"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 font-sans">
        <h1 className="text-xl font-bold tracking-tight">qdoc</h1>
        <div className="flex items-center gap-4">
          <QuarterSwitcher
            value={key}
            current={current}
            onChange={(k) => dispatch({ type: "goto", key: k })}
          />
          <button
            onClick={() => downloadMarkdown(quarterToMarkdown(key, quarter))}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700"
          >
            Download .md
          </button>
        </div>
      </header>
      <ThemeSection quarter={quarter} update={update} focused={loc.kind === "theme"} />
      <GoalsSection quarter={quarter} update={update} focused={at("goal")} rowBase={goalsBase} />
      <HabitsSection quarter={quarter} update={update} focused={at("habit")} rowBase={habitsBase} />
      <ReviewSection quarter={quarter} update={update} focused={review} rowBase={reviewBase} />
      <StatusLine vim={vim} />
      {vim.help && <HelpOverlay onClose={() => dispatch({ type: "key", key: "Escape", id: "" })} />}
    </main>
  );
}
