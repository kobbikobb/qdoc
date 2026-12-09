import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("fill in a quarter, persist across reload, download markdown", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Theme", { exact: true }).fill("Deep work");

  await page.getByRole("button", { name: "+ Add goal" }).click();
  await page.getByLabel("Goal 1 title").fill("Run a marathon");
  await page.getByLabel("Goal 1 progress").fill("40");
  await page.getByLabel("Goal 1 done").check();

  await page.getByRole("button", { name: "+ Add habit" }).click();
  await page.getByLabel("Habit 1 name").fill("Gym");
  await page.getByRole("button", { name: /Habit 1 week 1:/ }).click();

  await page.reload();
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Deep work");
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Run a marathon");
  await expect(page.getByLabel("Goal 1 done")).toBeChecked();
  await expect(page.getByLabel("Goal 1 percent")).toHaveValue("100");
  await expect(page.getByLabel("Habit 1 name")).toHaveValue("Gym");
  await expect(page.getByRole("button", { name: "Habit 1 week 1: 1 of 3" })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .md" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("qdoc.md");
  const md = await readFile((await file.path())!, "utf8");
  expect(md).toContain("- [x] Run a marathon (100%)");
  expect(md).toContain("| Gym | 3 | 1 |");
});
