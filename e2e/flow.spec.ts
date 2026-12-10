import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("fill in a quarter with the mouse, persist across reload, download markdown", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: /Theme/ }).click();
  await page.getByLabel("Theme", { exact: true }).fill("Deep work");

  await page.getByRole("tab", { name: /Goals/ }).click();
  await page.getByRole("button", { name: "+ Add goal" }).click();
  await page.getByLabel("Goal 1 title").fill("Run a marathon");
  await page.getByRole("button", { name: "Goal 1 status: Not started" }).click();
  await page.getByRole("button", { name: "Goal 1 status: In progress" }).click();

  await page.getByRole("tab", { name: /Habits/ }).click();
  await page.getByRole("button", { name: "+ Add habit" }).click();
  await page.getByLabel("Habit 1 name").fill("Gym");
  await page.getByRole("button", { name: /Habit 1 week 1:/ }).click();

  await page.reload();
  await expect(page.getByRole("tab", { name: /Habits/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Habit 1 name")).toHaveValue("Gym");
  await expect(page.getByRole("button", { name: "Habit 1 week 1: 1 of 3" })).toBeVisible();
  await page.getByRole("tab", { name: /Goals/ }).click();
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Run a marathon");
  await expect(page.getByRole("button", { name: "Goal 1 status: Done" })).toBeVisible();
  await page.getByRole("tab", { name: /Theme/ }).click();
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Deep work");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .md" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^qdoc-\d{4}-Q[1-4]\.md$/);
  const md = await readFile((await file.path())!, "utf8");
  expect(md).toContain("- [x] Run a marathon\n");
  expect(md).toMatch(/\| Gym \| 3 \| (\d+\/\d+|—) \| 1 \|/);
  expect(md).toMatch(/^---\nquarter: Q\d \d{4}\nexported: \d{4}-\d\d-\d\d\n---/);
});
