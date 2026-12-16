import { OpenSet, type Ordering } from "./openSet";
import type { Heuristic, Neighbour } from "./grid";

type Node = number;
type IsGoal = (node: Node) => boolean;
type ExpandNode = (node: Node) => Neighbour[];

export type Action = "loop" | "expanded" | "found" | "giveup";

export interface SearchStep {
  action: Action;
  current: Node | null;
  open: { has(node: Node): boolean };
  closed: Set<Node>;
  neighbours: Set<Node>;
  // From the start to the current node
  path: Node[];
  cost: number | undefined;
  nodesA?: NodeStore;
  nodesB?: NodeStore;
}

const shuffle = <T>(a: T[]) => {
  for (let i = a.length; i; i--) {
    const j = Math.floor(Math.random() * i);
    [a[i - 1], a[j]] = [a[j], a[i - 1]];
  }
};

const neighbourSet = (neighbours: Neighbour[] | null) =>
  new Set((neighbours ?? []).map(({ node }) => node));

// Each reached node's cost from the root, and the node it was reached from
export class NodeStore {
  nodes = new Map<Node, { parent: Node | null; cost: number }>();
  heuristic: Heuristic | null = null;

  set(node: Node, data: { parent: Node | null; cost: number }) {
    this.nodes.set(node, data);
  }

  g(node: Node | null) {
    return node === null ? undefined : this.nodes.get(node)?.cost;
  }

  has(node: Node) {
    return this.nodes.has(node);
  }

  // From the root to the given node
  pathToRoot(node: Node | null): Node[] {
    const path: Node[] = [];
    for (let current = node; current !== null;) {
      path.unshift(current);
      current = this.nodes.get(current)?.parent ?? null;
    }
    return path;
  }
}

interface SearchOptions {
  collection?: Ordering;
  randomize?: boolean;
  useCost?: boolean;
  heuristic?: Heuristic | null;
}

function* search(
  start: Node,
  isGoal: IsGoal,
  expandNode: ExpandNode,
  options: SearchOptions = {},
): Generator<SearchStep> {
  const nodes = new NodeStore();
  const useCost = options.useCost;
  const heuristic = options.heuristic ?? null;
  const open = new OpenSet<Node>(options.collection);
  const closed = new Set<Node>();

  nodes.set(start, { parent: null, cost: 0 });
  let current = start;

  const show = (
    action: Action,
    neighbours: Neighbour[] | null = null,
  ): SearchStep => ({
    action,
    current,
    open,
    closed,
    neighbours: neighbourSet(neighbours),
    path: nodes.pathToRoot(current),
    cost: nodes.g(current),
  });

  open.add(current, 0);

  for (;;) {
    if (open.size === 0) {
      yield show("giveup");
      return;
    }

    yield show("loop");

    current = open.remove();
    if (isGoal(current)) break;
    closed.add(current);

    const neighbours = expandNode(current);
    if (options.randomize) {
      shuffle(neighbours);
    }

    yield show("expanded", neighbours);
    for (const { node: neighbour, weight } of neighbours) {
      let neighbourInOpen = open.has(neighbour);
      let neighbourInClosed = closed.has(neighbour);

      // cost-to-start of this neighbour is the
      // cost of the current node + the cost of movement to the neighbour
      const cost = nodes.g(current)! + weight;
      let rank = 0;

      if (useCost) {
        if (neighbourInOpen && cost < nodes.g(neighbour)!) {
          // remove old neighbour from "open", because new path is better
          open.delete(neighbour);
          neighbourInOpen = false;
        }
        if (neighbourInClosed && cost < nodes.g(neighbour)!) {
          // similarly, remove old neighbour from "closed"
          closed.delete(neighbour);
          neighbourInClosed = false;
        }
        rank += cost;
      }

      if (heuristic !== null) {
        rank += heuristic(neighbour);
      }

      if (!neighbourInOpen && !neighbourInClosed) {
        nodes.set(neighbour, { parent: current, cost });
        open.add(neighbour, rank);
      }
    }
  }

  yield show("found");
}

