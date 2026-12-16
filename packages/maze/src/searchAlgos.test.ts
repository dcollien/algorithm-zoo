import { describe, expect, it } from "vitest";
import algos, { type SearchStep } from "./searchAlgos";
import generators from "./mazeGen";
import { createGrid, GOAL, START, weightOf } from "./grid";
import { OpenSet } from "./openSet";

type Maze = { maze: number[]; width: number; height: number };

// The maze types offered in the UI
const mazeTypes = {
  tree: ["path", false, false],
  graph: ["path", true, false],
  weightedGraph: ["path", true, true],
  concentricTree: ["circle", false, false],
  concentricGraph: ["circle", true, false],
  weightedConcentricGraph: ["circle", true, true],
  alternating: ["alternating", false, false],
  empty: ["empty", false, false],
} as const;

const generate = (type: keyof typeof mazeTypes, size: number): Maze => {
  const [generator, isGraph, isWeighted] = mazeTypes[type];
  return {
    maze: generators[generator](size, size, isGraph, isWeighted),
    width: size,
    height: size,
  };
};

// Reference: lowest cost (and fewest steps) from start to every cell
const dijkstra = ({ maze, width, height }: Maze, from: number) => {
  const grid = createGrid(maze, width, height);
  const dist = new Map([[from, 0]]);
  const steps = new Map([[from, 0]]);
  const open = new OpenSet<number>();
  open.add(from, 0);
  while (open.size) {
    const node = open.remove();
    for (const { node: next, weight } of grid.neighbours(node)) {
      const cost = dist.get(node)! + weight;
      if (cost < (dist.get(next) ?? Infinity)) {
        dist.set(next, cost);
        open.add(next, cost);
      }
    }
  }
  const queue = [from];
  while (queue.length) {
    const node = queue.shift()!;
    for (const { node: next } of grid.neighbours(node)) {
      if (!steps.has(next)) {
        steps.set(next, steps.get(node)! + 1);
        queue.push(next);
      }
    }
  }
  return { dist, steps };
};

type AlgoName = keyof typeof algos;

const run = (
  name: AlgoName,
  { maze, width, height }: Maze,
  heuristic: "manhatten" | "euclid" = "manhatten",
) => {
  const grid = createGrid(maze, width, height);
  const [start] = grid.find(START);
  const [goal] = grid.find(GOAL);
  const isGoal = (node: number) => node === goal;
  const toGoal = grid.heuristics[heuristic](goal);
  const toStart = grid.heuristics[heuristic](start);

  const search =
    name === "biCostDirected" || name === "biAStar"
      ? algos[name](
          start,
          goal,
          grid.neighbours,
          grid.reverseNeighbours,
          toGoal,
          toStart,
        )
      : algos[name](start, isGoal, grid.neighbours, toGoal);

  let last: SearchStep | undefined;
  let count = 0;
  for (const step of search) {
    last = step;
    if (++count > 5_000_000) throw new Error("search did not finish");
  }
  return { last: last!, start, goal, grid };
};

const pathCost = (maze: number[], path: number[]) =>
  path.slice(1).reduce((sum, node) => sum + weightOf(maze[node])!, 0);

const expectValidPath = (m: Maze, result: ReturnType<typeof run>) => {
  const { last, start, goal, grid } = result;
  expect(last.action).toBe("found");
  expect(last.path[0]).toBe(start);
  expect(last.path.at(-1)).toBe(goal);
  expect(new Set(last.path).size).toBe(last.path.length);
  last.path.slice(1).forEach((node, i) => {
    const neighbours = grid.neighbours(last.path[i]).map((n) => n.node);
    expect(neighbours).toContain(node);
  });
  expect(last.cost).toBe(pathCost(m.maze, last.path));
};

const allAlgos = Object.keys(algos) as AlgoName[];
// Depth-first iterative searches take exponential time on mazes with loops
const isIterative = (name: AlgoName) =>
  name === "iterativeDeepening" || name === "IDAstar";

describe.each(Object.keys(mazeTypes) as (keyof typeof mazeTypes)[])(
  "on a %s maze",
  (type) => {
    const sizes = { small: 9, large: 31 };

    // Iterative deepening searches take exponential time, so are only run
    // on small mazes, and not on wide-open ones
    const isOpen = type === "empty" || type === "alternating";
    const algosToTest = allAlgos.filter(
      (name) => !(isIterative(name) && isOpen),
    );

    describe.each(algosToTest)("%s", (name) => {
      const size = isIterative(name) ? sizes.small : sizes.large;

      it("finds a valid path from the start to the goal", () => {
        for (let i = 0; i < 5; i++) {
          const maze = generate(type, size);
          expectValidPath(maze, run(name, maze));
        }
      });

      if (["costDirected", "aStar", "IDAstar"].includes(name)) {
        it.each(["manhatten", "euclid"] as const)(
          "finds the lowest-cost path (%s heuristic)",
          (heuristic) => {
            for (let i = 0; i < 5; i++) {
              const maze = generate(type, size);
              const result = run(name, maze, heuristic);
              expect(result.last.cost).toBe(
                dijkstra(maze, result.start).dist.get(result.goal),
              );
            }
          },
        );
      }

      if (name === "breadthFirst" || name === "iterativeDeepening") {
        it("finds the path with the fewest steps", () => {
          for (let i = 0; i < 5; i++) {
            const maze = generate(type, size);
            const result = run(name, maze);
            expect(result.last.path.length - 1).toBe(
              dijkstra(maze, result.start).steps.get(result.goal),
            );
          }
        });
      }
    });
  },
);

describe.each(allAlgos)("%s with the goal walled off", (name) => {
  it("gives up", () => {
    const maze = generate("tree", 11);
    const goal = maze.maze.indexOf(GOAL);
    for (const offset of [1, -1, 11, -11]) {
      if (maze.maze[goal + offset] !== undefined) maze.maze[goal + offset] = 0;
    }
    expect(run(name, maze).last.action).toBe("giveup");
  });
});

// IDA* may legitimately reach the goal and cut it off when its total cost
// is over the current threshold
describe.each(
  allAlgos.filter(
    (name) =>
      name !== "IDAstar" && name !== "biCostDirected" && name !== "biAStar",
  ),
)("%s", (name) => {
  it("stops as soon as it reaches the goal, without expanding it", () => {
    for (let i = 0; i < 5; i++) {
      const maze = generate("tree", 9);
      const grid = createGrid(maze.maze, maze.width, maze.height);
      const [start] = grid.find(START);
      const [goal] = grid.find(GOAL);
      const steps = [
        ...algos[name](
          start,
          (node) => node === goal,
          grid.neighbours,
          grid.heuristics.manhatten(goal),
        ),
      ];
      const atGoal = steps.flatMap((step, index) =>
        step.current === goal ? [{ index, action: step.action }] : [],
      );
      expect(atGoal.map((step) => step.action)).not.toContain("expanded");
      expect(atGoal[0].index).toBeGreaterThanOrEqual(steps.length - 2);
      expect(steps.at(-1)!.action).toBe("found");
    }
  });
});

describe("cell costs", () => {
  it("charges 1 to step onto the start or goal, like open floor", () => {
    expect(weightOf(START)).toBe(1);
    expect(weightOf(GOAL)).toBe(1);
    expect(weightOf(255)).toBe(1);
  });
});
