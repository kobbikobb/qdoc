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
  await kb.press("Escape");
  await kb.type("4+x");
  await kb.type("oWrite a book");
  await kb.press("Escape");
  await kb.type("5+");
  await kb.type("oSecret goal");
  await kb.press("Escape");

  await expect(page.getByLabel("Goal 1 progress")).toHaveValue("100");
  await expect(page.getByLabel("Goal 1 done")).toBeChecked();
  await expect(page.getByLabel("Goal 2 progress")).toHaveValue("50");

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
  expect(md).toContain("- [x] Run a marathon (100%)");
  expect(md).toContain("- [ ] Write a book (50%)");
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
