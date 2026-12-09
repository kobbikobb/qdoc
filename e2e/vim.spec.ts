import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("populate a whole quarter with the keyboard only", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  const kb = page.keyboard;

  await kb.type("iDeep work");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Escape");
  await expect(mode).toHaveText("-- NORMAL --");

  await kb.type("oRun a marathon");
  await kb.press("Alt+ArrowRight");
  await kb.type("42k");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Escape");
  await kb.type("xx");
  await kb.type("oWrite a book");
  await kb.press("Escape");
  await kb.type("x");
  await kb.type("oSecret goal");
  await kb.press("Escape");

  await expect(page.getByLabel("Goal 1 target")).toHaveValue("42k");
  await expect(page.getByRole("button", { name: "Goal 1 status: Done" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Goal 2 status: In progress" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Goal 3 status: Not started" })).toBeVisible();

  await kb.type("Go");
  await kb.type("Gym");
  await kb.press("Escape");
  await kb.type("ll");
  await kb.type("x");
  await kb.type("lx");
  await kb.type("lxx");
  await expect(page.getByRole("button", { name: "Habit 1 week 1: 1 of 3" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Habit 1 week 2: 1 of 3" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Habit 1 week 3: 2 of 3" })).toBeVisible();
  await kb.type("hhh+");
  await expect(page.getByLabel("Habit 1 weekly target")).toHaveValue("4");

  await kb.type("k");
  await kb.type("dd");
  await expect(page.getByLabel("Goal 3 title")).toHaveCount(0);
  await kb.type("u");
  await expect(page.getByLabel("Goal 3 title")).toHaveValue("Secret goal");

  await kb.type("gg");
  await kb.type("]]]]]]");
  await kb.type("i");
  await kb.type("Shipped it");
  await kb.press("Escape");

  await page.reload();
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Deep work");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Write a book");
  await expect(page.getByLabel("Goal 3 title")).toHaveValue("Secret goal");
  await expect(page.getByLabel("Habit 1 name")).toHaveValue("Gym");
  await expect(page.getByLabel("Wins")).toHaveValue("Shipped it");

  const download = page.waitForEvent("download");
  await kb.type(":export");
  await kb.press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("qdoc.md");
  const md = await readFile((await file.path())!, "utf8");
  expect(md).toContain("Goals: 1/3 done, 1 in progress");
  expect(md).toContain("- [x] Run a marathon — target: 42k");
  expect(md).toContain("- [~] Write a book\n");
  expect(md).toContain("- [ ] Secret goal\n");
  expect(md).toContain("| Gym | 4 | 1 | 1 | 2 |");
});

test("help overlay, quarter switching and no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await expect(page.getByTestId("mode")).toHaveText("-- NORMAL --");
  await page.keyboard.type("?");
  await expect(page.getByRole("dialog", { name: "Keyboard help" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.type("gt");
  await expect(page.getByText(/^Q[1-4] \d{4}$/)).toBeVisible();
  await page.keyboard.type("T");
  await page.getByRole("button", { name: "+ Add habit" }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("type through the document with Ctrl/Alt+Arrow without leaving INSERT", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  const kb = page.keyboard;

  await kb.type("o");
  await kb.press("Escape");
  await kb.type("o");
  await kb.press("Escape");
  await kb.type("Go");

  await kb.press("Escape");
  await kb.type("gg");

  await kb.type("i");
  await kb.type("Deep work");
  await kb.press("Control+ArrowDown");
  await kb.type("Run a marathon");
  await kb.press("Alt+ArrowRight");
  await kb.type("40 pages");
  await kb.press("Control+ArrowDown");
  await kb.type("Write a book");
  await kb.press("Alt+ArrowDown");
  await kb.type("Gym");
  await kb.press("Control+ArrowRight");
  await kb.type("5");
  await kb.press("Alt+ArrowDown");
  await kb.type("Shipped");
  await kb.press("Alt+ArrowDown");
  await kb.type("Learned");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Control+ArrowUp");
  await kb.type(" it");
  await kb.press("Escape");
  await expect(mode).toHaveText("-- NORMAL --");

  await page.reload();
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Deep work");
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Run a marathon");
  await expect(page.getByLabel("Goal 1 target")).toHaveValue("40 pages");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Write a book");
  await expect(page.getByLabel("Habit 1 name")).toHaveValue("Gym");
  await expect(page.getByLabel("Habit 1 weekly target")).toHaveValue("5");
  await expect(page.getByLabel("Wins")).toHaveValue("Shipped it");
  await expect(page.getByLabel("Lessons")).toHaveValue("Learned");
});

test("Ctrl/Alt+J K H L navigate in INSERT mode", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  const kb = page.keyboard;

  await kb.type("o");
  await kb.type("Run");
  await kb.press("Control+l");
  await kb.type("10k");
  await kb.press("Alt+h");
  await kb.type("ning");
  await kb.press("Control+k");
  await kb.type("Theme");
  await kb.press("Alt+j");
  await kb.press("Control+j");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Escape");

  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Theme");
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Running");
  await expect(page.getByLabel("Goal 1 target")).toHaveValue("10k");
});