function* biSearch(
  a: Node,
  b: Node,
  expandNode: ExpandNode,
  // Neighbours of a node, with the cost of moving from them *into* the
  // node: the goal side searches backwards, so needs those costs
  expandNodeReverse: ExpandNode,
  options: {
    useCost?: boolean;
    heuristicA?: Heuristic;
    heuristicB?: Heuristic;
  } = {},
): Generator<SearchStep> {
  const nodesA = new NodeStore();
  const nodesB = new NodeStore();
  const useCost = options.useCost;
  nodesA.heuristic = options.heuristicA ?? null;
  nodesB.heuristic = options.heuristicB ?? null;

  const open = new OpenSet<Node>();
  const closed = new Set<Node>();

  nodesA.set(a, { cost: 0, parent: null });
  nodesB.set(b, { cost: 0, parent: null });

  let current = a;

  const show = (
    action: Action,
    neighbours: Neighbour[] | null = null,
  ): SearchStep => {
    let path: Node[] = [];
    if (nodesA.has(current) && nodesB.has(current)) {
      path = [
        ...nodesA.pathToRoot(current),
        ...nodesB.pathToRoot(current).reverse().slice(1),
      ];
    } else if (nodesA.has(current)) {
      path = nodesA.pathToRoot(current);
    } else if (nodesB.has(current)) {
      path = nodesB.pathToRoot(current);
    }

    return {
      action,
      current,
      open,
      closed,
      neighbours: neighbourSet(neighbours),
      path,
      cost: (nodesA.g(current) ?? 0) + (nodesB.g(current) ?? 0),
      nodesA,
      nodesB,
    };
  };

  open.add(a, 0);
  open.add(b, 0);

  for (;;) {
    if (open.size === 0) {
      yield show("giveup");
      return;
    }

    yield show("loop");

    current = open.remove();

    const nodes = nodesA.has(current) ? nodesA : nodesB;
    const otherSide = nodesA.has(current) ? nodesB : nodesA;

    if (otherSide.has(current)) {
      yield show("found");
      return;
    }

    closed.add(current);

    const neighbours =
      nodes === nodesA ? expandNode(current) : expandNodeReverse(current);
    yield show("expanded", neighbours);
    for (const { node: neighbour, weight } of neighbours) {
      let neighbourInOpen = open.has(neighbour);
      let neighbourInClosed = closed.has(neighbour);

      const cost = nodes.g(current)! + weight;
      const nodeProperties = { parent: current, cost };
      let rank = 0;

      if (useCost) {
        if (neighbourInOpen && cost < nodes.g(neighbour)!) {
          open.delete(neighbour);
          neighbourInOpen = false;
        }
        if (neighbourInClosed && cost < nodes.g(neighbour)!) {
          closed.delete(neighbour);
          neighbourInClosed = false;
        }
        rank += cost;
      }

      if (nodes.heuristic !== null) {
        rank += nodes.heuristic(neighbour);
      }

      if (!neighbourInOpen && !neighbourInClosed) {
        nodes.set(neighbour, nodeProperties);
        open.add(neighbour, rank);
      } else if (!nodes.has(neighbour)) {
        nodes.set(neighbour, nodeProperties);
      }
    }
  }
}

interface DepthFirstOptions {
  show: (
    action: Action,
    node: Node | null,
    neighbours?: Neighbour[] | null,
  ) => SearchStep;
  expandNode: ExpandNode;
  isGoal: IsGoal;
  closed: Set<Node>;
  nodes: NodeStore;
  heuristic?: Heuristic;
}

interface DepthLimitedResult {
  goal?: boolean;
  noGoal?: boolean;
  node?: Node | null;
}

function* depthLimited(
  node: Node,
  bound: number,
  visited: Set<Node>,
  opts: DepthFirstOptions,
  returnVal: DepthLimitedResult,
): Generator<SearchStep> {
  yield opts.show("loop", node);

  if (opts.isGoal(node)) {
    returnVal.goal = true;
    returnVal.node = node;
    return;
  } else if (bound === 0) {
    returnVal.goal = false;
    returnVal.node = node;
    return;
  }

  visited.add(node);
  const neighbours = opts.expandNode(node);
  yield opts.show("expanded", node, neighbours);

  let numSkipped = 0;
  for (const { node: neighbour, weight } of neighbours) {
    if (visited.has(neighbour)) {
      numSkipped++;
      continue;
    }

    opts.nodes.set(neighbour, {
      parent: node,
      cost: opts.nodes.g(node)! + weight,
    });
    opts.closed.add(neighbour);

    const result: DepthLimitedResult = {};
    yield* depthLimited(neighbour, bound - 1, visited, opts, result);
    if (result.goal) {
      returnVal.goal = true;
      returnVal.node = result.node;
      return;
    } else if (result.noGoal) {
      numSkipped++;
    }
  }

  visited.delete(node);

  if (numSkipped === neighbours.length) {
    returnVal.noGoal = true;
  }

  returnVal.goal = false;
  returnVal.node = node;
}

interface BoundedResult {
  goal?: boolean;
  node?: Node | null;
  rank?: number;
}

