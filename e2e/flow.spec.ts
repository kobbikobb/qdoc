import { expect, test } from "@playwright/test";

test("edits persist across reloads and download as markdown", async ({ page }) => {
  await page.goto("/");
  const doc = page.getByLabel("Document");
  await doc.fill("# My quarter\n- [x] shipped\n");
  await page.reload();
  await expect(doc).toHaveValue("# My quarter\n- [x] shipped\n");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .md" }).click();
  expect((await download).suggestedFilename()).toBe("qdoc.md");
});
