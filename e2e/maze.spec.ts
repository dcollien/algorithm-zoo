import { expect, test, type Frame, type Page } from "@playwright/test";

type Scope = Page | Frame;

const canvas = (scope: Scope) => scope.getByRole("img", { name: "Maze" });

// After the next frames, as the maze redraws on animation frames
const canvasImage = (scope: Scope) =>
  canvas(scope).evaluate(async (c: HTMLCanvasElement) => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    return c.toDataURL();
  });

// Picks an option from one of the design system's selects
const choose = async (scope: Scope, label: string, option: string) => {
  await scope.getByRole("button", { name: new RegExp(` ${label}$`) }).click();
  await scope.getByRole("option", { name: option, exact: true }).click();
};

const selectOptions = async (scope: Scope, label: string) => {
  await scope.getByRole("button", { name: new RegExp(` ${label}$`) }).click();
  const options = await scope.getByRole("option").allInnerTexts();
  await scope.getByRole("listbox").press("Escape");
  return options.map((option) => option.trim());
};

const runSearch = async (scope: Scope, algorithm: string) => {
  await choose(scope, "Speed", "Fastest");
  await choose(scope, "Algorithm", algorithm);
  await scope.getByRole("button", { name: "Play" }).click();
};

// Fail on any uncaught error or console error
const failOnErrors = () => {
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
};

test.describe("maze", () => {
  failOnErrors();

  const openMaze = async (page: Page, path = "maze/") => {
    await page.goto(path);
    await expect(canvas(page)).toBeVisible();
  };

  test("A* runs to the goal", async ({ page }) => {
    await openMaze(page);
    await runSearch(page, "A* - Manhattan distance heuristic");
    // Play is disabled once the search has finished
    await expect(page.getByRole("button", { name: "Play" })).toBeDisabled({
      timeout: 30_000,
    });
    const status = await page.getByRole("status").innerText();
    expect(Number(status.match(/Path cost: (\d+)/)?.[1])).toBeGreaterThan(0);
  });

  test("offers Embed rather than Share when not in an LMS", async ({
    page,
  }) => {
    await openMaze(page);
    await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0);
    await page.getByRole("button", { name: "Embed" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("textbox", { name: "Setup link" }),
    ).toHaveValue(/\/maze\/\?setup$/);
    await expect(
      dialog.getByRole("textbox", { name: "Link", exact: true }),
    ).toHaveValue(/maze\/\?environment=tree&algorithm=dfs&speed=fast$/);
  });

  test("a broken link shows a message and a fresh maze", async ({ page }) => {
    await page.goto("maze/?not-a-real-maze");
    await expect(
      page.getByRole("heading", { name: "Unable to open this maze" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "OK" }).click();
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Generate" })).toBeVisible();
    // The failed decode is logged on purpose
    (page as Page & { errors: string[] }).errors.length = 0;
  });
});

// Cells drawn as walls (black), sampled at their centres
const wallCount = (scope: Scope) =>
  canvas(scope).evaluate(async (c: HTMLCanvasElement) => {
    await new Promise(requestAnimationFrame);
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    let walls = 0;
    for (let y = 4; y < c.height; y += 8) {
      for (let x = 4; x < c.width; x += 8) {
        const i = (y * c.width + x) * 4;
        if (data[i] + data[i + 1] + data[i + 2] === 0) walls++;
      }
    }
    return walls;
  });

test.describe("maze URL parameters", () => {
  failOnErrors();

  test("set the starting environment, algorithm and speed", async ({
    page,
  }) => {
    await page.goto("maze/?environment=empty&algorithm=astarman&speed=fastest");
    await expect(canvas(page)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Empty Environment" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "A* - Manhattan distance heuristic Algorithm",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Fastest Speed" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "A* - Manhattan distance heuristic" }),
    ).toBeVisible();
    expect(await wallCount(page)).toBe(0);

    // A* straight across an empty maze: 76 steps right and 76 down
    await page.getByRole("button", { name: "Play" }).click();
    await expect(page.getByRole("button", { name: "Play" })).toBeDisabled({
      timeout: 30_000,
    });
    await expect(page.getByRole("status")).toHaveText("Path cost: 152");
  });

  test("offer only the algorithms listed", async ({ page }) => {
    await page.goto("maze/?algorithms=bfs,astarman,nope&algorithm=astarman");
    await expect(canvas(page)).toBeVisible();
    await page
      .getByRole("button", {
        name: "A* - Manhattan distance heuristic Algorithm",
      })
      .click();
    await expect(page.getByRole("option")).toHaveText([
      "Breadth-First",
      "A* - Manhattan distance heuristic",
    ]);
  });

  test("can be chosen in the Embed dialog, including which algorithms to offer", async ({
    page,
  }) => {
    await page.goto("maze/?environment=graph");
    await expect(canvas(page)).toBeVisible();
    await page.getByRole("button", { name: "Embed" }).click();
    const dialog = page.getByRole("dialog");
    // Untick all but two
    for (const box of await dialog.getByRole("checkbox").all()) {
      const name = await box.evaluate((el) => el.closest("label")?.textContent);
      if (name !== "Breadth-First" && name !== "Cost-Directed") {
        await box.click({ force: true });
      }
    }
    const link = await dialog
      .getByRole("textbox", { name: "Link", exact: true })
      .inputValue();
    expect(link).toMatch(
      /maze\/\?environment=graph&algorithms=bfs%2Ccds&algorithm=bfs&speed=fast$/,
    );

    await page.goto(link);
    await page.getByRole("button", { name: "Breadth-First Algorithm" }).click();
    await expect(page.getByRole("option")).toHaveText([
      "Breadth-First",
      "Cost-Directed",
    ]);
  });

  test("fall back to the defaults when unknown", async ({ page }) => {
    await page.goto("maze/?environment=nope&algorithm=quantum&speed=warp");
    await expect(canvas(page)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Tree Maze Environment" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Depth-First Algorithm" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Fast Speed" }),
    ).toBeVisible();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    expect(await wallCount(page)).toBeGreaterThan(0);
  });

  test("apply to a shared maze too", async ({ page }) => {
    // Sharing happens through the LMS hosting the maze
    const frame = await host(page, "maze/?environment=empty");
    await expect(canvas(frame)).toBeVisible();
    await frame.getByRole("button", { name: "Share" }).click();
    const share = (await expectMessage(page, "share")) as {
      attachments: { url: string }[];
    };

    await page.goto(`${share.attachments[0].url}&algorithm=bfs&speed=slow`);
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Generate" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Breadth-First Algorithm" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Slow Speed" }),
    ).toBeVisible();
    expect(await wallCount(page)).toBe(0);
  });
});