function* recursiveSearch(
  node: Node,
  cost: number,
  bound: number,
  visited: Set<Node>,
  opts: DepthFirstOptions & { heuristic: Heuristic },
  returnVal: BoundedResult,
): Generator<SearchStep> {
  const rank = cost + opts.heuristic(node);

  yield opts.show("loop", node);

  if (rank > bound) {
    returnVal.goal = false;
    returnVal.node = node;
    returnVal.rank = rank;
    return;
  }

  if (opts.isGoal(node)) {
    returnVal.goal = true;
    returnVal.node = node;
    return;
  }

  let minResult: BoundedResult = { node: null, rank: Infinity };

  visited.add(node);

  const neighbours = opts.expandNode(node);
  yield opts.show("expanded", node, neighbours);

  for (const { node: neighbour, weight } of neighbours) {
    if (visited.has(neighbour)) {
      continue;
    }

    opts.nodes.set(neighbour, { parent: node, cost: cost + weight });
    opts.closed.add(neighbour);

    const result: BoundedResult = {};
    yield* recursiveSearch(
      neighbour,
      cost + weight,
      bound,
      visited,
      opts,
      result,
    );

    if (result.goal) {
      returnVal.goal = true;
      returnVal.node = result.node;
      return;
    } else if (result.rank! < minResult.rank!) {
      minResult = result;
    }
  }

  visited.delete(node);

  returnVal.goal = false;
  returnVal.node = minResult.node;
  returnVal.rank = minResult.rank;
}

const depthFirstShow =
  (getNodes: () => NodeStore, closed: Set<Node>) =>
  (
    action: Action,
    node: Node | null,
    neighbours: Neighbour[] | null = null,
  ): SearchStep => {
    const nodes = getNodes();
    return {
      action,
      current: node,
      open: new Set(nodes.nodes.keys()),
      closed,
      neighbours: neighbourSet(neighbours),
      path: nodes.pathToRoot(node),
      cost: nodes.g(node),
    };
  };

const algos = {
  *depthFirst(start: Node, isGoal: IsGoal, expandNode: ExpandNode) {
    // Search using a stack, with neighbours in a random order
    yield* search(start, isGoal, expandNode, {
      collection: "stack",
      randomize: true,
    });
  },

  *breadthFirst(start: Node, isGoal: IsGoal, expandNode: ExpandNode) {
    yield* search(start, isGoal, expandNode, { collection: "queue" });
  },

  *costDirected(start: Node, isGoal: IsGoal, expandNode: ExpandNode) {
    yield* search(start, isGoal, expandNode, { useCost: true });
  },

  *greedy(
    start: Node,
    isGoal: IsGoal,
    expandNode: ExpandNode,
    heuristic: Heuristic,
  ) {
    yield* search(start, isGoal, expandNode, { useCost: false, heuristic });
  },

  *aStar(
    start: Node,
    isGoal: IsGoal,
    expandNode: ExpandNode,
    heuristic: Heuristic,
  ) {
    yield* search(start, isGoal, expandNode, { useCost: true, heuristic });
  },

  *biCostDirected(
    a: Node,
    b: Node,
    expandNode: ExpandNode,
    expandNodeReverse: ExpandNode,
  ) {
    yield* biSearch(a, b, expandNode, expandNodeReverse, { useCost: true });
  },

  *biAStar(
    a: Node,
    b: Node,
    expandNode: ExpandNode,
    expandNodeReverse: ExpandNode,
    heuristicA: Heuristic,
    heuristicB: Heuristic,
  ) {
    yield* biSearch(a, b, expandNode, expandNodeReverse, {
      useCost: true,
      heuristicA,
      heuristicB,
    });
  },

  *iterativeDeepening(start: Node, isGoal: IsGoal, expandNode: ExpandNode) {
    let nodes = new NodeStore();
    const closed = new Set<Node>();
    const show = depthFirstShow(() => nodes, closed);

    for (let bound = 0; ; bound++) {
      nodes = new NodeStore();
      nodes.set(start, { parent: null, cost: 0 });
      const result: DepthLimitedResult = {};
      yield* depthLimited(
        start,
        bound,
        new Set(),
        { show, expandNode, isGoal, closed, nodes },
        result,
      );
      if (result.goal) {
        yield show("found", result.node ?? null);
        return;
      }
      if (result.noGoal) {
        yield show("giveup", result.node ?? null);
        return;
      }
    }
  },

  *IDAstar(
    start: Node,
    isGoal: IsGoal,
    expandNode: ExpandNode,
    heuristic: Heuristic,
  ) {
    let nodes = new NodeStore();
    const closed = new Set<Node>();
    const show = depthFirstShow(() => nodes, closed);

    let bound = heuristic(start);
    for (;;) {
      nodes = new NodeStore();
      nodes.set(start, { parent: null, cost: 0 });
      const result: BoundedResult = {};
      yield* recursiveSearch(
        start,
        0,
        bound,
        new Set(),
        { show, heuristic, expandNode, isGoal, closed, nodes },
        result,
      );
      if (result.goal) {
        yield show("found", result.node ?? null);
        return;
      }
      if (result.rank === Infinity) {
        yield show("giveup", result.node ?? null);
        return;
      }
      bound = result.rank!;
    }
  },
};

export default algos;
