import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { loadState } from "./storage";

const today = new Date(2027, 1, 10);
const saved = () => loadState().quarters["2027-Q1"];

const openTab = (name: string | RegExp) => userEvent.click(screen.getByRole("tab", { name }));

beforeEach(() => localStorage.clear());

test("tabs: goals by default, one panel at a time, mouse switching persists", async () => {
  const { unmount } = render(<App today={today} />);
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
  render(<App today={today} />);
  expect(screen.getByRole("tab", { name: /Habits/ }).getAttribute("aria-selected")).toBe("true");
});

test("defaults to the current quarter and edits theme and review", async () => {
  render(<App today={today} />);
  expect(screen.getByText("Q1 2027")).toBeTruthy();
  await openTab(/Theme/);
  await userEvent.type(screen.getByLabelText("Theme"), "Focus");
  await openTab(/Review/);
  await userEvent.type(screen.getByLabelText("Wins"), "W");
  await userEvent.type(screen.getByLabelText("Lessons"), "L");
  expect(saved()).toMatchObject({ theme: "Focus", wins: "W", lessons: "L" });
});

test("adds, edits, completes and deletes a goal", async () => {
  render(<App today={today} />);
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
  render(<App today={today} />);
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
  render(<App today={today} />);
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
  render(<App today={today} />);
  await userEvent.click(screen.getByRole("button", { name: "Download .md" }));
  expect(click).toHaveBeenCalledOnce();
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
});
