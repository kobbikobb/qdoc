import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import { GoalsSection } from "./components/GoalsSection";
import { HabitsSection } from "./components/HabitsSection";
import { QuarterSwitcher } from "./components/QuarterSwitcher";
import { ReviewSection } from "./components/ReviewSection";
import { Wizard } from "./components/Wizard";
import { ThemeSection } from "./components/ThemeSection";
import { quarterToMarkdown } from "./export";
import {
  currentQuarterKey,
  emptyQuarter,
  formatQuarterKey,
  carryOver,
  hasCarryOver,
  isBlank,
  quarterProgress,
  shiftQuarter,
  type Quarter,
} from "./quarter";
import { HelpOverlay } from "./components/HelpOverlay";
import { StatusLine } from "./components/StatusLine";
import { locateIn, TABS, TAB_LABEL, type RowKind } from "./vim/cursor";
import { eventToKey } from "./vim/keys";
import { initVim, quarterOf } from "./vim/reducer";
import { useVim } from "./vim/useVim";
import {
  BANNER_KEY,
  loadFlag,
  loadInitialState,
  loadState,
  loadTab,
  parseState,
  saveFlag,
  saveState,
  SEEN_HINTS_KEY,
  saveTab,
  STORAGE_KEY,
  type State,
} from "./storage";
import { goalSummary } from "./quarter";
import { smallButton } from "./components/Section";

const HINT_KEYS = 30;

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const downloadMarkdown = (key: string, markdown: string) =>
  download(`qdoc-${key}.md`, markdown, "text/markdown");
const downloadJson = (state: State) =>
  download("qdoc-backup.json", JSON.stringify(state, null, 2), "application/json");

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

