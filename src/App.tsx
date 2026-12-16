import { lazy, Suspense, type ComponentType } from "react";

type DemoComponent = ComponentType<{ demo: string }>;

const searchDemo = lazy(() => import("./demos/GraphSearch/AllSearchDemos"));

const demos: Record<string, DemoComponent> = {
  "dfs-random": searchDemo,
  "dfs-left": searchDemo,
  "dfs-right": searchDemo,
  bfs: searchDemo,
  "best-first-search": searchDemo,
  "uniform-cost-search": searchDemo,
  "a-star-search": searchDemo,
  rrt: lazy(() => import("./demos/MotionPlanning/RRTDemo")),
  "rrt-star": lazy(() => import("./demos/MotionPlanning/RRTStarDemo")),
  dubins: lazy(() => import("./demos/Dubins/DubinsDemo")),
};

const Fallback: DemoComponent = () => (
  <>
    {Object.keys(demos).map((key) => (
      <div key={key}>
        <a href={`?demo=${key}`}>{key}</a>
      </div>
    ))}
  </>
);

const App = ({ demo }: { demo: string }) => {
  const DemoComponent = demos[demo] ?? Fallback;

  return (
    <div className="App">
      <Suspense fallback={null}>
        <DemoComponent demo={demo} />
      </Suspense>
    </div>
  );
};

export default App;
