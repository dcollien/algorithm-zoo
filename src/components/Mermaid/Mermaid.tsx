import { useEffect, useId, useRef, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  theme: "neutral",
  startOnLoad: false,
  fontFamily: "'Roboto', 'Helvetica Neue', 'Helvetica', 'Arial', sans-serif",
  // Labels use explicit <br/> line breaks; don't let mermaid re-wrap them.
  markdownAutoWrap: false,
  flowchart: { wrappingWidth: 1000, useMaxWidth: false },
});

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
      .render(renderId, children)
      .then(({ svg }) => {
        if (!cancelled) setSvg(svg);
      })
      .catch((error: unknown) => console.error("Mermaid render failed", error));
    return () => {
      cancelled = true;
    };
  }, [baseId, children]);

  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
};
