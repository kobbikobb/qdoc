import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import {
  BANNER_KEY,
  emptyState,
  loadFlag,
  loadState,
  SEEN_HINTS_KEY,
  STORAGE_KEY,
} from "./storage";

const today = new Date(2027, 1, 10);
const saved = () => loadState().quarters["2027-Q1"];

const openTab = (name: string | RegExp) => userEvent.click(screen.getByRole("tab", { name }));

beforeEach(() => localStorage.clear());

test("tabs: goals by default, one panel at a time, mouse switching persists", async () => {
  const { unmount } = render(<App today={today} autoWizard={false} />);
  expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
    "1Theme",
    "2Goals",
    "3Habits",
    "4Review",
  ]);
  expect(screen.getByRole("tab", { name: /Goals/ }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("tabpanel")).toBeTruthy();
  expect(screen.queryByLabelText("Theme")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "+ Add goal" }));
  expect(screen.getByRole("tab", { name: /Goals/ }).textContent).toBe("2Goals0/1");
  await openTab(/Habits/);
  expect(screen.queryByLabelText("Goal 1 title")).toBeNull();
  unmount();
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByRole("tab", { name: /Habits/ }).getAttribute("aria-selected")).toBe("true");
});

test("defaults to the current quarter and edits theme and review", async () => {
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByText("Q1 2027")).toBeTruthy();
  await openTab(/Theme/);
  await userEvent.type(screen.getByLabelText("Theme"), "Focus");
  await openTab(/Review/);
  await userEvent.type(screen.getByLabelText("Wins"), "W");
  await userEvent.type(screen.getByLabelText("Lessons"), "L");
  expect(saved()).toMatchObject({ theme: "Focus", wins: "W", lessons: "L" });
});

test("adds, edits, completes and deletes a goal", async () => {
  render(<App today={today} autoWizard={false} />);
  await userEvent.click(screen.getByRole("button", { name: "+ Add goal" }));
  await userEvent.type(screen.getByLabelText("Goal 1 title"), "Run");
  expect(saved().goals[0]).toMatchObject({ title: "Run", status: "not-started" });
  const status = () => screen.getByRole("button", { name: /Goal 1 status/ });
  await userEvent.click(status());
  expect(status().getAttribute("aria-label")).toBe(
    "Goal 1 status: In progress. Activate to change",
  );
  await userEvent.click(status());
  expect(saved().goals[0].status).toBe("done");
  expect(screen.getByLabelText("Goals done").textContent).toBe("1/1 done · 0 in progress");
  await userEvent.click(screen.getByLabelText("Delete goal 1"));
  expect(saved().goals).toEqual([]);
});

test("adds a habit, ticks weeks, changes target and deletes", async () => {
  render(<App today={today} autoWizard={false} />);
  await openTab(/Habits/);
  await userEvent.click(screen.getByRole("button", { name: "+ Add habit" }));
  await userEvent.type(screen.getByLabelText("Habit 1 name"), "Gym");
  const week = () => screen.getByRole("button", { name: /Habit 1 week 2:/ });
  await userEvent.click(week());
  expect(week().getAttribute("aria-label")).toBe("Habit 1 week 2: 1 of 3");
  await userEvent.selectOptions(screen.getByLabelText("Habit 1 weekly target"), "1");
  expect(saved().habits[0]).toMatchObject({ name: "Gym", target: 1 });
  expect(saved().habits[0].weeks[1]).toBe(1);
  await userEvent.click(screen.getByLabelText("Delete habit 1"));
  expect(saved().habits).toEqual([]);
});

test("switches quarters independently and returns to today", async () => {
  render(<App today={today} autoWizard={false} />);
  await openTab(/Theme/);
  await userEvent.type(screen.getByLabelText("Theme"), "Now");
  await userEvent.click(screen.getByRole("button", { name: "Next quarter" }));
  expect(screen.getByText("Q2 2027")).toBeTruthy();
  expect((screen.getByLabelText("Theme") as HTMLInputElement).value).toBe("");
  await userEvent.click(screen.getByRole("button", { name: "Previous quarter" }));
  await userEvent.click(screen.getByRole("button", { name: "Previous quarter" }));
  expect(screen.getByText("Q4 2026")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Today" }));
  expect((screen.getByLabelText("Theme") as HTMLInputElement).value).toBe("Now");
});

test("download exports the current quarter as qdoc.md", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<App today={today} autoWizard={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Download .md" }));
  expect(click).toHaveBeenCalledOnce();
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
});

test("a failing save shows an alert and does not crash", async () => {
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  render(<App today={today} autoWizard={false} />);
  await userEvent.click(screen.getByRole("button", { name: "+ Add goal" }));
  expect(screen.getByRole("alert").textContent).toContain("Not saved");
  spy.mockRestore();
});

test("corrupt data is kept aside and not overwritten until the user edits", async () => {
  localStorage.setItem(STORAGE_KEY, "{nope");
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByText(/could not be read/)).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toBe("{nope");
  await userEvent.click(screen.getByRole("button", { name: "+ Add goal" }));
  expect(localStorage.getItem(STORAGE_KEY)).not.toBe("{nope");
  await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
});

