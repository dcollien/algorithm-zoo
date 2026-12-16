import type { Heuristic, Neighbour } from "./grid";
import { GOAL, START } from "./grid";
import mazeTypes from "./mazeGen";
import searchTypes, { type SearchStep } from "./searchAlgos";
import searchCode from "./searchCode";

// Mazes are always this many cells square
export const mazeSize = 79;

export interface MazeType {
  // Its value for the "environment" URL parameter
  key: string;
  name: string;
  type: string;
  weighted?: boolean;
  graph?: boolean;
}

export const mazeList: MazeType[] = [
  {
    key: "tree",
    name: "Tree Maze",
    type: "path",
    weighted: false,
    graph: false,
  },
  {
    key: "graph",
    name: "Graph Maze",
    type: "path",
    weighted: false,
    graph: true,
  },
  {
    key: "weighted-graph",
    name: "Weighted Graph Maze",
    type: "path",
    weighted: true,
    graph: true,
  },
  {
    key: "concentric-tree",
    name: "Concentric Tree Maze",
    type: "circle",
    weighted: false,
    graph: false,
  },
  {
    key: "concentric-graph",
    name: "Concentric Graph Maze",
    type: "circle",
    weighted: false,
    graph: true,
  },
  {
    key: "weighted-concentric-graph",
    name: "Weighted Concentric Graph Maze",
    type: "circle",
    weighted: true,
    graph: true,
  },
  { key: "alternating", name: "Alternating Squares", type: "alternating" },
  { key: "empty", name: "Empty", type: "empty" },
];

export const generateMaze = ({ type, graph, weighted }: MazeType) =>
  mazeTypes[type](mazeSize, mazeSize, !!graph, !!weighted);

type ExpandNode = (node: number) => Neighbour[];
type Search = (
  start: number,
  isGoal: (node: number) => boolean,
  expandNode: ExpandNode,
  heuristic: Heuristic,
) => Iterator<SearchStep>;
type BidirectionalSearch = (
  start: number,
  goal: number,
  expandNode: ExpandNode,
  expandNodeReverse: ExpandNode,
  heuristicToGoal: Heuristic,
  heuristicToStart: Heuristic,
) => Iterator<SearchStep>;

export type HeuristicName = "manhatten" | "euclid";

export type Algorithm = {
  id: string;
  name: string;
  description: string;
  code: string;
  heuristic?: HeuristicName;
} & (
  | { bidirectional?: false; search: Search }
  | { bidirectional: true; search: BidirectionalSearch }
);

const iterativeNote =
  'N.B. In this visualisation, "Open" denotes nodes explored by the current iteration, and "Closed" denotes nodes explored on the previous iteration.';

export const algorithmList: Algorithm[] = [
  {
    id: "dfs",
    name: "Depth-First",
    description:
      "Prioritises expanding the most recently expanded nodes. (N.B. Expanded neighbours are added in a random order.)",
    search: searchTypes.depthFirst,
    code: searchCode.depthFirst,
  },
  {
    id: "bfs",
    name: "Breadth-First",
    description: "Prioritises expanding the closest nodes to the root.",
    search: searchTypes.breadthFirst,
    code: searchCode.breadthFirst,
  },
  {
    id: "ids",
    name: "Iterative Deepening",
    description: `Combines depth-first search's space-efficiency and breadth-first search's completeness. Performs multiple iterations of depth-first search of increasing depth. ${iterativeNote}`,
    search: searchTypes.iterativeDeepening,
    code: searchCode.iterativeDeepening,
  },
  {
    id: "cds",
    name: "Cost-Directed",
    description:
      "Prioritises expanding nodes with the lowest total cost to the root.",
    search: searchTypes.costDirected,
    code: searchCode.costDirected,
  },
  {
    id: "gsman",
    name: "Greedy - Manhattan distance heuristic",
    description: "Prioritises expanding nodes which best optimise a heuristic.",
    search: searchTypes.greedy,
    code: searchCode.greedy,
    heuristic: "manhatten",
  },
  {
    id: "gseuc",
    name: "Greedy - Euclidean distance heuristic",
    description: "Prioritises expanding nodes which best optimise a heuristic.",
    search: searchTypes.greedy,
    code: searchCode.greedy,
    heuristic: "euclid",
  },
  {
    id: "astarman",
    name: "A* - Manhattan distance heuristic",
    description:
      "Prioritises expanding nodes which best optimise both a heuristic and the total cost to the root.",
    search: searchTypes.aStar,
    code: searchCode.aStar,
    heuristic: "manhatten",
  },
  {
    id: "astareuc",
    name: "A* - Euclidean distance heuristic",
    description:
      "Prioritises expanding nodes which best optimise both a heuristic and the total cost to the root.",
    search: searchTypes.aStar,
    code: searchCode.aStar,
    heuristic: "euclid",
  },
  {
    id: "idastarman",
    name: "Iterative-Deepening A* - Manhattan distance heuristic",
    description: `Performs a depth-first search, cutting off a branch when its total cost (based on both cost to the root and a heuristic) exceeds a threshold, with the threshold increasing each iteration. ${iterativeNote}`,
    search: searchTypes.IDAstar,
    code: searchCode.IDAstar,
    heuristic: "manhatten",
  },
  {
    id: "idastareuc",
    name: "Iterative-Deepening A* - Euclidean distance heuristic",
    description: `Performs a depth-first search, cutting off a branch when its total cost (based on both cost to the root and a heuristic) exceeds a threshold, with the threshold increasing each iteration. ${iterativeNote}`,
    search: searchTypes.IDAstar,
    code: searchCode.IDAstar,
    heuristic: "euclid",
  },
  {
    id: "bicost",
    name: "Bi-Directional Cost-Directed Search",
    description:
      "Performs cost-directed searches from both the start and the goal towards each other. It stops where the two searches first meet, so on weighted mazes the path it finds may not be the cheapest.",
    search: searchTypes.biCostDirected,
    code: searchCode.biCostDirected,
    bidirectional: true,
  },
  {
    id: "biastarman",
    name: "Bi-Directional A* - Manhattan distance heuristic",
    description:
      "Performs A* searches from both the start and the goal towards each other. It stops where the two searches first meet, so on weighted mazes the path it finds may not be the cheapest.",
    search: searchTypes.biAStar,
    code: searchCode.biAStar,
    heuristic: "manhatten",
    bidirectional: true,
  },
  {
    id: "biastareuc",
    name: "Bi-Directional A* - Euclidean distance heuristic",
    description:
      "Performs A* searches from both the start and the goal towards each other. It stops where the two searches first meet, so on weighted mazes the path it finds may not be the cheapest.",
    search: searchTypes.biAStar,
    code: searchCode.biAStar,
    heuristic: "euclid",
    bidirectional: true,
  },
];

