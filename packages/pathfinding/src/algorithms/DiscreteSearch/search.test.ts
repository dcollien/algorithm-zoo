import { describe, expect, it } from "vitest";
import type { GraphNode } from "../../dataStructures/Graph";
import { searches } from "./searchChoices";
import { Status, type ISearch, type SearchStepResult } from "./search";
import { DepthFirstSearch, DepthFirstSearchReversed } from "./DepthFirstSearch";
import { droneGraph } from "../../demos/GraphSearch/droneGraph";
import { droneGraphCosts } from "../../demos/GraphSearch/droneGraphCosts";
import { binaryTree } from "../../demos/GraphSearch/binaryTree";
import { directedGraph } from "../../demos/GraphSearch/directedGraph";
import { SearchStrategy } from "../../demos/GraphSearch/searchStrategy";

const examples = { droneGraph, droneGraphCosts, binaryTree, directedGraph };

const weight = (from: GraphNode, to: GraphNode) =>
  from.edges?.find((e) => e.destination === to)?.weight ?? 1;

const pathCost = (path: GraphNode[]) =>
  path.slice(1).reduce((sum, node, i) => sum + weight(path[i], node), 0);

// Reference implementations to compare against.
const fewestEdges = (start: GraphNode, goal: GraphNode) => {
  const depth = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const node = queue.shift()!;
    for (const { destination } of node.edges ?? []) {
      if (!depth.has(destination)) {
        depth.set(destination, depth.get(node)! + 1);
        queue.push(destination);
      }
    }
  }
  return depth.get(goal);
};

const lowestCost = (graph: GraphNode[], start: GraphNode, goal: GraphNode) => {
  const dist = new Map(graph.map((n) => [n, Infinity]));
  dist.set(start, 0);
  const unvisited = new Set(graph);
  while (unvisited.size) {
    const node = [...unvisited].reduce((a, b) =>
      dist.get(a)! <= dist.get(b)! ? a : b,
    );
    unvisited.delete(node);
    for (const edge of node.edges ?? []) {
      const alt = dist.get(node)! + (edge.weight ?? 1);
      if (alt < dist.get(edge.destination)!) dist.set(edge.destination, alt);
    }
  }
  return dist.get(goal)!;
};

const run = (
  search: ISearch,
  start: GraphNode,
  goal: GraphNode,
  heuristic?: (node: GraphNode) => number,
) => {
  const steps: SearchStepResult[] = [
    ...search.search(start, (n) => n === goal, heuristic),
  ];
  const last = steps[steps.length - 1];
  return { steps, last, path: last.getBestPath() };
};

type Example = (typeof examples)[keyof typeof examples];

const heuristicFor = (
  example: Example,
  strategy: SearchStrategy,
  goal: GraphNode,
) => {
  const heuristics = "heuristics" in example ? example.heuristics : undefined;
  const h = heuristics?.[strategy as keyof typeof heuristics] as
    { func: (g: GraphNode) => (n: GraphNode) => number } | undefined;
  return h?.func(goal) ?? (() => 0);
};

const strategyFor: Record<string, SearchStrategy> = {
  "Best-First": SearchStrategy.BEST_FIRST,
  "A*": SearchStrategy.A_STAR,
};

