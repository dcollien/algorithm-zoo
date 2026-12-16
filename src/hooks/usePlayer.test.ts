import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlayer } from "./usePlayer";

describe("usePlayer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (canStep = true) => {
    const onStep = vi.fn();
    const hook = renderHook(
      ({ canStep }) =>
        usePlayer({ onStep, canStep, slowInterval: 500, fastInterval: 100 }),
      { initialProps: { canStep } },
    );
    return { onStep, ...hook };
  };

  it("steps on a timer while playing, and stops when paused", () => {
    const { result, onStep } = setup();
    act(() => result.current.play());
    act(() => vi.advanceTimersByTime(1500));
    expect(onStep).toHaveBeenCalledTimes(3);

    act(() => result.current.stop());
    act(() => vi.advanceTimersByTime(1500));
    expect(onStep).toHaveBeenCalledTimes(3);
  });

  it("switches speed without restarting playback", () => {
    const { result, onStep } = setup();
    act(() => result.current.play());
    act(() => result.current.toggleSpeed());
    act(() => vi.advanceTimersByTime(1000));
    expect(onStep).toHaveBeenCalledTimes(10);
    expect(result.current.isPlaying).toBe(true);
  });

  it("stops when there is nothing left to step, and stays stopped after a reset", () => {
    const { result, onStep, rerender } = setup();
    act(() => result.current.play());
    rerender({ canStep: false });
    expect(result.current.isPlaying).toBe(false);

    rerender({ canStep: true });
    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.isPlaying).toBe(false);
    expect(onStep).not.toHaveBeenCalled();
  });

  it("clears its timer when unmounted", () => {
    const { result, onStep, unmount } = setup();
    act(() => result.current.play());
    unmount();
    act(() => vi.advanceTimersByTime(1500));
    expect(onStep).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("calls the latest onStep, not the one from when play started", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(
      ({ onStep }) =>
        usePlayer({
          onStep,
          canStep: true,
          slowInterval: 500,
          fastInterval: 100,
        }),
      { initialProps: { onStep: first } },
    );
    act(() => result.current.play());
    rerender({ onStep: second });
    act(() => vi.advanceTimersByTime(500));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
