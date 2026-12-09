import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("add and toggle a goal, persist across reload, download markdown", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("New goal").fill("Run a marathon");
  await page.getByLabel("New goal").press("Enter");
  await page.getByRole("checkbox", { name: "Run a marathon" }).check();
  await expect(page.getByLabel("Progress")).toHaveText("1/2 done");

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Run a marathon" })).toBeChecked();
  await expect(page.getByLabel("Progress")).toHaveText("1/2 done");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .md" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("qdoc.md");
  expect(await readFile((await file.path())!, "utf8")).toBe(
    "# Q1 goals\n\n- [ ] Hello, qdoc\n- [x] Run a marathon\n",
  );
});

test("raw edits show up in the rendered document", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit text" }).click();
  await page.getByLabel("Document").fill("# My quarter\n- [x] shipped\n");
  await page.getByRole("button", { name: "Done editing" }).click();
  await expect(page.getByRole("heading", { name: "My quarter" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "shipped" })).toBeChecked();
});