// Acts as an OpenLearning course page hosting an iFrame widget:
// https://help.openlearning.com/articles/iframe-widgets-for-developers-resize-completion-sharing-and-configuration
// Messages are stringified JSON. The host answers "ready" with "init".
const host = async (
  page: Page,
  path: string,
  { setup = {}, initDelay = 0 }: { setup?: object; initDelay?: number } = {},
) => {
  await page.goto(
    "http://localhost:4173/algorithm-zoo/maze/__host_not_found__",
  );
  await page.setContent(
    `<iframe id="widget" style="width: 1300px; height: 900px; border: 0"></iframe>`,
  );
  await page.evaluate(
    ({ src, setup, initDelay }) => {
      const w = window as Window & {
        messages: { action: string; [key: string]: unknown }[];
      };
      w.messages = [];
      const frame = document.getElementById("widget") as HTMLIFrameElement;
      window.addEventListener("message", (event) => {
        if (event.source !== frame.contentWindow) return;
        const message = JSON.parse(event.data);
        w.messages.push(message);
        if (message.action === "ready") {
          setTimeout(
            () =>
              frame.contentWindow!.postMessage(
                JSON.stringify({ action: "init", setup, id: "widget-1" }),
                "*",
              ),
            initDelay,
          );
        }
      });
      frame.src = src;
    },
    { src: `http://localhost:4173/algorithm-zoo/${path}`, setup, initDelay },
  );
  await expect.poll(() => page.frames().length).toBe(2);
  return page.frames()[1];
};

const messages = (page: Page, action: string) =>
  page.evaluate(
    (action) =>
      (window as Window & { messages: { action: string }[] }).messages.filter(
        (m) => m.action === action,
      ),
    action,
  ) as Promise<{ action: string; [key: string]: unknown }[]>;

const expectMessage = async (page: Page, action: string) => {
  await expect
    .poll(async () => (await messages(page, action)).length, {
      timeout: 20_000,
    })
    .toBeGreaterThan(0);
  return (await messages(page, action))[0];
};

