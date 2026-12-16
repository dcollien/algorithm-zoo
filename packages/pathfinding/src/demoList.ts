import { lazy, type ComponentType } from "react";

type DemoComponent = ComponentType<{ demo: string }>;

export const sections = ["Graph search", "Motion planning"] as const;

interface Demo {
  section: (typeof sections)[number];
  title: string;
  description: string;
  component: DemoComponent;
}

const searchDemo = lazy(() => import("./demos/GraphSearch/AllSearchDemos"));

export const demos: Record<string, Demo> = {
  bfs: {
    section: "Graph search",
    title: "Breadth-First Search",
    description:
      "Explores outward from the start, one step at a time. Finds the path with the fewest edges.",
    component: searchDemo,
  },
  "dfs-left": {
    section: "Graph search",
    title: "Depth-First Search (left-most first)",
    description:
      "Follows one branch as deep as it goes before backing up, trying the left-most neighbour first.",
    component: searchDemo,
  },
  "dfs-right": {
    section: "Graph search",
    title: "Depth-First Search (right-most first)",
    description:
      "Follows one branch as deep as it goes before backing up, trying the right-most neighbour first.",
    component: searchDemo,
  },
  "dfs-random": {
    section: "Graph search",
    title: "Depth-First Search (random order)",
    description:
      "Follows one branch as deep as it goes before backing up, trying neighbours in a random order.",
    component: searchDemo,
  },
  "uniform-cost-search": {
    section: "Graph search",
    title: "Uniform Cost Search",
    description:
      "Always expands the cheapest path found so far. Finds the lowest-cost path.",
    component: searchDemo,
  },
  "best-first-search": {
    section: "Graph search",
    title: "Best-First (Greedy) Search",
    description:
      "Always expands the node a heuristic says is closest to the goal. Fast, but not always the cheapest path.",
    component: searchDemo,
  },
  "a-star-search": {
    section: "Graph search",
    title: "A* Search",
    description:
      "Ranks paths by cost so far plus a heuristic estimate. Finds the lowest-cost path while exploring less.",
    component: searchDemo,
  },
  rrt: {
    section: "Motion planning",
    title: "Rapidly-exploring Random Tree (RRT)",
    description:
      "Grows a random tree through a floorplan to plan a route for a drone or a robot vacuum.",
    component: lazy(() => import("./demos/MotionPlanning/RRTDemo")),
  },
  "rrt-star": {
    section: "Motion planning",
    title: "RRT*",
    description:
      "RRT that keeps rewiring its tree as it grows, so routes get shorter.",
    component: lazy(() => import("./demos/MotionPlanning/RRTStarDemo")),
  },
  dubins: {
    section: "Motion planning",
    title: "Dubins Path",
    description:
      "The shortest path for a car-like robot that can only turn so tightly.",
    component: lazy(() => import("./demos/Dubins/DubinsDemo")),
  },
};
