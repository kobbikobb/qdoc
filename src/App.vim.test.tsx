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
  render(<App today={today} autoWizard={false} />);
  expect(mode()).toBe("-- NORMAL --");

  await user.keyboard("1iFocus{Escape}");
  expect(mode()).toBe("-- NORMAL --");
  expect(document.activeElement).toBe(document.body);

  await user.keyboard("2oRun{Escape}xx");
  await user.keyboard("oRead{Escape}");
  expect(screen.getByTestId("position").textContent).toBe("Goals · row 2/2 · cell 2/2");
  await user.keyboard("3oGym{Escape}lll");
  expect(screen.getByTestId("position").textContent).toBe("Habits · row 1/1 · cell 4/15");
  await user.keyboard("xx");
  await user.keyboard("4Gkiwin{Escape}");

  expect(saved()).toMatchObject({ theme: "Focus", wins: "win" });
  expect(saved().goals).toMatchObject([
    { title: "Run", status: "done" },
    { title: "Read", status: "not-started" },
  ]);
  expect(saved().habits[0]).toMatchObject({ name: "Gym" });
  expect(saved().habits[0].weeks[1]).toBe(2);
});

test("typing in INSERT never triggers commands; pending and help are shown", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("1i");
  expect(mode()).toBe("-- INSERT --");
  await user.keyboard("jjdd??:");
  expect((screen.getByLabelText("Theme") as HTMLInputElement).value).toBe("jjdd??:");
  await user.keyboard("{Escape}5d");
  expect(screen.getByTestId("pending").textContent).toBe("5d");
  await user.keyboard("{Escape}?");
  expect(screen.getByRole("dialog", { name: "Keyboard help" })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Ctrl/Alt+Arrow types through fields without leaving INSERT", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("oGoal{Alt>}{ArrowDown}{/Alt}");
  expect(document.activeElement).toBe(screen.getByLabelText("Goal 1 title"));
  await user.keyboard("{Control>}j{/Control}{Control>}j{/Control}");
  expect(document.activeElement).toBe(screen.getByLabelText("Goal 1 title"));
  await user.keyboard("!{Escape}o{Control>}k{/Control}ab");
  expect(mode()).toBe("-- INSERT --");
  expect(saved().goals[0].title).toBe("Goal!ab");
  await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
  expect(document.activeElement).toBe(screen.getByLabelText("Goal 1 title"));
});

test("quarter switching, undo and the export command", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("gt");
  expect(screen.getByText("Q2 2027")).toBeTruthy();
  expect(screen.getByTestId("position").textContent).toBe("Goals · empty");
  await user.keyboard("T");
  expect(screen.getByText("Q1 2027")).toBeTruthy();
  await user.keyboard("oA{Escape}dd");
  expect(saved().goals).toEqual([]);
  await user.keyboard("u");
  expect(saved().goals).toHaveLength(1);
  await user.keyboard(":export{Enter}");
  expect(click).toHaveBeenCalledOnce();
  expect(mode()).toBe("-- NORMAL --");
});

test("leaves browser shortcuts and native control activation alone", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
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
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("1");
  await user.click(screen.getByLabelText("Theme"));
  expect(mode()).toBe("-- INSERT --");
  await user.click(screen.getByRole("button", { name: "Next quarter" }));
  expect(mode()).toBe("-- NORMAL --");
});

test("1-4 and ]] [[ jump to section headings, counts keep extending", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  const heading = () => document.activeElement?.textContent;
  await user.keyboard("4");
  expect(heading()).toBe("Review");
  await user.keyboard("[[[[");
  expect(heading()).toBe("Habits");
  expect(screen.getByTestId("position").textContent).toBe("Habits · empty");
  await user.keyboard("]]]]");
  expect(heading()).toBe("Review");
  await user.keyboard("51");
  expect(screen.getByTestId("pending").textContent).toBe("51");
  expect(heading()).toBe("Review");
  await user.keyboard("{Escape}1");
  expect(heading()).toBe("Theme");
  expect(screen.getByTestId("position").textContent).toBe("Theme · row 1/1");
});

test("deleting a goal does not move the Vim cursor to a different habit", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("2oRun{Escape}3oWalk{Escape}oRead{Escape}3");
  await user.click(screen.getByRole("button", { name: "Delete goal 1" }));
  expect(screen.getByTestId("position").textContent).toBe("Habits · row 1/2 · cell 1/15");
  await user.keyboard("dd");
  expect(saved().habits.map((habit) => habit.name)).toEqual(["Read"]);
});

test("Down/Ctrl-Down in INSERT on a new habit moves on instead of doing nothing", async () => {
  const user = userEvent.setup();
  render(<App today={today} autoWizard={false} />);
  await user.keyboard("3oGym{ArrowDown}");
  expect(screen.getByTestId("position").textContent).toBe("Habits · row 1/1 · cell 2/15");
  await user.keyboard("{Escape}");
  await user.keyboard("oRun{Escape}ggi{ArrowDown}");
  expect(screen.getByLabelText("Habit 2 name")).toBe(document.activeElement);
  await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
  expect(screen.getByLabelText("Habit 1 name")).toBe(document.activeElement);
});
