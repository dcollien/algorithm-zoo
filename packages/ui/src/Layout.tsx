import type { ReactNode } from "react";
import { IconChevronLeft } from "@tabler/icons-react";
import { isEmbedded } from "./embed";

interface PageLayoutProps {
  title: string;
  summary?: ReactNode;
  // Where the "Algorithm Zoo" link goes (hidden when embedded)
  homeHref?: string;
  controls?: ReactNode;
  // Shown in the header when not embedded, e.g. an EmbedButton
  headerActions?: ReactNode;
  stage: ReactNode;
  side?: ReactNode;
  below?: ReactNode;
}

// A demo page: header, a sticky control bar, the environment ("stage")
// beside a side panel, and further panels below. Stacks on narrow screens.
export const PageLayout = ({
  title,
  summary,
  homeHref,
  controls,
  headerActions,
  stage,
  side,
  below,
}: PageLayoutProps) => (
  <div className="az-page">
    <header className="az-header">
      <div>
        {homeHref !== undefined && !isEmbedded() && (
          <a className="az-brand" href={homeHref}>
            <IconChevronLeft size={16} aria-hidden />
            Algorithm Zoo
          </a>
        )}
        <h1>{title}</h1>
        {summary && <p className="az-summary">{summary}</p>}
      </div>
      {headerActions && !isEmbedded() && (
        <div className="az-header-actions">{headerActions}</div>
      )}
    </header>
    {controls && (
      <div className="az-controls" role="region" aria-label="Controls">
        {controls}
      </div>
    )}
    <main className="az-main" style={side ? undefined : { display: "block" }}>
      <section className="az-stage" aria-label="Environment">
        {stage}
      </section>
      {side && <aside className="az-side">{side}</aside>}
    </main>
    {below && <div className="az-below">{below}</div>}
  </div>
);

export const Panel = ({
  title,
  children,
  scroll,
  className,
}: {
  title?: string;
  children: ReactNode;
  // Scroll within the panel, at most about a screen tall
  scroll?: boolean;
  className?: string;
}) => (
  <section
    className={["az-panel", className].filter(Boolean).join(" ")}
    aria-label={title}
  >
    {title && <h2 className="az-panel-title">{title}</h2>}
    {scroll ? <div className="az-panel-scroll">{children}</div> : children}
  </section>
);

export const ControlGroup = ({ children }: { children: ReactNode }) => (
  <div className="az-controls-group">{children}</div>
);

export const Spacer = () => <div className="az-controls-spacer" />;

// Text facts about the current state, e.g. "Iteration 3 / 1000"
export const Status = ({ children }: { children: ReactNode }) => (
  <div className="az-status" role="status" aria-live="polite">
    {children}
  </div>
);

// Frames a canvas, scaling it down to fit narrow screens, with an optional
// hint overlaid on top
export const CanvasFrame = ({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) => (
  <div className="az-canvas-frame">
    {children}
    {hint && <div className="az-hint">{hint}</div>}
  </div>
);
