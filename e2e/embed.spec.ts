import { expect, test, type Page } from "@playwright/test";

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

    await expect(
      frame.getByRole("link", { name: "Algorithm Zoo" }),
    ).toHaveCount(0);
    await expect(frame.getByRole("button", { name: "Embed" })).toHaveCount(0);
    // The frame never scrolls itself, so nothing sticks to its top
    await expect(frame.getByRole("region", { name: "Controls" })).toHaveCSS(
      "position",
      "static",
    );
    expect(await messages(page, "complete")).toHaveLength(0);

    await frame.getByRole("button", { name: "Fast" }).click();
    await frame.getByRole("button", { name: "Play" }).click();
    await expectMessage(page, "complete");
  });
});