test("changes from another tab are loaded and not written back", async () => {
  render(<App today={today} autoWizard={false} />);
  const other = {
    version: 3,
    quarters: { "2027-Q1": { goals: [{ id: "g", title: "Remote", status: "done" }] } },
  };
  const spy = vi.spyOn(Storage.prototype, "setItem");
  localStorage.setItem(STORAGE_KEY, JSON.stringify(other));
  spy.mockClear();
  fireEvent(window, new StorageEvent("storage", { key: STORAGE_KEY }));
  expect(await screen.findByDisplayValue("Remote")).toBeTruthy();
  expect(spy).not.toHaveBeenCalledWith(STORAGE_KEY, expect.anything());
  fireEvent(window, new StorageEvent("storage", { key: "other" }));
  spy.mockRestore();
});

test("import asks for confirmation before replacing data", async () => {
  render(<App today={today} autoWizard={false} />);
  const input = screen.getByLabelText("Import backup file");
  const bad = new File(["{nope"], "x.json", { type: "application/json" });
  await userEvent.upload(input, bad);
  expect(await screen.findByText(/not a qdoc backup/)).toBeTruthy();
  const good = new File(
    [
      JSON.stringify({
        version: 3,
        quarters: { "2027-Q1": { goals: [{ id: "g", title: "Imported" }] } },
      }),
    ],
    "b.json",
    { type: "application/json" },
  );
  await userEvent.upload(input, good);
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
  expect(screen.queryByDisplayValue("Imported")).toBeNull();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("alertdialog")).toBeNull();
  await userEvent.upload(input, good);
  await userEvent.click(await screen.findByRole("button", { name: "Replace" }));
  expect(await screen.findByDisplayValue("Imported")).toBeTruthy();
  expect(saved().goals[0].title).toBe("Imported");
});

test("backup and :export json download all data; the help button opens help", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  click.mockClear();
  render(<App today={today} autoWizard={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Backup" }));
  (document.activeElement as HTMLElement).blur();
  await userEvent.keyboard(":export json{Enter}");
  expect(click).toHaveBeenCalledTimes(2);
  await userEvent.keyboard(":import{Enter}");
  await userEvent.click(screen.getByRole("button", { name: "Show keyboard help" }));
  expect(screen.getByRole("dialog", { name: "Keyboard help" })).toBeTruthy();
  expect(emptyState().version).toBe(3);
});

test("header shows the week; past and future quarters say so", async () => {
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByTestId("week").textContent).toBe("Week 6 of 13");
  await userEvent.click(screen.getByRole("button", { name: "Previous quarter" }));
  expect(screen.getByTestId("week").textContent).toBe("Ended");
  await userEvent.click(screen.getByRole("button", { name: "Next quarter" }));
  await userEvent.click(screen.getByRole("button", { name: "Next quarter" }));
  expect(screen.getByTestId("week").textContent).toBe("Starts Apr 1, 2027");
});

test("habits show met-of-elapsed, empty states, and the goals hint", async () => {
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByText(/No goals yet — press/)).toBeTruthy();
  for (let i = 0; i < 6; i++)
    await userEvent.click(screen.getByRole("button", { name: "+ Add goal" }));
  expect(screen.getByText("Fewer goals get finished.")).toBeTruthy();
  expect(screen.getAllByPlaceholderText(/10 paying customers/)).toHaveLength(6);
  await openTab(/Habits/);
  expect(screen.getByText(/No habits yet — press/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "+ Add habit" }));
  expect(screen.getByText("met 0 of 6 weeks")).toBeTruthy();
  await openTab(/Review/);
  expect(screen.getByText(/Midpoint check/)).toBeTruthy();
  expect(screen.getByPlaceholderText("Which goal moved most, and why?")).toBeTruthy();
});

