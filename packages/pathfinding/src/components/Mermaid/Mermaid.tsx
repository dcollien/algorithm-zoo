import { useEffect, useId, useRef, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  theme: "neutral",
  startOnLoad: false,
  fontFamily: "'Roboto', 'Helvetica Neue', 'Helvetica', 'Arial', sans-serif",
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

interface IMermaidProps {
  children: string;
}

export const Mermaid = ({ children }: IMermaidProps) => {
  const baseId = `mermaid${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const renderCount = useRef(0);
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let cancelled = false;
    // mermaid.render() deletes any existing element with the given id,
    // so each render needs an id that isn't the one currently displayed.
    const renderId = `${baseId}-${renderCount.current++}`;
    mermaid
      .render(renderId, children, getScratchArea())
      .then(({ svg }) => {
        if (!cancelled) setSvg(svg);
      })
      .catch((error: unknown) => console.error("Mermaid render failed", error));
    return () => {
      cancelled = true;
    };
  }, [baseId, children]);

  // In a flex row, shrink to share the row (down to 360px) before wrapping
  return (
    <div
      style={{ flex: "1 1 360px", minWidth: 0 }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};
