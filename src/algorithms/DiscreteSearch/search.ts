import type { GraphNode, Edge } from "../../dataStructures/Graph";
import type { NodeSet } from "./nodeSets";

interface Path {
  cost: number;
  rank: number;
  previous?: GraphNode;
}

export enum Status {
  Start = "start",
  InitOpenSet = "initOpenSet",
  InitCurrentNode = "initCurrentNode",
  IsGoal = "isGoal",
  IsEmpty = "isEmpty",
  TakeFromOpenSet = "takeFromOpenSet",
  Expand = "expand",
  Neighbours = "neighbours",
  NoPath = "noPath",
  BetterNeighbour = "betterNeighbour",
  SkipNeighbour = "skipNeighbour",
  NewNeighbour = "newNeighbour",
  Goal = "goal",
}

function getPathNodes(
  destination: GraphNode | null,
  paths: Map<GraphNode, Path>,
) {
  // Returns the nodes from the start node (included) to the destination node,
  // by following each node's "previous" link back to the start.
  const nodes: GraphNode[] = [];
  let current = destination;

  while (current && paths.has(current)) {
    nodes.unshift(current);
    current = paths.get(current)!.previous ?? null;
  }

  return nodes;
}

export interface SearchStepResult {
  status: Status;
  currentNode: GraphNode | null;
  openSet: NodeSet | null;
  closedSet?: Set<GraphNode>;
  getBestPath: () => GraphNode[];
  neighbours?: Edge[];
  currentNeighbour?: GraphNode;
  choice?: boolean;
  currentCost?: number;
}

export const startResult = {
  status: Status.Start,
  currentNode: null,
  openSet: null,
  getBestPath: () => [],
};

export function* search(
  start: GraphNode,
  openSet: NodeSet,
  isGoal: (node: GraphNode) => boolean,
  expandNode?: (node: GraphNode) => Edge[],
  calculateRank?: (node: GraphNode, pathCost: number) => number,
): Generator<SearchStepResult> {
  const paths = new Map<GraphNode, Path>();
  const closedSet = new Set<GraphNode>();
  let current: GraphNode | null = null;
  let currentPath: Path | undefined;

  const stepResult = (
    status: Status,
    {
      neighbours,
      choice,
      currentNeighbour,
    }: { neighbours?: Edge[]; choice?: boolean; currentNeighbour?: GraphNode },
  ) => ({
    status,
    currentNode: current,
    openSet,
    closedSet,
    getBestPath,
    currentCost: currentPath?.cost,
    neighbours,
    choice,
    currentNeighbour,
  });

  const getBestPath = () => getPathNodes(current, paths);

  openSet.insert(start, 0);
  yield stepResult(Status.InitOpenSet, {});

  current = start;
  currentPath = { cost: 0, rank: 0 };
  paths.set(current, currentPath);

  yield stepResult(Status.InitCurrentNode, {});

  while (!isGoal(current)) {
    yield stepResult(Status.IsGoal, { choice: false });

    if (openSet.isEmpty()) {
      yield stepResult(Status.IsEmpty, { choice: true });
      yield stepResult(Status.NoPath, {});
      return;
    }
    yield stepResult(Status.IsEmpty, { choice: false });

    current = openSet.remove();
    currentPath = paths.get(current);

    closedSet.add(current);
    yield stepResult(Status.TakeFromOpenSet, {});

    const neighbours = expandNode ? expandNode(current) : (current.edges ?? []);
    yield stepResult(Status.Expand, { neighbours });

    for (const edge of neighbours) {
      const neighbour = edge.destination;
      const pathCost = (currentPath?.cost ?? 0) + (edge.weight ?? 1);
      const rank = calculateRank
        ? calculateRank(neighbour, pathCost)
        : pathCost;

      const existingPathToNeighbour = paths.get(neighbour);

      if (existingPathToNeighbour !== undefined) {
        // another path to this neighbour was previously opened
        if (openSet.decreaseRankTo && rank < existingPathToNeighbour.rank) {
          // this set supports ranking, and the new path ranks better:
          // switch the neighbour over to the new path
          existingPathToNeighbour.cost = pathCost;
          existingPathToNeighbour.rank = rank;
          existingPathToNeighbour.previous = current;

          if (closedSet.has(neighbour)) {
            // it was already expanded via a worse path; re-open it so
            // the improvement carries through to its neighbours
            closedSet.delete(neighbour);
            openSet.insert(neighbour, rank);
          } else {
            openSet.decreaseRankTo(neighbour, rank);
          }

          yield stepResult(Status.BetterNeighbour, {
            neighbours,
            currentNeighbour: neighbour,
          });
        } else {
          // otherwise skip this neighbour and
          // use the other path
          yield stepResult(Status.SkipNeighbour, {
            neighbours,
            currentNeighbour: neighbour,
          });
        }
      } else {
        // no existing path to this neighbour, add it to the open set
        openSet.insert(neighbour, rank);
        paths.set(neighbour, {
          cost: pathCost,
          rank,
          previous: current,
        });

        yield stepResult(Status.NewNeighbour, {
          neighbours,
          currentNeighbour: neighbour,
        });
      }
    }
    yield stepResult(Status.Neighbours, { neighbours });
  }
  yield stepResult(Status.IsGoal, { choice: true });

  yield stepResult(Status.Goal, {});
}

export interface ISearch {
  flowchart?: {
    mermaid: string;
    steps: Set<Status>;
    decisions: {
      [key in Status]?: {
        [key: string]: number;
      };
    };
  };
  search(
    start: GraphNode,
    isGoal: (node: GraphNode) => boolean,
    heuristic?: (node: GraphNode) => number,
  ): Generator<SearchStepResult>;
}
