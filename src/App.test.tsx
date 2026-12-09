import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { loadDoc } from "./storage";

beforeEach(() => localStorage.clear());

test("typing updates and persists the document", async () => {
  render(<App />);
  const doc = screen.getByLabelText("Document");
  await userEvent.clear(doc);
  await userEvent.type(doc, "hello");
  expect(loadDoc()).toBe("hello");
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
