import { beforeEach, expect, test } from "vitest";
import { DEFAULT_DOC, loadDoc, saveDoc } from "./storage";

beforeEach(() => localStorage.clear());

test("loads the default doc when nothing is stored", () => {
  expect(loadDoc()).toBe(DEFAULT_DOC);
});

test("round-trips a saved doc", () => {
  saveDoc("# mine\n- [x] done\n");
  expect(loadDoc()).toBe("# mine\n- [x] done\n");
});
