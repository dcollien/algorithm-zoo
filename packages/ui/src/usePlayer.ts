import { useCallback, useEffect, useRef, useState } from "react";

interface IPlayerOptions {
  // Advance one step
  onStep: () => void;
  // False once there's nothing left to step through
  canStep: boolean;
  // Milliseconds between steps when playing slowly / quickly
  slowInterval: number;
  fastInterval: number;
  initiallyFast?: boolean;
}

// Play/pause/speed state for stepping through an algorithm on a timer.
export const usePlayer = ({
  onStep,
  canStep,
  slowInterval,
  fastInterval,
  initiallyFast = false,
}: IPlayerOptions) => {
  const [wantsToPlay, setWantsToPlay] = useState(false);
  const [isFast, setIsFast] = useState(initiallyFast);

  // Stop (rather than pause) when the algorithm finishes, so a later reset
  // doesn't start playing again by itself.
  if (wantsToPlay && !canStep) {
    setWantsToPlay(false);
  }
  const isPlaying = wantsToPlay && canStep;

  const stepRef = useRef(onStep);
  useEffect(() => {
    stepRef.current = onStep;
  });

  const interval = isFast ? fastInterval : slowInterval;
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => stepRef.current(), interval);
    return () => window.clearInterval(timer);
  }, [isPlaying, interval]);

  return {
    isPlaying,
    isFast,
    play: useCallback(() => setWantsToPlay(true), []),
    stop: useCallback(() => setWantsToPlay(false), []),
    toggleSpeed: useCallback(() => setIsFast((fast) => !fast), []),
  };
};
