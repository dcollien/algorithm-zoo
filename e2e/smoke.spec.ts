import { expect, test, type Page } from "@playwright/test";

// Fail on any uncaught error or console error
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  (page as Page & { errors: string[] }).errors = errors;
});

test.afterEach(({ page }) => {
  expect((page as Page & { errors: string[] }).errors).toEqual([]);
});

// The flowchart box for the current step (highlighted in the accent colour)
const highlightedStep = (page: Page) =>
  page.evaluate(() => {
    const nodes = [...document.querySelectorAll("svg[id^=mermaid] .node")];
    const node = nodes.find((n) =>
      n
        .querySelector("rect, polygon, path")
        ?.getAttribute("style")
        ?.includes("#7c3aed"),
    );
    return node?.id.match(/flowchart-(\w+)-\d+$/)?.[1];
  });

const waitUntilStopped = (page: Page) =>
  expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0, {
    timeout: 100_000,
  });

const play = async (page: Page) => {
  await page.getByRole("button", { name: "Fast" }).click();
  await page.getByRole("button", { name: "Play" }).click();
};

const status = (page: Page) =>
  page.getByRole("region", { name: "Controls" }).locator(".az-status");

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
  await page.getByRole("link", { name: "Algorithm Zoo" }).click();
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
    await play(page);
    await waitUntilStopped(page);
    await expect.poll(() => highlightedStep(page)).toBe("goal");
    await expect(status(page)).toContainText("Path found");
  });
}

test("A* finds the lowest-cost path", async ({ page }) => {
  await page.goto("?demo=a-star-search");
  await play(page);
  await waitUntilStopped(page);
  await expect(status(page)).toHaveText("Path found, costing 9");
});

test("graph search starts with the example, start, goal and speed from the URL", async ({
  page,
}) => {
  await page.goto("?demo=a-star-search&example=2&start=B&goal=J&speed=fast");
  await expect(page.getByRole("button", { name: /Example/ })).toContainText(
    "Example 2",
  );
  await expect(page.getByRole("button", { name: /Start/ })).toContainText("B");
  await expect(page.getByRole("button", { name: /Goal/ })).toContainText("J");
  await expect(page.getByRole("button", { name: "Fast" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Play" }).click();
  await waitUntilStopped(page);
  await expect(status(page)).toContainText("Path found");
});

test("choosing a different goal starts the search over", async ({ page }) => {
  await page.goto("?demo=bfs");
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: "Step" }).click();
  await expect.poll(() => highlightedStep(page)).toBe("initCurrentNode");
  await page.getByRole("button", { name: /Goal/ }).click();
  await page.getByRole("option", { name: "D" }).click();
  await expect.poll(() => highlightedStep(page)).toBe("start");
});

for (const [demo, example] of [
  ["rrt", 3],
  ["rrt-star", 3],
  ["rrt", 5],
  ["rrt-star", 5],
] as const) {
  test(`${demo} (example ${example}) plans to its default goal`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto(`?demo=${demo}&example=${example}&iterations=400`);
    await expect(
      page.getByText("Click the map to move the goal"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Play" })).toBeEnabled();
    await play(page);
    await expect(page.getByText("Click the map to move the goal")).toBeHidden();
    await waitUntilStopped(page);
    // RRT is random: it can (rarely) run out of iterations
    await expect.poll(() => highlightedStep(page)).toMatch(/^(success|fail)$/);
    await expect(status(page)).toHaveText(
      /Path found after \d+ iterations|No path within 400 iterations/,
    );
  });
}

test("RRT settings apply when committed", async ({ page }) => {
  await page.goto("?demo=rrt");
  const iterations = page.getByRole("textbox", { name: "Max iterations" });
  await iterations.fill("250");
  await iterations.press("Enter");
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: "Step" }).click();
  await expect(status(page)).toContainText("of 250");
});

test("the Dubins path follows the turning radius from the URL", async ({
  page,
}) => {
  const length = () => page.getByText(/^Length:/).innerText();
  await page.goto("?demo=dubins&radius=20");
  const tight = await length();
  await page.goto("?demo=dubins&radius=150");
  const wide = await length();
  expect(tight).toMatch(/Length: \d+ px/);
  expect(wide).not.toBe(tight);
});

test("the page doesn't jump about while a demo plays", async ({ page }) => {
  await page.goto("?demo=a-star-search");
  await expect(page.locator("svg[id^=mermaid]")).toBeVisible();
  await play(page);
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

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of [
    "",
    "?demo=a-star-search",
    "?demo=rrt",
    "?demo=dubins",
    "maze/",
  ]) {
    test(`${path || "index"} fits the screen width`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("Embed dialog", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  const openEmbed = async (page: Page) => {
    await page.getByRole("button", { name: "Embed" }).click();
    return page.getByRole("dialog");
  };

  test("gives a link with the page's current settings, which reopens it set up the same way", async ({
    page,
  }) => {
    await page.goto("?demo=a-star-search");
    await page.getByRole("button", { name: /Example/ }).click();
    await page
      .getByRole("option", { name: "Example 2: Directed Graph" })
      .click();
    await page.getByRole("button", { name: /Goal/ }).click();
    await page.getByRole("option", { name: "G" }).click();

    const dialog = await openEmbed(page);
    const link = dialog.getByRole("textbox", { name: "Link", exact: true });
    await expect(link).toHaveValue(
      /\/algorithm-zoo\/\?demo=a-star-search&example=2&start=A&goal=G$/,
    );
    await expect(
      dialog.getByRole("textbox", { name: "iframe code" }),
    ).toHaveValue(
      /^<iframe src="http:\/\/.+&goal=G" width="100%" height="900"/,
    );

    await dialog.getByRole("button", { name: "Copy Link" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(await link.inputValue());

    await page.goto(copied);
    await expect(page.getByRole("button", { name: /Example/ })).toContainText(
      "Example 2",
    );
    await expect(page.getByRole("button", { name: /Goal/ })).toContainText("G");
  });

  test("includes the RRT goal and settings", async ({ page }) => {
    await page.goto("?demo=rrt-star&example=4&goal=300,90,45&iterations=500");
    const dialog = await openEmbed(page);
    await expect(
      dialog.getByRole("textbox", { name: "Link", exact: true }),
    ).toHaveValue(
      /\?demo=rrt-star&example=4&goal=300%2C90%2C45&distance=20&iterations=500$/,
    );
  });

  test("includes the Dubins radius and poses", async ({ page }) => {
    await page.goto("?demo=dubins&radius=80&start=100,100,0&end=400,300,90");
    const dialog = await openEmbed(page);
    await expect(
      dialog.getByRole("textbox", { name: "Link", exact: true }),
    ).toHaveValue(
      /\?demo=dubins&radius=80&start=100%2C100%2C0&end=400%2C300%2C90$/,
    );
  });
});
