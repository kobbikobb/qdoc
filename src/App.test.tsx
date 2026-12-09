import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { loadDoc, saveDoc } from "./storage";

beforeEach(() => localStorage.clear());

test("renders headings, goals and progress from the markdown", () => {
  saveDoc("# Plan\n## Sub\n### H3\nnote\n\n- [x] a\n- [ ] b\n");
  render(<App />);
  expect(screen.getByRole("heading", { name: "Plan", level: 2 })).toBeTruthy();
  expect((screen.getByRole("checkbox", { name: "a" }) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByRole("checkbox", { name: "b" }) as HTMLInputElement).checked).toBe(false);
  expect(screen.getByText("note")).toBeTruthy();
  expect(screen.getByLabelText("Progress").textContent).toBe("1/2 done");
});

test("toggling a goal updates markdown and storage", async () => {
  saveDoc("- [ ] a\n");
  render(<App />);
  await userEvent.click(screen.getByRole("checkbox", { name: "a" }));
  expect(loadDoc()).toBe("- [x] a\n");
  expect(screen.getByLabelText("Progress").textContent).toBe("1/1 done");
});

test("adds a goal with Enter", async () => {
  saveDoc("# Q\n");
  render(<App />);
  await userEvent.type(screen.getByLabelText("New goal"), "ship it{Enter}");
  expect(loadDoc()).toBe("# Q\n- [ ] ship it\n");
  expect(screen.getByRole("checkbox", { name: "ship it" })).toBeTruthy();
  expect(screen.getByLabelText("New goal")).toHaveProperty("value", "");
});

test("edit mode lets the user change raw text and persists it", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Edit text" }));
  const doc = screen.getByLabelText("Document");
  await userEvent.clear(doc);
  await userEvent.type(doc, "hello");
  expect(loadDoc()).toBe("hello");
  await userEvent.click(screen.getByRole("button", { name: "Done editing" }));
  expect(screen.getByText("hello")).toBeTruthy();
});

test("download button exports the document as qdoc.md", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Download .md" }));
  expect(click).toHaveBeenCalledOnce();
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
});
