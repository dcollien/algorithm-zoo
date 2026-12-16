import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import mermaid from "mermaid";
import { HIGHLIGHT_COLOUR } from "./highlight";

mermaid.initialize({
  theme: "neutral",
  startOnLoad: false,
  fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
  // Labels use explicit <br/> line breaks; don't let mermaid re-wrap them.
  markdownAutoWrap: false,
  flowchart: { wrappingWidth: 1000 },
});

// mermaid.render() measures text in a temporary element. By default that's
// added to the end of the page, which briefly makes the page taller and
// scrolls it about on every render. Measure in a fixed, off-screen area
// instead, which never affects the page's size.
let scratchArea: HTMLElement | null = null;
const getScratchArea = () => {
  if (!scratchArea) {
    scratchArea = document.createElement("div");
    scratchArea.setAttribute("aria-hidden", "true");
    Object.assign(scratchArea.style, {
      position: "fixed",
      top: "0",
      left: "-100000px",
      visibility: "hidden",
      pointerEvents: "none",
    });
    document.body.appendChild(scratchArea);
  }
  return scratchArea;
};

// Keep the highlighted box in view within a scrolling panel, without
// scrolling the page itself
const scrollToHighlight = (container: HTMLElement) => {
  const scroller = container.closest<HTMLElement>(".az-panel-scroll");
  const highlighted = [...container.querySelectorAll(".node")].find((node) =>
    node
      .querySelector("rect, polygon, path")
      ?.getAttribute("style")
      ?.includes(HIGHLIGHT_COLOUR),
  );
  if (!scroller || !highlighted) return;

  const box = highlighted.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  const isOutside =
    box.top < view.top ||
    box.bottom > view.bottom ||
    box.left < view.left ||
    box.right > view.right;
  if (isOutside) {
    scroller.scrollTo({
      top: scroller.scrollTop + box.top - view.top - view.height / 3,
      left:
        scroller.scrollLeft +
        box.left -
        view.left -
        (view.width - box.width) / 2,
      behavior: "smooth",
    });
  }
};

interface IMermaidProps {
  children: string;
}

export const Mermaid = ({ children }: IMermaidProps) => {
  const baseId = `mermaid${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const renderCount = useRef(0);
  const container = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState("");
  const latest = useRef(children);
  const isRendering = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Mermaid renders one chart at a time. Playing fast changes the chart
  // faster than a slow machine can render it, so rather than queueing every
  // step, render only the newest chart once the current render finishes.
  useEffect(() => {
    latest.current = children;
    if (isRendering.current) return;
    isRendering.current = true;
    void (async () => {
      for (;;) {
        const source = latest.current;
        // mermaid.render() deletes any existing element with the given id,
        // so each render needs an id that isn't the one currently displayed.
        const renderId = `${baseId}-${renderCount.current++}`;
        try {
          const result = await mermaid.render(
            renderId,
            source,
            getScratchArea(),
          );
          if (isMounted.current) setSvg(result.svg);
        } catch (error: unknown) {
          console.error("Mermaid render failed", error);
        }
        if (latest.current === source) break;
      }
      isRendering.current = false;
    })();
  }, [baseId, children]);

  useLayoutEffect(() => {
    if (container.current) scrollToHighlight(container.current);
  }, [svg]);

  return (
    <div
      ref={container}
      className="az-flowchart"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};