test("offers to carry over from the previous quarter", async () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 3,
      quarters: { "2026-Q4": { goals: [{ id: "g", title: "Old goal", status: "in-progress" }] } },
    }),
  );
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByText(/Carry over from Q4 2026\?/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Not now" }));
  expect(screen.queryByText(/Carry over from/)).toBeNull();
  await userEvent.keyboard(":carry{Enter}");
  expect(((await screen.findByLabelText("Goal 1 title")) as HTMLTextAreaElement).value).toBe(
    "Old goal",
  );
  expect(saved().goals[0].status).toBe("not-started");
});

test("the carry prompt button copies and then disappears", async () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 3,
      quarters: { "2026-Q4": { goals: [{ id: "g", title: "Old", status: "not-started" }] } },
    }),
  );
  render(<App today={today} autoWizard={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Carry over" }));
  expect(screen.queryByText(/Carry over from/)).toBeNull();
  expect(saved().goals).toHaveLength(1);
});

test("first-run banner is dismissible and stays dismissed", async () => {
  const { unmount } = render(<App today={today} autoWizard={false} />);
  expect(screen.getByText(/Keyboard-first: press \? for keys/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Got it" }));
  expect(screen.queryByText(/Keyboard-first/)).toBeNull();
  expect(loadFlag(BANNER_KEY)).toBe(true);
  unmount();
  render(<App today={today} autoWizard={false} />);
  expect(screen.queryByText(/Keyboard-first/)).toBeNull();
});

test("status line hints: INSERT always, NORMAL until the user has used keys a while", async () => {
  render(<App today={today} autoWizard={false} />);
  expect(screen.getByText(/j\/k move · i edit/)).toBeTruthy();
  await userEvent.keyboard("o");
  expect(screen.getByText("Esc done · Ctrl/Alt+↓ next · Ctrl/Alt+→ field")).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("j".repeat(30));
  expect(screen.queryByText(/j\/k move · i edit/)).toBeNull();
  expect(loadFlag(SEEN_HINTS_KEY)).toBe(true);
});

test("exports are named after the quarter and the message says so", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  render(<App today={today} autoWizard={false} />);
  await userEvent.keyboard(":wq{Enter}");
  expect(names).toEqual(["qdoc-2027-Q1.md"]);
  expect(screen.getByText("Exported qdoc-2027-Q1.md")).toBeTruthy();
  await userEvent.keyboard("ZZ");
  expect(names).toHaveLength(2);
});

test("help starts with a quick start", async () => {
  render(<App today={today} autoWizard={false} />);
  await userEvent.keyboard("?");
  expect(screen.getByText("Quick start")).toBeTruthy();
});

test("a blank quarter opens the wizard; picking a mission fills theme, goals and habits", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  const dialog = screen.getByRole("dialog", { name: "Quarter setup wizard" });
  expect(dialog.textContent).toContain("primary mission");
  expect(dialog.textContent).not.toContain("Copy from");
  await user.keyboard("{ArrowDown}{Enter}");
  expect(screen.getByRole("heading", { name: "Get stronger" })).toBeTruthy();
  await user.click(screen.getByLabelText("Goal 1").closest("label")!.querySelector("input")!);
  await user.click(screen.getByRole("button", { name: "Use this plan" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(saved().theme).toBe("Strength first");
  expect(saved().goals).toHaveLength(2);
  expect(saved().habits[0]).toMatchObject({ name: "Strength training", target: 3 });
});

test("Esc skips the wizard, :wizard restarts it, and a previous quarter can be copied", async () => {
  const user = userEvent.setup();
  const state = emptyState();
  state.quarters["2026-Q4"] = {
    theme: "",
    goals: [{ id: "g", title: "Ship", status: "in-progress" }],
    habits: [{ id: "h", name: "Gym", target: 3, weeks: Array(13).fill(1) }],
    wins: "",
    lessons: "",
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render(<App today={today} />);
  expect(screen.getByRole("button", { name: /Copy from Q4 2026/ })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.keyboard(":wizard{Enter}");
  await user.click(screen.getByRole("button", { name: /Copy from Q4 2026/ }));
  expect(saved().goals).toMatchObject([{ title: "Ship", status: "not-started" }]);
  expect(saved().habits[0].name).toBe("Gym");
  await user.click(screen.getByRole("button", { name: "Wizard" }));
  expect(screen.queryByRole("button", { name: /Copy from/ })).toBeNull();
});
