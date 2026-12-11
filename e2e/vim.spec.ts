import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("populate a whole quarter with the keyboard only, jumping to sections with 1-4", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  const position = page.getByTestId("position");
  await expect(mode).toHaveText("-- NORMAL --");
  await expect(position).toHaveText("Goals · empty");
  const kb = page.keyboard;

  await kb.type("1");
  await expect(position).toHaveText("Theme · row 1/1");
  await kb.type("iDeep work");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Escape");
  await expect(mode).toHaveText("-- NORMAL --");

  await kb.type("2");
  await kb.type("oRun a marathon");
  await kb.press("Escape");
  await kb.type("xx");
  await kb.type("oWrite a book");
  await kb.press("Escape");
  await kb.type("x");
  await kb.type("oSecret goal");
  await kb.press("Escape");
  await expect(position).toHaveText("Goals · row 3/3 · cell 2/2");
  await expect(page.getByRole("button", { name: "Goal 1 status: Done" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Goal 2 status: In progress" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Goal 3 status: Not started" })).toBeVisible();

  await kb.type("3");
  await expect(page.getByLabel("Goal 1 title")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Habits" })).toBeFocused();
  await kb.type("oGym");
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

  await kb.type("2");
  await kb.type("G");
  await kb.type("dd");
  await expect(page.getByLabel("Goal 3 title")).toHaveCount(0);
  await kb.type("u");
  await expect(page.getByLabel("Goal 3 title")).toHaveValue("Secret goal");

  await kb.type("4");
  await kb.type("iShipped it");
  await kb.press("Control+ArrowDown");
  await kb.type("Start earlier");
  await kb.press("Escape");
  await kb.type("]]");
  await expect(page.getByRole("heading", { name: "Review" })).toBeFocused();

  await page.reload();
  await expect(page.getByRole("button", { name: /Review/ })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(page.getByLabel("Wins")).toHaveValue("Shipped it");
  await expect(page.getByLabel("Lessons")).toHaveValue("Start earlier");
  await expect(mode).toHaveText("-- NORMAL --");
  await kb.type("2");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Write a book");
  await expect(page.getByLabel("Goal 3 title")).toHaveValue("Secret goal");
  await kb.type("3");
  await expect(page.getByLabel("Habit 1 name")).toHaveValue("Gym");
  await kb.type("1");
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("Deep work");

  const download = page.waitForEvent("download");
  await kb.type(":export");
  await kb.press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^qdoc-\d{4}-Q[1-4]\.md$/);
  const md = await readFile((await file.path())!, "utf8");
  expect(md).toContain("Goals: 1/3 done, 1 in progress");
  expect(md).toContain("- [x] Run a marathon\n");
  expect(md).toContain("- [~] Write a book\n");
  expect(md).toContain("- [ ] Secret goal\n");
  expect(md).not.toContain("target:");
  expect(md).toMatch(/\| Gym \| 4 \| (\d+\/\d+|—) \| 1 \| 1 \| 2 \|/);
});

test("help overlay, quarter switching and no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("mode")).toHaveText("-- NORMAL --");
  await page.keyboard.type("?");
  await expect(page.getByRole("dialog", { name: "Keyboard help" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.type("gt");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/^Q[1-4] \d{4}$/)).toBeVisible();
  await page.keyboard.type("T");
  await page.keyboard.type("3");
  await page.getByRole("button", { name: "+ Add habit" }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("section shortcuts scroll the document, including an empty section", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 360 });
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const review = page.getByRole("heading", { name: "Review" });
  await expect(review).not.toBeInViewport();
  await page.keyboard.press("4");
  await expect(review).toBeFocused();
  await expect(review).toBeInViewport();
  await page.keyboard.press("2");
  await expect(page.getByRole("heading", { name: "Goals" })).toBeInViewport();
  await expect(page.getByTestId("position")).toHaveText("Goals · empty");

  await page.keyboard.press("4");
  const previous = page.getByRole("button", { name: "Previous quarter" });
  await previous.click();
  await expect(previous).toBeInViewport();
});

