import { css } from "@emotion/css";
import { demos, sections } from "./demoList";

const pageCss = css`
  max-width: 1040px;
  margin: 0 auto;
  padding: 40px 16px 64px;

  h1 {
    font-size: 2.2rem;
    letter-spacing: -0.01em;
  }

  h2 {
    font-size: 1.15rem;
    margin: 36px 0 12px;
  }
`;

const introCss = css`
  font-size: 1.15rem;
  color: var(--az-muted);
  max-width: 60ch;
  margin-top: 8px;
`;

const gridCss = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
`;

const cardCss = css`
  display: flex;
  flex-direction: column;
  gap: 4px;
  border: 1px solid var(--az-border);
  border-radius: var(--az-radius);
  padding: 14px 16px;
  color: var(--az-text);
  text-decoration: none;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;

  &:hover,
  &:focus-visible {
    border-color: var(--az-accent);
    box-shadow: var(--az-shadow);
    color: var(--az-text);
    transform: translateY(-1px);
  }

  strong {
    color: var(--az-accent-hover);
    font-weight: 650;
  }

  span {
    color: var(--az-muted);
    font-size: 0.93rem;
  }
`;

const codeCss = css`
  display: block;
  white-space: pre-wrap;
  word-break: break-all;
  padding: 10px 12px;
  border-radius: var(--az-radius-small);
  background: var(--az-surface);
  border: 1px solid var(--az-border);
`;

export const IndexPage = () => {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`;

  return (
    <main className={pageCss}>
      <h1>Algorithm Zoo</h1>
      <p className={introCss}>
        Step through AI search and planning algorithms, one decision at a time,
        with a flowchart showing where each step is up to.
      </p>

      {sections.map((section) => (
        <section key={section}>
          <h2>{section}</h2>
          <div className={gridCss}>
            {Object.entries(demos)
              .filter(([, demo]) => demo.section === section)
              .map(([key, { title, description }]) => (
                <a key={key} className={cardCss} href={`?demo=${key}`}>
                  <strong>{title}</strong>
                  <span>{description}</span>
                </a>
              ))}
          </div>
        </section>
      ))}

      <section>
        <h2>Mazes</h2>
        <div className={gridCss}>
          <a className={cardCss} href="maze/">
            <strong>Maze search playground</strong>
            <span>
              Draw or generate mazes, then race 13 search algorithms through
              them, including iterative deepening, IDA* and bidirectional
              search.
            </span>
          </a>
        </div>
      </section>

      <section>
        <h2>Embedding</h2>
        <p>
          Every page can be embedded in an iframe, for example in an{" "}
          <a href="https://help.openlearning.com/articles/iframe-widgets-for-developers-resize-completion-sharing-and-configuration">
            OpenLearning iFrame widget
          </a>
          . Embedded pages tell the host their height so the frame fits, and
          send a "complete" message when the learner runs an algorithm to the
          end (the maze: when a search finds the goal). The maze can also share
          a learner's maze as a post, and has a setup view (
          <code>maze/?setup</code>) for choosing which algorithms to offer.
        </p>
        <p>
          Each page takes its starting settings from the URL, for example the
          example graph, start and goal:
        </p>
        <code className={codeCss}>
          {`<iframe src="${base}?demo=a-star-search&example=2&start=B&goal=J" width="100%" height="900"></iframe>`}
        </code>
      </section>
    </main>
  );
};
