import type { HTMLAttributes, Ref } from "react";
import React, { useRef, useEffect, useImperativeHandle } from "react";

type UpdateHandler = (dt: number) => void;
type ContextRenderer = (ctx: CanvasRenderingContext2D) => void;

export interface IAnimatedCanvasProps extends HTMLAttributes<HTMLCanvasElement> {
  width: number;
  height: number;
  onFrame: UpdateHandler;
  render: ContextRenderer;
  isAnimating?: boolean;
  ref?: Ref<HTMLCanvasElement>;
}

class Runtime {
  update?: UpdateHandler;
  redraw?: () => void;
  isAnimating = false;
  frameRequest?: number;
  lastStep = 0;

  run() {
    if (this.isAnimating) {
      return;
    }

    this.isAnimating = true;
    this.lastStep = Date.now();
    const step = () => {
      this.step();
      this.frameRequest = window.requestAnimationFrame(step);
    };
    step();
  }

  stop() {
    if (this.frameRequest !== undefined) {
      window.cancelAnimationFrame(this.frameRequest);
    }
    this.frameRequest = undefined;
    this.isAnimating = false;
  }

  step() {
    const now = Date.now();
    const dt = (now - this.lastStep) / 1000;
    this.lastStep = now;
    this.update?.(dt);
    this.redraw?.();
  }
}

// A canvas which calls `onFrame` and `render` every animation frame.
// `render` draws in CSS pixels; the canvas is scaled up on high-DPI screens.
const AnimatedCanvasInner = ({
  width,
  height,
  onFrame,
  render,
  isAnimating = true,
  ref,
  style,
  ...props
}: IAnimatedCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement);

  const runtime = useRef(new Runtime());
  const pixelRatio = window.devicePixelRatio || 1;

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    runtime.current.redraw = () => {
      if (!ctx) return;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      render(ctx);
    };
  }, [render, pixelRatio]);

  useEffect(() => {
    runtime.current.update = onFrame;
  }, [onFrame]);

  useEffect(() => {
    const current = runtime.current;
    if (isAnimating) {
      current.run();
    } else {
      current.stop();
    }
    return () => current.stop();
  }, [isAnimating]);

  return (
    <canvas
      width={Math.round(width * pixelRatio)}
      height={Math.round(height * pixelRatio)}
      // Draws at its natural size, scaling down to fit narrow containers
      style={{ width: "100%", maxWidth: width, height: "auto", ...style }}
      ref={canvasRef}
      {...props}
    />
  );
};

export const AnimatedCanvas = React.memo(AnimatedCanvasInner);
