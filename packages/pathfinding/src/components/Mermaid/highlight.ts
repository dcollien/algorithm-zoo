// Mermaid styles marking the flowchart box and arrow for the current step
export const HIGHLIGHT_COLOUR = "#7c3aed";

export const highlightNode = (id: string) =>
  `style ${id} fill:#ede9fe,stroke:${HIGHLIGHT_COLOUR},stroke-width:3px`;

export const highlightLink = (index: number) =>
  `linkStyle ${index} stroke:${HIGHLIGHT_COLOUR},stroke-width:3px`;