describe.each(Object.entries(searches))("%s", (name, search) => {
  describe.each(Object.entries(examples))("on %s", (_exampleName, example) => {
    const pairs = example.graph.flatMap((start) =>
      example.graph.map((goal) => [start, goal] as const),
    );

    it("finds a valid path to every reachable goal, and reports no path otherwise", () => {
      for (const [start, goal] of pairs) {
        const h = heuristicFor(example, strategyFor[name], goal);
        const { last, path } = run(search, start, goal, h);
        const reachable = fewestEdges(start, goal) !== undefined;

        expect(last.status).toBe(reachable ? Status.Goal : Status.NoPath);
        if (!reachable) continue;

        expect(path[0]).toBe(start);
        expect(path[path.length - 1]).toBe(goal);
        expect(new Set(path).size).toBe(path.length);
        path.slice(1).forEach((node, i) => {
          expect(path[i].edges?.some((e) => e.destination === node)).toBe(true);
        });
      }
    });

    if (name === "Breadth-First") {
      it("finds the path with the fewest edges", () => {
        for (const [start, goal] of pairs) {
          const expected = fewestEdges(start, goal);
          if (expected === undefined) continue;
          expect(run(search, start, goal).path.length - 1).toBe(expected);
        }
      });
    }

    if (name === "Uniform Cost" || name === "A*") {
      it("finds the lowest-cost path", () => {
        for (const [start, goal] of pairs) {
          if (fewestEdges(start, goal) === undefined) continue;
          const h = heuristicFor(example, SearchStrategy.A_STAR, goal);
          const { path, last } = run(search, start, goal, h);
          const optimal = lowestCost(example.graph, start, goal);
          expect(pathCost(path)).toBe(optimal);
          expect(last.currentCost).toBe(optimal);
        }
      });
    }
  });

  it("only yields statuses that exist in its flowchart, or that are skipped sub-steps", () => {
    const subSteps = new Set([
      Status.BetterNeighbour,
      Status.SkipNeighbour,
      Status.NewNeighbour,
    ]);
    const { start, goals } = directedGraph;
    const goal = [...goals][0];
    const { steps } = run(search, start, goal, () => 0);
    for (const step of steps) {
      expect(
        search.flowchart!.steps.has(step.status) || subSteps.has(step.status),
      ).toBe(true);
    }
  });
});

describe("flowchart decision arrows", () => {
  // linkStyle indices refer to arrows in the order they're declared.
  it.each(Object.entries(searches))(
    "%s points at the right arrows",
    (_n, s) => {
      const arrows = s
        .flowchart!.mermaid.split("\n")
        .map((l) => l.trim())
        .filter((l) => l.includes("-->"));
      for (const [status, decisions] of Object.entries(
        s.flowchart!.decisions,
      )) {
        for (const [answer, index] of Object.entries(decisions!)) {
          expect(arrows[index]).toMatch(
            new RegExp(`^${status}-- ${answer} -->`),
          );
        }
      }
    },
  );
});

describe("A* with an admissible but inconsistent heuristic", () => {
  // B is first reached (and expanded) via the expensive S->B edge, because
  // the heuristic overrates A. The cheaper S->A->B route is found later.
  const g: GraphNode = { x: 0, y: 0, edges: [] };
  const b: GraphNode = { x: 0, y: 0, edges: [{ destination: g, weight: 3 }] };
  const a: GraphNode = { x: 0, y: 0, edges: [{ destination: b, weight: 1 }] };
  const s: GraphNode = {
    x: 0,
    y: 0,
    edges: [
      { destination: a, weight: 1 },
      { destination: b, weight: 3 },
    ],
  };
  const h = (node: GraphNode) => (node === a ? 4 : 0);

  it("re-opens an expanded node when a cheaper path to it is found", () => {
    const { path, last } = run(searches["A*"], s, g, h);
    expect(path).toEqual([s, a, b, g]);
    expect(last.currentCost).toBe(5);
  });
});

describe("depth-first neighbour order", () => {
  const { binaryTree: tree } = { binaryTree };
  const [root] = tree.graph;
  const firstExpansion = (search: ISearch) =>
    [...search.search(root, () => false)].find(
      (s) => s.status === Status.TakeFromOpenSet && s.currentNode !== root,
    )!.currentNode;

  it("plain DFS explores the right-most child first", () => {
    expect(firstExpansion(DepthFirstSearch)).toBe(root.edges![1].destination);
  });

  it("reversed DFS explores the left-most child first", () => {
    expect(firstExpansion(DepthFirstSearchReversed)).toBe(
      root.edges![0].destination,
    );
  });

  it("handles nodes with no edges list", () => {
    const lonely: GraphNode = { x: 0, y: 0 };
    for (const search of Object.values(searches)) {
      const { last } = run(search, lonely, { x: 1, y: 1 }, () => 0);
      expect(last.status).toBe(Status.NoPath);
    }
  });
});
