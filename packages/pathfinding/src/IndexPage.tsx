import { css } from "@emotion/css";
import { demos, sections } from "./demoList";

const pageCss = css`
  max-width: 960px;
  margin: 0 auto;
  padding: 2rem 1rem 4rem;

  h1 {
    margin-bottom: 0.25rem;
  }

  h2 {
    font-size: 2rem;
    margin: 2.5rem 0 1rem;
  }
`;

const introCss = css`
  font-size: 1.8rem;
  color: #606c76;
`;

const gridCss = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1rem;
`;

const cardCss = css`
  display: block;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 1.2rem 1.4rem;
  color: inherit;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover,
  &:focus-visible {
    border-color: #9b4dca;
    box-shadow: 0 2px 8px rgba(155, 77, 202, 0.15);
    color: inherit;
  }

  strong {
    display: block;
    color: #9b4dca;
    margin-bottom: 0.4rem;
  }

  span {
    font-size: 1.4rem;
    line-height: 1.5;
  }
`;

const codeCss = css`
  display: block;
  white-space: pre-wrap;
  word-break: break-all;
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
        <code className={codeCss}>
          {`<iframe src="${base}?demo=a-star-search" width="100%" height="900"></iframe>`}
        </code>
      </section>
    </main>
  );
};