// The host's setup can hide algorithms, by id
// The `algorithms` URL parameter: a comma-separated list of algorithm ids
// to offer, or null to offer them all
export const offeredAlgosOf = (param: string | null): string[] | null => {
  const ids = (param ?? "")
    .split(",")
    .filter((id) => algorithmList.some((algorithm) => algorithm.id === id));
  return ids.length ? ids : null;
};

export const hiddenAlgosOf = (setup: unknown): string[] => {
  const hidden = (setup as { hiddenAlgos?: unknown } | null)?.hiddenAlgos;
  return Array.isArray(hidden)
    ? hidden.filter((id): id is string => typeof id === "string")
    : [];
};

// Negative speeds take that many steps a frame; positive ones wait that many
// hundredths of a second between steps
export const speeds = [
  { id: "-100", label: "Fastest", key: "fastest" },
  { id: "-10", label: "Faster", key: "faster" },
  { id: "0", label: "Fast", key: "fast" },
  { id: "16", label: "Brisk", key: "brisk" },
  { id: "32", label: "Medium", key: "medium" },
  { id: "64", label: "Slow", key: "slow" },
  { id: "96", label: "Slowest", key: "slowest" },
];

export const defaultSpeed = "0";

// The starting values of the controls, from URL parameters (e.g.
// ?environment=empty&algorithm=astarman&speed=fastest); anything unknown
// gives the default
export const environmentFor = (key: string | null) =>
  String(
    Math.max(
      0,
      mazeList.findIndex((maze) => maze.key === key),
    ),
  );

export const speedFor = (key: string | null) =>
  speeds.find((speed) => speed.key === key)?.id ?? defaultSpeed;

export type Brush = "small" | "large";

export interface Paint {
  id: string;
  label: string;
  // The value painted into maze cells
  value: number;
  colour: string;
}

const floor = (shade: number) => `rgb(${shade}, ${shade}, ${shade})`;

// In keyboard shortcut order: keys 1 to 9
export const paints: Paint[] = [
  { id: "empty", label: "Cost 1", value: 255, colour: floor(255) },
  { id: "weight1", label: "Cost 2", value: 224, colour: floor(224) },
  { id: "weight2", label: "Cost 3", value: 192, colour: floor(192) },
  { id: "weight3", label: "Cost 4", value: 160, colour: floor(160) },
  { id: "weight4", label: "Cost 5", value: 128, colour: floor(128) },
  { id: "weight5", label: "Cost 6", value: 96, colour: floor(96) },
  { id: "wall", label: "Wall", value: 0, colour: floor(0) },
  { id: "goal", label: "Goal", value: GOAL, colour: "#ee0000" },
  { id: "start", label: "Start", value: START, colour: "#00bb00" },
];
