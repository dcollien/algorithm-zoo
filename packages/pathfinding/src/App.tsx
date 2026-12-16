import { Suspense, useEffect } from "react";
import { css } from "@emotion/css";
import { demos } from "./demoList";
import { IndexPage } from "./IndexPage";
import { isEmbedded } from "./embed";

const backLinkCss = css`
  display: inline-block;
  margin: 0.5rem 0 0.5rem 0.5rem;
  font-size: 1.4rem;
`;

const App = ({ demo }: { demo: string }) => {
  const selected = demos[demo];

  useEffect(() => {
    document.title = selected
      ? `${selected.title} - Algorithm Zoo`
      : "Algorithm Zoo";
  }, [selected]);

  if (!selected) {
    return <IndexPage />;
  }

  const DemoComponent = selected.component;
  return (
    <div className="App">
      {!isEmbedded() && (
        <a className={backLinkCss} href=".">
          ← All demos
        </a>
      )}
      <Suspense fallback={null}>
        <DemoComponent demo={demo} />
      </Suspense>
    </div>
  );
};

export default App;
