import { expect, test, type Page } from "@playwright/test";

// Fail on any uncaught error or console error
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  test.info().annotations.push({ type: "errors", description: "" });
  (page as Page & { errors: string[] }).errors = errors;
});

test.afterEach(({ page }) => {
  expect((page as Page & { errors: string[] }).errors).toEqual([]);
});

// The flowchart box currently highlighted (styled with the #f66 stroke)
const highlightedStep = (page: Page) =>
  page.evaluate(() => {
    const nodes = [...document.querySelectorAll("svg[id^=mermaid] .node")];
    const node = nodes.find((n) =>
      n
        .querySelector("rect, polygon, path")
        ?.getAttribute("style")
        ?.includes("#f66"),
    );
    return node?.id.match(/flowchart-(\w+)-\d+$/)?.[1];
  });

const waitUntilStopped = (page: Page) =>
  expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0, {
    timeout: 100_000,
  });

test("index page links to every demo, and demos link back", async ({
  page,
}) => {
  await page.goto("");
  for (const name of [
    "Breadth-First Search",
    "Depth-First Search (left-most first)",
    "Depth-First Search (right-most first)",
    "Depth-First Search (random order)",
    "Uniform Cost Search",
    "Best-First (Greedy) Search",
    "A* Search",
    "Rapidly-exploring Random Tree (RRT)",
    "RRT*",
    "Dubins Path",
    "Maze search playground",
  ]) {
    await expect(
      page.getByRole("link", {
        name: new RegExp(`^${name.replace(/[()*]/g, "\\$&")}`),
      }),
    ).toBeVisible();
  }
  await page.getByRole("link", { name: /^A\* Search/ }).click();
  await expect(page).toHaveTitle("A* Search - Algorithm Zoo");
  await page.getByRole("link", { name: "← All demos" }).click();
  await page.getByRole("link", { name: /^Maze search playground/ }).click();
  await expect(page.locator("#maze-canvas")).toBeVisible();
});

for (const demo of [
  "dfs-random",
  "dfs-left",
  "dfs-right",
  "bfs",
  "best-first-search",
  "uniform-cost-search",
  "a-star-search",
]) {
  test(`${demo} plays through to the goal`, async ({ page }) => {
    await page.goto(`?demo=${demo}`);
    await expect(page.locator("svg[id^=mermaid]")).toBeVisible();
    await page.getByRole("button", { name: "Fast" }).click();
    await page.getByRole("button", { name: "Play" }).click();
    await waitUntilStopped(page);
    expect(await highlightedStep(page)).toBe("goal");
  });
}

test("A* finds the lowest-cost path", async ({ page }) => {
  await page.goto("?demo=a-star-search");
  await page.getByRole("button", { name: "Fast" }).click();
  await page.getByRole("button", { name: "Play" }).click();
  await waitUntilStopped(page);
  await expect(page.getByText("Total Cost: 9")).toBeVisible();
});

for (const [demo, example] of [
  ["rrt", "Drone - Goal bias 10%"],
  ["rrt-star", "Drone - Goal bias 10%"],
  ["rrt", "Vacuum Cleaner - Goal bias 10%"],
  ["rrt-star", "Vacuum Cleaner - Goal bias 10%"],
]) {
  test(`${demo} (${example}) plans to a nearby goal`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`?demo=${demo}`);
    await page.getByLabel("Examples").selectOption(example);
    await page.getByRole("button", { name: "Select" }).click();
    await page.getByLabel("Maximum iterations").fill("400");
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveAttribute("width", "640");
    // Goal in the start room, facing left
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + 170, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + 140, box.y + 60, { steps: 3 });
    await page.mouse.up();
    await page.getByRole("button", { name: "Fast" }).click();
    await page.getByRole("button", { name: "Play" }).click();
    await waitUntilStopped(page);
    // RRT is random: it can (rarely) run out of iterations
    expect(["success", "fail"]).toContain(await highlightedStep(page));
  });
}

test("Dubins path page draws", async ({ page }) => {
  await page.goto("?demo=dubins");
  await expect(page.locator("canvas")).toBeVisible();
});

test.describe("maze", () => {
  // Standalone, the maze waits a moment for an embedding page before starting
  const openMaze = async (page: Page, path = "maze/") => {
    await page.goto(path);
    await expect(page.locator("#maze-canvas")).toBeVisible();
  };

  test("A* runs to the goal", async ({ page }) => {
    await openMaze(page);
    await page.selectOption("#speed", { label: "Fastest" });
    await page.selectOption("#algorithm-select", {
      label: "A* - Manhatten distance heuristic",
    });
    await page.locator("#run-button").click({ force: true });
    await expect(page.locator("#run-button .fi-play")).toBeAttached({
      timeout: 30_000,
    });
    expect(
      Number(await page.locator("#path-cost").innerText()),
    ).toBeGreaterThan(0);
  });

  test("a shared link reopens the same maze", async ({ page }) => {
    const messages: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "log") messages.push(m.text());
    });
    await openMaze(page);
    await page.locator("#color-wall").click({ force: true });
    const box = (await page.locator("#maze-canvas").boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 300, box.y + 20, { steps: 5 });
    await page.mouse.up();
    const original = await page
      .locator("#maze-canvas")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());

    await page.locator("#share-button").click({ force: true });
    await expect
      .poll(() => messages.find((m) => m.includes('"share"')))
      .toBeTruthy();
    const url = JSON.parse(messages.find((m) => m.includes('"share"'))!)
      .attachments[0].url;

    await page.goto(url);
    await expect(page.locator("#maze-environment-chooser")).toBeHidden();
    const reopened = await page
      .locator("#maze-canvas")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());
    expect(reopened).toBe(original);
  });

  test("a broken link shows a message and a fresh maze", async ({ page }) => {
    await page.goto("maze/?not-a-real-maze");
    await expect(
      page.getByRole("heading", { name: "Unable to open this maze" }),
    ).toBeVisible();
    await expect(page.locator("#maze-canvas")).toBeVisible();
    // The failed decode is logged on purpose
    (page as Page & { errors: string[] }).errors.length = 0;
  });
});

test("the page doesn't jump about while a demo plays", async ({ page }) => {
  await page.goto("?demo=a-star-search");
  await expect(page.locator("svg[id^=mermaid]")).toBeVisible();
  await page.getByRole("button", { name: "Fast" }).click();
  await page.getByRole("button", { name: "Play" }).click();
  // Scrolled to the bottom, any change in page height moves the view
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const layouts = await page.evaluate(async () => {
    const seen = new Set<string>();
    const end = performance.now() + 3000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      seen.add(
        `${document.documentElement.scrollHeight}/${Math.round(window.scrollY)}`,
      );
    }
    return [...seen];
  });
  expect(layouts).toHaveLength(1);
});
