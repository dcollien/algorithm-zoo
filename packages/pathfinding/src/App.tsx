import { lazy, Suspense, type ComponentType } from "react";

type DemoComponent = ComponentType<{ demo: string }>;

const searchDemo = lazy(() => import("./demos/GraphSearch/AllSearchDemos"));

const demos: Record<string, { title: string; component: DemoComponent }> = {
  "dfs-random": {
    title: "Depth-First Search (random neighbour order)",
    component: searchDemo,
  },
  "dfs-left": {
    title: "Depth-First Search (left-most first)",
    component: searchDemo,
  },
  "dfs-right": {
    title: "Depth-First Search (right-most first)",
    component: searchDemo,
  },
  bfs: { title: "Breadth-First Search", component: searchDemo },
  "best-first-search": {
    title: "Best-First (Greedy) Search",
    component: searchDemo,
  },
  "uniform-cost-search": {
    title: "Uniform Cost Search",
    component: searchDemo,
  },
  "a-star-search": { title: "A* Search", component: searchDemo },
  rrt: {
    title: "Rapidly-exploring Random Tree (RRT)",
    component: lazy(() => import("./demos/MotionPlanning/RRTDemo")),
  },
  "rrt-star": {
    title: "RRT*",
    component: lazy(() => import("./demos/MotionPlanning/RRTStarDemo")),
  },
  dubins: {
    title: "Dubins Path",
    component: lazy(() => import("./demos/Dubins/DubinsDemo")),
  },
};

const DemoList = () => (
  <>
    <h1>Algorithm Zoo</h1>
    <ul>
      {Object.entries(demos).map(([key, { title }]) => (
        <li key={key}>
          <a href={`?demo=${key}`}>{title}</a>
        </li>
      ))}
      <li>
        <a href="maze/">Maze search playground</a>
      </li>
    </ul>
  </>
);

const App = ({ demo }: { demo: string }) => {
  const DemoComponent = demos[demo]?.component;

  return (
    <div className="App">
      {DemoComponent ? (
        <Suspense fallback={null}>
          <DemoComponent demo={demo} />
        </Suspense>
      ) : (
        <DemoList />
      )}
    </div>
  );
};

export default App;