export function App({
  today = new Date(),
  autoWizard = true,
}: {
  today?: Date;
  autoWizard?: boolean;
}) {
  const current = currentQuarterKey(today);
  const [loaded] = useState(loadInitialState);
  const [vim, dispatch] = useVim(() => initVim(loaded.state, current, loadTab()));
  const { key, mode, cursor } = vim;
  const quarter = quarterOf(vim);
  const todayRef = useRef(today);
  useEffect(() => {
    todayRef.current = today;
  }, [today]);
  const progress = quarterProgress(key, today);
  const prevKey = shiftQuarter(key, -1);
  const [dismissedCarry, setDismissedCarry] = useState<string[]>([]);
  const prevQuarter = vim.data.quarters[prevKey] ?? emptyQuarter();
  const [wizardManual, setWizardManual] = useState(false);
  const [wizardDismissed, setWizardDismissed] = useState<string[]>([]);
  const wizardOpen =
    wizardManual ||
    (autoWizard && progress.phase !== "past" && isBlank(quarter) && !wizardDismissed.includes(key));
  const wizardRef = useRef(wizardOpen);
  useEffect(() => {
    wizardRef.current = wizardOpen;
  }, [wizardOpen]);
  const closeWizard = () => {
    setWizardManual(false);
    setWizardDismissed((d) => [...d, key]);
  };
  const offerCarry =
    !wizardOpen && isBlank(quarter) && hasCarryOver(prevQuarter) && !dismissedCarry.includes(key);
  const [notice, setNotice] = useState(loaded.notice);
  const [hintsSeen, setHintsSeen] = useState(() => loadFlag(SEEN_HINTS_KEY));
  const keyCount = useRef(0);
  const [bannerDismissed, setBannerDismissed] = useState(() => loadFlag(BANNER_KEY));
  const [saveFailed, setSaveFailed] = useState(false);
  const [pendingImport, setPendingImport] = useState<State | null>(null);
  const pendingRef = useRef(pendingImport);
  useEffect(() => {
    pendingRef.current = pendingImport;
  }, [pendingImport]);
  const fileInput = useRef<HTMLInputElement>(null);
  // State that is already in storage (loaded, or written by another tab) must not be written back.
  const synced = useRef(vim.data);

  useEffect(() => {
    if (vim.data === synced.current) return;
    synced.current = vim.data;
    setSaveFailed(!saveState(vim.data));
  }, [vim.data]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== STORAGE_KEY) return;
      const data = loadState();
      synced.current = data;
      dispatch({ type: "replace", data });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [dispatch]);

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const data = parseState(await file.text());
    if (data) setPendingImport(data);
    else setNotice("That file is not a qdoc backup — nothing was changed.");
  };
  const confirmImport = () => {
    if (pendingImport) dispatch({ type: "replace", data: pendingImport });
    setPendingImport(null);
    setNotice("");
  };
  useEffect(() => saveTab(vim.tab), [vim.tab]);

  const update = useCallback(
    (fn: (q: Quarter) => Quarter) => void dispatch({ type: "update", fn }),
    [dispatch],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = eventToKey(e);
      if (!k) return;
      if (wizardRef.current) return;
      if (pendingRef.current) {
        if (k === "Escape") setPendingImport(null);
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      // Enter/Space on a focused control keep their native meaning.
      if ((k === "Enter" || k === " ") && isInteractive(target) && !isTextField(target)) return;
      let out!: ReturnType<typeof dispatch>;
      // Flush synchronously so the field is focused before the next keystroke arrives.
      flushSync(() => {
        out = dispatch({ type: "key", key: k, id: crypto.randomUUID() });
      });
      const { effects, handled, state } = out;
      // The normal-mode hint goes away once the user has clearly found their way around.
      if (handled && ++keyCount.current === HINT_KEYS) {
        saveFlag(SEEN_HINTS_KEY);
        setHintsSeen(true);
      }
      if (handled) e.preventDefault();
      for (const effect of effects) {
        if (effect.type === "export")
          downloadMarkdown(
            state.key,
            quarterToMarkdown(state.key, quarterOf(state), todayRef.current),
          );
        else if (effect.type === "wizard") setWizardManual(true);
        else if (effect.type === "export-json") downloadJson(state.data);
        else fileInput.current?.click();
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
        if (!(el instanceof HTMLSelectElement)) {
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }
    } else if (mode !== "insert" && isEditable(document.activeElement)) {
      document.activeElement.blur();
    }
    el?.scrollIntoView?.({ block: "nearest" });
  }, [mode, vim.tab, cursor.row, cursor.cell, quarter.goals.length, quarter.habits.length]);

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

  const loc = locateIn(quarter, vim.tab, cursor);
  const at = (kind: RowKind) => (loc?.kind === kind ? { index: loc.index, cell: loc.cell } : null);
  const goalsBase = 1;
  const habitsBase = goalsBase + quarter.goals.length;
  const reviewBase = habitsBase + quarter.habits.length;
  const review =
    loc?.kind === "wins"
      ? { index: 0, cell: 0 }
      : loc?.kind === "lessons"
        ? { index: 1, cell: 0 }
        : null;

  const badge = (t: (typeof TABS)[number]) => {
    if (t === "goals") {
      const { done, total } = goalSummary(quarter);
      return total ? `${done}/${total}` : "";
    }
    return t === "habits" && quarter.habits.length ? String(quarter.habits.length) : "";
  };

  return (
    <main
      onFocus={onFocus}
      onBlur={onBlur}
      className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-4 py-8 pb-20 font-serif text-gray-900 sm:px-6 lg:px-10"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 font-sans">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-bold tracking-tight">qdoc</h1>
          <span data-testid="week" className="text-sm text-gray-600">
            {progress.label}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <QuarterSwitcher
            value={key}
            current={current}
            onChange={(k) => dispatch({ type: "goto", key: k })}
          />
          <button
            onClick={() => downloadMarkdown(key, quarterToMarkdown(key, quarter, today))}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 coarse:min-h-11"
          >
            Download .md
          </button>
          <button
            onClick={() => setWizardManual(true)}
            title="Start from a template (:wizard)"
            className={smallButton}
          >
            Wizard
          </button>
          <button
            onClick={() => downloadJson(vim.data)}
            title="Download all quarters as JSON (restore with :import)"
            className={smallButton}
          >
            Backup
          </button>
        </div>
      </header>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        aria-label="Import backup file"
        className="hidden"
        onChange={onImportFile}
      />
      {saveFailed && (
        <p
          role="alert"
          className="-mt-6 rounded bg-red-50 px-3 py-2 font-sans text-sm text-red-800"
        >
          Not saved — storage unavailable or full. Use Backup to keep a copy of your data.
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="-mt-6 flex items-center justify-between gap-3 rounded bg-amber-50 px-3 py-2 font-sans text-sm text-amber-900"
        >
          {notice}
          <button onClick={() => setNotice("")} className={smallButton}>
            Dismiss
          </button>
        </p>
      )}
      {!bannerDismissed && (
        <p className="-mt-6 flex items-center justify-between gap-3 rounded bg-gray-100 px-3 py-2 font-sans text-sm text-gray-800">
          Keyboard-first: press ? for keys · o add · i edit · Esc done · 1–4 tabs
          <button
            onClick={() => {
              saveFlag(BANNER_KEY);
              setBannerDismissed(true);
            }}
            className={`${smallButton} shrink-0 whitespace-nowrap`}
          >
            Got it
          </button>
        </p>
      )}
      {offerCarry && (
        <p className="-mt-6 flex flex-wrap items-center gap-3 rounded bg-blue-50 px-3 py-2 font-sans text-sm text-blue-900">
          Carry over from {formatQuarterKey(prevKey)}? Open goals and habits are copied (or type
          :carry).
          <button
            onClick={() => dispatch({ type: "carry", id: crypto.randomUUID() })}
            className={`${smallButton} bg-blue-100`}
          >
            Carry over
          </button>
          <button
            onClick={() => setDismissedCarry([...dismissedCarry, key])}
            className={smallButton}
          >
            Not now
          </button>
        </p>
      )}
      {pendingImport && (
        <div
          role="alertdialog"
          aria-label="Confirm import"
          className="-mt-6 flex flex-wrap items-center gap-3 rounded bg-amber-50 px-3 py-2 font-sans text-sm text-amber-900"
        >
          Replace all data with the backup ({Object.keys(pendingImport.quarters).length} quarters)?
          <button onClick={confirmImport} className={`${smallButton} bg-amber-200`}>
            Replace
          </button>
          <button onClick={() => setPendingImport(null)} className={smallButton}>
            Cancel
          </button>
        </div>
      )}
      <nav
        role="tablist"
        aria-label="Sections"
        className="-mt-6 flex gap-1 overflow-x-auto border-b border-gray-200 font-sans"
      >
        {TABS.map((t, i) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={vim.tab === t}
            aria-controls="tabpanel"
            tabIndex={vim.tab === t ? 0 : -1}
            onClick={() => dispatch({ type: "tab", tab: t })}
            className={`flex shrink-0 items-baseline gap-1.5 border-b-2 px-3 py-2 coarse:min-h-11 coarse:items-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${vim.tab === t ? "border-gray-900 font-semibold text-gray-900" : "border-transparent text-gray-600 hover:text-gray-900"}`}
          >
            <span className="text-xs text-gray-600">{i + 1}</span>
            {TAB_LABEL[t]}
            {badge(t) && <span className="text-xs text-gray-600">{badge(t)}</span>}
          </button>
        ))}
      </nav>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${vim.tab}`}>
        {vim.tab === "theme" && (
          <ThemeSection quarter={quarter} update={update} focused={loc?.kind === "theme"} />
        )}
        {vim.tab === "goals" && (
          <GoalsSection
            quarter={quarter}
            update={update}
            focused={at("goal")}
            rowBase={goalsBase}
          />
        )}
        {vim.tab === "habits" && (
          <HabitsSection
            quarter={quarter}
            update={update}
            focused={at("habit")}
            progress={progress}
            rowBase={habitsBase}
          />
        )}
        {vim.tab === "review" && (
          <ReviewSection
            quarter={quarter}
            update={update}
            focused={review}
            rowBase={reviewBase}
            week={progress.week}
          />
        )}
      </div>
      <StatusLine
        showHint={!hintsSeen}
        vim={vim}
        onHelp={() => dispatch({ type: "key", key: "?", id: "" })}
      />
      {wizardOpen && (
        <Wizard
          quarterKey={key}
          prevKey={prevKey}
          carry={
            isBlank(quarter) && hasCarryOver(prevQuarter)
              ? {
                  goals: carryOver(prevQuarter, () => "").goals.length,
                  habits: prevQuarter.habits.length,
                }
              : null
          }
          replacing={!isBlank(quarter)}
          onCarry={() => {
            dispatch({ type: "carry", id: crypto.randomUUID() });
            closeWizard();
          }}
          onApply={(fn) => {
            update(fn);
            dispatch({ type: "tab", tab: "goals" });
          }}
          onClose={closeWizard}
        />
      )}
      {vim.help && <HelpOverlay onClose={() => dispatch({ type: "key", key: "Escape", id: "" })} />}
    </main>
  );
}
