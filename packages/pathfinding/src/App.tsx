import { Suspense, useEffect } from "react";
import { demos } from "./demoList";
import { IndexPage } from "./IndexPage";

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
    <Suspense fallback={null}>
      <DemoComponent demo={demo} />
    </Suspense>
  );
};

export default App;
