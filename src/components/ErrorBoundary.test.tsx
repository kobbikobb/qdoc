import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary";
import { TAB_KEY } from "../storage";

let broken = true;
function Bomb() {
  if (broken) throw new Error("boom");
  return <p>fine</p>;
}

test("shows a safe fallback and can reset the view without touching data", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.setItem("qdoc:state", "keep");
  localStorage.setItem(TAB_KEY, "habits");
  render(
    <ErrorBoundary>
      <Bomb />
    </ErrorBoundary>,
  );
  expect(screen.getByRole("alert").textContent).toContain("data is still saved");
  broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Reset view" }));
  expect(screen.getByText("fine")).toBeTruthy();
  expect(localStorage.getItem(TAB_KEY)).toBeNull();
  expect(localStorage.getItem("qdoc:state")).toBe("keep");
});