test.describe("embedded maze", () => {
  test("applies the setup from the host's init message, even when it arrives late", async ({
    page,
  }) => {
    const frame = await host(page, "maze/", {
      setup: { hiddenAlgos: ["dfs", "ids", "bicost"] },
      initDelay: 2500,
    });
    await expectMessage(page, "ready");
    await expect(canvas(frame)).toBeVisible();
    const algorithms = await selectOptions(frame, "Algorithm");
    expect(algorithms).not.toContain("Depth-First");
    expect(algorithms).not.toContain("Iterative Deepening");
    expect(algorithms).not.toContain("Bi-Directional Cost-Directed Search");
    expect(algorithms).toContain("Breadth-First");
    // The first algorithm shown is chosen
    await expect(
      frame.getByRole("button", { name: /^Breadth-First Algorithm$/ }),
    ).toBeVisible();
  });

  test("doesn't start with an algorithm the host hides", async ({ page }) => {
    const frame = await host(page, "maze/?algorithm=dfs&speed=slowest", {
      setup: { hiddenAlgos: ["dfs"] },
    });
    await expect(canvas(frame)).toBeVisible();
    await expect(
      frame.getByRole("button", { name: "Breadth-First Algorithm" }),
    ).toBeVisible();
    await expect(
      frame.getByRole("button", { name: "Slowest Speed" }),
    ).toBeVisible();
    // Nothing sticks to the top of an auto-sized frame
    const position = await frame
      .getByRole("region", { name: "Controls" })
      .evaluate((controls) => getComputedStyle(controls).position);
    expect(position).toBe("static");
  });

  test("reports its height, and completion when a search finds the goal", async ({
    page,
  }) => {
    const frame = await host(page, "maze/");
    await expect(canvas(frame)).toBeVisible();
    await expect(frame.getByRole("button", { name: "Embed" })).toHaveCount(0);
    await expect(frame.getByRole("button", { name: "Share" })).toBeVisible();
    await expect
      .poll(async () => (await messages(page, "resize")).at(-1)?.height)
      .toBeGreaterThan(600);

    await expect(canvas(frame)).toBeVisible();
    // The Algorithm Zoo link is for the site, not embedded widgets
    await expect(
      frame.getByRole("link", { name: "Algorithm Zoo" }),
    ).toHaveCount(0);
    expect(await messages(page, "complete")).toHaveLength(0);
    await runSearch(frame, "A* - Manhattan distance heuristic");
    await expectMessage(page, "complete");
  });

  test("shares the learner's maze as an attachment that reopens it", async ({
    page,
  }) => {
    const frame = await host(page, "maze/");
    await expect(canvas(frame)).toBeVisible();
    const original = await canvasImage(frame);

    await frame.getByRole("button", { name: "Share" }).click();
    const share = (await expectMessage(page, "share")) as {
      attachments: {
        url: string;
        title: string;
        contentType: string;
        height: number;
      }[];
      thumbnail: string;
      id: string;
    };
    expect(share.id).toBe("widget-1");
    expect(share.attachments).toHaveLength(1);
    const [attachment] = share.attachments;
    expect(attachment.contentType).toBe("text/html");
    expect(attachment.title).toBe("Maze");
    expect(attachment.height).toBeGreaterThan(0);
    expect(new URL(attachment.url).origin).toBe("http://localhost:4173");
    expect(share.thumbnail).toMatch(/^data:image\/png;base64,/);

    // The shared post frames the attachment URL
    const post = await host(
      page,
      attachment.url.replace("http://localhost:4173/algorithm-zoo/", ""),
    );
    await expect(canvas(post)).toBeVisible();
    await expect(post.getByRole("button", { name: "Generate" })).toHaveCount(0);
    await expect(post.getByText("Environment", { exact: true })).toHaveCount(0);
    await expect(post.getByRole("button", { name: "Share" })).toHaveCount(0);
    await expect(
      post.getByRole("link", { name: "Open in new tab" }),
    ).toHaveAttribute("href", /&tab$/);
    expect(await canvasImage(post)).toBe(original);
  });

  test("setup view sends the chosen algorithms back to the host", async ({
    page,
  }) => {
    const frame = await host(page, "maze/?setup", {
      setup: { hiddenAlgos: ["dfs"] },
    });
    const checkbox = (name: string) =>
      frame.getByRole("checkbox", { name, exact: true });
    await expect(checkbox("Depth-First")).not.toBeChecked();
    await expect(checkbox("Breadth-First")).toBeChecked();
    await expect
      .poll(() => messages(page, "set"))
      .toContainEqual({
        action: "set",
        name: "_artefactName",
        value: "maze",
        id: "widget-1",
      });

    await frame.getByText("Breadth-First", { exact: true }).click();
    await expect(checkbox("Breadth-First")).not.toBeChecked();
    await expect
      .poll(async () => (await messages(page, "set")).map((m) => m.value))
      .toContainEqual(["dfs", "bfs"]);
    const set = (await messages(page, "set")).find(
      (m) => m.name === "hiddenAlgos",
    )!;
    expect(set).toMatchObject({
      action: "set",
      name: "hiddenAlgos",
      id: "widget-1",
    });
  });
});
