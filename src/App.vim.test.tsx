import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { loadState } from "./storage";

const today = new Date(2027, 1, 10);
const saved = () => loadState().quarters["2027-Q1"];
const mode = () => screen.getByTestId("mode").textContent;

beforeEach(() => localStorage.clear());

test("populates a quarter using only the keyboard", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  expect(mode()).toBe("-- NORMAL --");

  await user.keyboard("iFocus{Escape}");
  expect(mode()).toBe("-- NORMAL --");
  expect(document.activeElement).toBe(document.body);

  await user.keyboard("oRun{Escape}3+x");
  await user.keyboard("oRead{Escape}");
  await user.keyboard("Go");
  await user.keyboard("Gym{Escape}lll");
  expect(screen.getByTestId("position").textContent).toBe("Habit 1/1 · cell 4/15");
  await user.keyboard("xx");
  await user.keyboard("Gkiwin{Escape}");

  expect(saved()).toMatchObject({ theme: "Focus", wins: "win" });
  expect(saved().goals).toMatchObject([
    { title: "Run", progress: 100, done: true },
    { title: "Read", progress: 0 },
  ]);
  expect(saved().habits[0]).toMatchObject({ name: "Gym" });
  expect(saved().habits[0].weeks[1]).toBe(2);
});

test("typing in INSERT never triggers commands; pending and help are shown", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  await user.keyboard("i");
  expect(mode()).toBe("-- INSERT --");
  await user.keyboard("jjdd??:");
  expect((screen.getByLabelText("Theme") as HTMLInputElement).value).toBe("jjdd??:");
  await user.keyboard("{Escape}3d");
  expect(screen.getByTestId("pending").textContent).toBe("3d");
  await user.keyboard("{Escape}?");
  expect(screen.getByRole("dialog", { name: "Keyboard help" })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Ctrl/Alt+Arrow types through fields without leaving INSERT", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  await user.keyboard("iT{Escape}oGoal{Alt>}{ArrowRight}{/Alt}");
  expect(document.activeElement).toBe(screen.getByLabelText("Goal 1 percent"));
  await user.keyboard("55{Control>}{ArrowDown}{/Control}W");
  expect(mode()).toBe("-- INSERT --");
  expect(saved()).toMatchObject({ theme: "T", wins: "W" });
  expect(saved().goals[0]).toMatchObject({ title: "Goal", progress: 55 });
  await user.keyboard("{Control>}{ArrowUp}{/Control}");
  expect(document.activeElement).toBe(screen.getByLabelText("Goal 1 title"));
});

test("quarter switching, undo and the export command", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const user = userEvent.setup();
  render(<App today={today} />);
  await user.keyboard("gt");
  expect(screen.getByText("Q2 2027")).toBeTruthy();
  await user.keyboard("T");
  expect(screen.getByText("Q1 2027")).toBeTruthy();
  await user.keyboard("o{Escape}dd");
  expect(saved().goals).toEqual([]);
  await user.keyboard("u");
  expect(saved().goals).toHaveLength(1);
  await user.keyboard(":export{Enter}");
  expect(click).toHaveBeenCalledOnce();
  expect(mode()).toBe("-- NORMAL --");
});

test("leaves browser shortcuts and native control activation alone", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  await user.keyboard("{Control>}c{/Control}");
  expect(screen.getByTestId("pending").textContent).toBe("");
  await user.keyboard("{Tab}");
  const prev = screen.getByRole("button", { name: "Previous quarter" });
  expect(document.activeElement).toBe(prev);
  await user.keyboard("{Enter}");
  expect(screen.getByText("Q4 2026")).toBeTruthy();
  expect(mode()).toBe("-- NORMAL --");
});

test("clicking a text field enters INSERT and clicking elsewhere returns to NORMAL", async () => {
  const user = userEvent.setup();
  render(<App today={today} />);
  await user.click(screen.getByLabelText("Theme"));
  expect(mode()).toBe("-- INSERT --");
  await user.click(screen.getByRole("button", { name: "Next quarter" }));
  expect(mode()).toBe("-- NORMAL --");
});
