import { expect, test, type Frame, type Page } from "@playwright/test";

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
                JSON.stringify({ action: "init", setup }),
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

const runMazeSearch = async (frame: Frame, algorithm: string) => {
  await frame.locator("#maze-canvas").waitFor();
  await frame.selectOption("#speed", { label: "Fastest" });
  await frame.selectOption("#algorithm-select", { label: algorithm });
  await frame.locator("#run-button").click({ force: true });
};

test.describe("embedded demo page", () => {
  test("says it's ready, keeps the host told of its height, and reports completion", async ({
    page,
  }) => {
    const frame = await host(page, "?demo=a-star-search");
    await expectMessage(page, "ready");
    // Heights follow the content as it renders
    await expect
      .poll(async () => (await messages(page, "resize")).at(-1)?.height)
      .toBeGreaterThan(800);

    await expect(frame.getByRole("link", { name: "← All demos" })).toHaveCount(
      0,
    );
    expect(await messages(page, "complete")).toHaveLength(0);

    await frame.getByRole("button", { name: "Fast" }).click();
    await frame.getByRole("button", { name: "Play" }).click();
    await expectMessage(page, "complete");
  });
});

test.describe("embedded maze", () => {
  test("applies the setup from the host's init message, even when it arrives late", async ({
    page,
  }) => {
    const frame = await host(page, "maze/", {
      setup: { hiddenAlgos: ["dfs", "ids", "bicost"] },
      initDelay: 2500,
    });
    await expectMessage(page, "ready");
    await frame.locator("#maze-canvas").waitFor();
    const algorithms = await frame
      .locator("#algorithm-select option")
      .allInnerTexts();
    expect(algorithms).not.toContain("Depth-First");
    expect(algorithms).not.toContain("Iterative Deepening");
    expect(algorithms).not.toContain("Bi-Directional Cost-Directed Search");
    expect(algorithms).toContain("Breadth-First");
  });

  test("reports its height, and completion when a search finds the goal", async ({
    page,
  }) => {
    const frame = await host(page, "maze/");
    const resize = await expectMessage(page, "resize");
    expect(resize.height).toBeGreaterThan(600);

    await runMazeSearch(frame, "A* - Manhatten distance heuristic");
    await expectMessage(page, "complete");
  });

  test("shares the learner's maze as an attachment that reopens it", async ({
    page,
  }) => {
    const frame = await host(page, "maze/");
    await frame.locator("#maze-canvas").waitFor();
    const original = await frame
      .locator("#maze-canvas")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());

    await frame.locator("#share-button").click({ force: true });
    const share = (await expectMessage(page, "share")) as {
      attachments: {
        url: string;
        title: string;
        contentType: string;
        height: number;
      }[];
      thumbnail: string;
    };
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
    await expect(post.locator("#maze-environment-chooser")).toBeHidden();
    await expect(post.locator("#share-button")).toBeHidden();
    const shared = await post
      .locator("#maze-canvas")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());
    expect(shared).toBe(original);
  });

  test("setup view sends the chosen algorithms back to the host", async ({
    page,
  }) => {
    const frame = await host(page, "maze/?setup", {
      setup: { hiddenAlgos: ["dfs"] },
    });
    await expect(frame.locator("#check-dfs")).not.toBeChecked();
    await expect(frame.locator("#check-bfs")).toBeChecked();

    await frame.locator("#check-bfs").uncheck();
    await expect
      .poll(async () => (await messages(page, "set")).map((m) => m.value))
      .toContainEqual(["dfs", "bfs"]);
    const set = (await messages(page, "set")).find(
      (m) => m.name === "hiddenAlgos",
    )!;
    expect(set).toMatchObject({ action: "set", name: "hiddenAlgos" });
  });
});
