import { StrictMode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Demos from "./AllSearchDemos";

// jsdom can't lay out SVG or draw on canvas
vi.mock("../../components/Mermaid/Mermaid", () => ({
  Mermaid: ({ children }: { children: string }) => (
    <pre data-testid="flowchart">{children}</pre>
  ),
}));

const highlightedStep = () =>
  screen.getByTestId("flowchart").textContent?.match(/style (\w+) fill/)?.[1];

const button = (name: string) => screen.getByRole("button", { name });

describe.each([
  "dfs-random",
  "dfs-left",
  "dfs-right",
  "bfs",
  "best-first-search",
  "uniform-cost-search",
  "a-star-search",
])("%s demo", (demo) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("plays through to the goal, then can be reset and stepped again", () => {
    render(
      <StrictMode>
        <Demos demo={demo} />
      </StrictMode>,
    );

    fireEvent.click(button("Step"));
    expect(highlightedStep()).toBe("initOpenSet");

    fireEvent.click(button("Play"));
    act(() => vi.advanceTimersByTime(500 * 200));
    expect(highlightedStep()).toBe("goal");
    expect(button("Play")).toBeDisabled();
    expect(button("Step")).toBeDisabled();

    fireEvent.click(button("Reset"));
    expect(highlightedStep()).toBe("start");
    act(() => vi.advanceTimersByTime(5000));
    expect(highlightedStep()).toBe("start");

    fireEvent.click(button("Step"));
    expect(highlightedStep()).toBe("initOpenSet");
  });

  it("starts over when the goal is changed", async () => {
    vi.useRealTimers();
    render(<Demos demo={demo} />);
    fireEvent.click(button("Step"));
    fireEvent.click(button("Step"));
    expect(highlightedStep()).toBe("initCurrentNode");

    fireEvent.click(screen.getByRole("button", { name: /Goal/ }));
    fireEvent.click(await screen.findByRole("option", { name: "B" }));
    expect(highlightedStep()).toBe("start");
  });
});