test("type through each section with Ctrl/Alt+Arrow without leaving the section", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  const kb = page.keyboard;

  await kb.type("oRun");
  await kb.press("Escape");
  await kb.type("oWrite");
  await kb.press("Control+ArrowDown");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.type(" 2");
  await expect(page.getByLabel("Goal 2 title")).toBeFocused();
  await kb.press("Control+ArrowUp");
  await kb.type(" it");
  await kb.press("Alt+ArrowRight");
  await kb.type("!");
  await kb.press("Escape");
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Run it!");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Write 2");

  await kb.type("3oGym");
  await kb.press("Control+ArrowRight");
  await kb.type("5");
  await kb.press("Control+ArrowDown");
  await expect(page.getByLabel("Habit 1 weekly target")).toBeFocused();
  await expect(page.getByLabel("Habit 1 weekly target")).toHaveValue("5");
  await kb.press("Escape");

  await kb.type("4i");
  await kb.type("Shipped");
  await kb.press("Alt+ArrowDown");
  await kb.type("Learned");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Control+ArrowUp");
  await kb.type(" it");
  await kb.press("Escape");

  await page.reload();
  await expect(page.getByLabel("Wins")).toHaveValue("Shipped it");
  await expect(page.getByLabel("Lessons")).toHaveValue("Learned");
});

test("Ctrl/Alt+J K H L navigate in INSERT mode", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  const kb = page.keyboard;

  await kb.type("oRun");
  await kb.press("Escape");
  await kb.type("oWalk");
  await kb.press("Control+k");
  await kb.type("ning");
  await kb.press("Alt+j");
  await kb.type("er");
  await kb.press("Control+l");
  await expect(mode).toHaveText("-- INSERT --");
  await kb.press("Escape");

  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Running");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Walker");
});

test("backup downloads JSON, corrupt data is kept aside, :import restores", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  await page.keyboard.type("oKept goal");
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.keyboard.type(":export json");
  await page.keyboard.press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("qdoc-backup.json");
  const json = await readFile((await file.path())!, "utf8");
  expect(JSON.parse(json).version).toBe(3);

  await page.evaluate(() => localStorage.setItem("qdoc:state", "{broken"));
  await page.reload();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/could not be read/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("qdoc:state"))).toBe("{broken");

  await expect(mode).toHaveText("-- NORMAL --");
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.type(":import");
  await page.keyboard.press("Enter");
  await (
    await chooser
  ).setFiles({
    name: "qdoc-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Kept goal");
});

test("carry over from the previous quarter with :carry", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  await expect(page.getByTestId("week")).toContainText(/Week \d+ of 13/);
  await expect(page.getByText(/No goals yet — press 2 then o/)).toBeVisible();
  await page.keyboard.type("gT");
  await page.keyboard.type("oOpen goal");
  await page.keyboard.press("Escape");
  await page.keyboard.type("gt");
  await expect(page.getByText(/Carry over from Q\d \d{4}\?/)).toBeVisible();
  await page.keyboard.type(":carry");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Goal 1 title")).toHaveValue("Open goal");
  await expect(page.getByText(/Carry over from/)).toHaveCount(0);
});

test("keyboard polish: empty row cancel, yy/p, dot repeat, unknown key, ZZ export, banner", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const mode = page.getByTestId("mode");
  await expect(mode).toHaveText("-- NORMAL --");
  await expect(page.getByText(/Keyboard-first: 2 → o add goal/)).toBeVisible();
  await expect(page.getByText(/j\/k move/)).toBeVisible();
  await page.keyboard.type("o");
  await expect(page.getByText(/Esc done · Ctrl\/Alt\+↓ next/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Goal 1 title")).toHaveCount(0);
  await expect(page.getByText("Empty goal removed")).toBeVisible();
  await page.keyboard.type("oShip it");
  await page.keyboard.press("Escape");
  await page.keyboard.type("yyp");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Ship it");
  await page.keyboard.type("x.");
  await page.keyboard.type("Q");
  await expect(page.getByText("Unknown key: Q — ? for help")).toBeVisible();
  await page.keyboard.type("dd");
  await expect(page.getByText("Deleted goal — u to undo")).toBeVisible();
  await page.keyboard.type("u");
  await expect(page.getByLabel("Goal 2 title")).toHaveValue("Ship it");
  await page.keyboard.type("?");
  await expect(page.getByText("Quick start")).toBeVisible();
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.keyboard.type("ZZ");
  expect((await download).suggestedFilename()).toMatch(/^qdoc-\d{4}-Q[1-4]\.md$/);
  await page.getByRole("button", { name: "Got it" }).click();
  await page.reload();
  await expect(page.getByText(/Keyboard-first/)).toHaveCount(0);
});
