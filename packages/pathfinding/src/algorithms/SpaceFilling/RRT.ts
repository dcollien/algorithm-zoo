export type ExtendFunc<Q> = (
  from: Q,
  to: Q,
) => {
  newNode?: Q;
  isGoal: boolean;
  samples?: Q[];
};

export interface IRRTOptions<Q> {
  // Generate a random configuration
  random: () => Q;

  // Extend from a node toward a configuration,
  // returning {newNode, isGoal}
  // A node of null indicates no connection to the destination
  extend: ExtendFunc<Q>;

  // Distance from one node to another
  distance: (from: Q, to: Q) => number;

  // Iterations before giving up
  maxIterations: number;
}

export interface IRRTStarOptions<Q> extends IRRTOptions<Q> {
  // Exploration radius
  radius: number;

  // Try to join one configuration directly to another (no distance limit).
  // Returns undefined if the motion would collide, otherwise any
  // intermediate samples along the way.
  connect: (from: Q, to: Q) => { samples?: Q[] } | undefined;
}

export enum Status {
  Start = "start",
  IterationCheck = "iterationCheck",
  RandomConfig = "randomConfig",
  NearestNeighbour = "nearestNeighbour",
  Extend = "extend",
  CanConnect = "canConnect",
  AddToTree = "addToTree",
  GoalCheck = "goalCheck",
  Increment = "increment",
  GoalFound = "success",
  Fail = "fail",

  // RRT* States
  FindNeighbourhood = "findNeighbourhood",
  FindLowestCostNeighbour = "findLowestCostNeighbour",
  Rewire = "rewire",
}

export interface Edge<Q> {
  destination: Q;
  samples?: Q[];
}

export interface IStepResult<Q> {
  status: Status;
  nodes: Q[];
  edges: Map<Q, Edge<Q>[]>;
  i: number;
  isPassed?: boolean;
  randomNode?: Q;
  nearestNode?: Q;
  newNode?: Q | null;
  neighbourhood?: [number, Q][];
  neighbourhoodRadius?: number;
  lowestCostNode?: Q;
  costs?: Map<Q, number>;
}

export type PlanGenerator<Q> = Generator<IStepResult<Q>, IStepResult<Q>>;

export class RRT<Q> {
  options: IRRTOptions<Q>;
  generator?: PlanGenerator<Q>;

  constructor(options: IRRTOptions<Q>) {
    this.options = options;
  }

  generatePlan(start: Q): PlanGenerator<Q> {
    this.generator = this.buildGenerator(start);
    return this.generator;
  }

  *buildGenerator(start: Q): PlanGenerator<Q> {
    const nodes = [start];
    const edges = new Map<Q, Edge<Q>[]>();

    let i = 0;

    yield {
      status: Status.Start,
      nodes,
      edges,
      i,
    };

    while (i < this.options.maxIterations) {
      yield {
        status: Status.IterationCheck,
        nodes,
        edges,
        isPassed: true,
        i,
      };

      const randomNode = this.options.random();

      yield {
        status: Status.RandomConfig,
        nodes,
        edges,
        randomNode,
        i,
      };

      const nearestNode = this.getNearestNode(nodes, randomNode);

      yield {
        status: Status.NearestNeighbour,
        nodes,
        edges,
        randomNode,
        nearestNode,
        i,
      };

      const { isGoal, newNode, samples } = this.options.extend(
        nearestNode,
        randomNode,
      );

      yield {
        status: Status.Extend,
        nodes,
        edges,
        randomNode,
        nearestNode,
        newNode,
        i,
      };

      if (newNode) {
        yield {
          status: Status.CanConnect,
          nodes,
          edges,
          randomNode,
          nearestNode,
          newNode,
          isPassed: true,
          i,
        };

        // Add newNode to tree
        nodes.push(newNode);

        // Add edge to tree
        const nodeEdges = edges.get(nearestNode);
        const newNodeEdges = nodeEdges || [];
        newNodeEdges.push({
          destination: newNode,
          samples,
        });
        edges.set(nearestNode, newNodeEdges);

        yield {
          status: Status.AddToTree,
          nodes,
          edges,
          randomNode,
          nearestNode,
          newNode,
          i,
        };
        if (isGoal) {
          yield {
            status: Status.GoalCheck,
            nodes,
            edges,
            newNode,
            isPassed: true,
            i,
          };
          break;
        } else {
          yield {
            status: Status.GoalCheck,
            nodes,
            edges,
            newNode,
            isPassed: false,
            i,
          };
        }
      } else {
        yield {
          status: Status.CanConnect,
          nodes,
          edges,
          randomNode,
          nearestNode,
          isPassed: false,
          i,
        };
      }

      i++;
      yield {
        status: Status.Increment,
        nodes,
        edges,
        i,
      };
    }

    let status = Status.GoalFound;

    if (i >= this.options.maxIterations) {
      yield {
        status: Status.IterationCheck,
        nodes,
        edges,
        isPassed: false,
        i,
      };
      status = Status.Fail;
    }

    return {
      nodes,
      edges,
      status,
      i,
    };
  }

  getNearestNode(nodes: Q[], config: Q) {
    const distances = nodes.map((treeNode: Q): [number, Q] => [
      this.options.distance(treeNode, config),
      treeNode,
    ]);

    let nearest = distances[0];
    for (let i = 0; i < distances.length; i++) {
      const candidate = distances[i];
      nearest = candidate[0] < nearest[0] ? candidate : nearest;
    }

    return nearest[1];
  }
}

export class RRTStar<Q> extends RRT<Q> {
  radius: number;
  connect: IRRTStarOptions<Q>["connect"];

  constructor(options: IRRTStarOptions<Q>) {
    super(options);
    this.radius = options.radius;
    this.connect = options.connect;
  }

  getNearestNeighbours(nodes: Q[], config: Q) {
    const distances = nodes.map((treeNode: Q): [number, Q] => [
      this.options.distance(treeNode, config),
      treeNode,
    ]);

    return distances.filter(([dist]) => dist < this.radius);
  }

  chooseParent(
    newNode: Q,
    nearestNode: Q,
    nearestSamples: Q[] | undefined,
    neighbourhood: [number, Q][],
    costs: Map<Q, number>,
  ) {
    // Default to the motion that was just simulated from the nearest node
    let best = {
      node: nearestNode,
      cost:
        costs.get(nearestNode)! + this.options.distance(nearestNode, newNode),
      samples: nearestSamples,
    };

    const candidates = neighbourhood
      .map(([dist, node]) => ({ node, cost: costs.get(node)! + dist }))
      .filter(({ cost }) => cost < best.cost)
      .sort((a, b) => a.cost - b.cost);

    // Take the cheapest neighbour that can actually reach the new node
    for (const candidate of candidates) {
      const connection = this.connect(candidate.node, newNode);
      if (connection) {
        best = { ...candidate, samples: connection.samples };
        break;
      }
    }

    return best;
  }

  rewireNeighbourhood(
    start: Q,
    newNode: Q,
    parent: Q,
    neighbourhood: [number, Q][],
    edges: Map<Q, Edge<Q>[]>,
    costs: Map<Q, number>,
    parents: Map<Q, Q>,
  ) {
    const newNodeCost = costs.get(newNode)!;
    const newEdges = edges.get(newNode) ?? [];

    neighbourhood.forEach(([, node]) => {
      if (node === parent || node === start) return;

      // Compare the node's current cost with the cost when reached via
      // the new node (motion may not be symmetric, so measure that way)
      const originalCost = costs.get(node)!;
      const newCost = newNodeCost + this.options.distance(newNode, node);
      if (newCost >= originalCost) return;

      const connection = this.connect(newNode, node);
      if (!connection) return;

      // Detach from the previous parent, and join to the new node instead
      const oldParent = parents.get(node)!;
      edges.set(
        oldParent,
        (edges.get(oldParent) ?? []).filter((e) => e.destination !== node),
      );
      newEdges.push({ destination: node, samples: connection.samples });
      parents.set(node, newNode);

      // The whole subtree below this node is now cheaper by the same amount
      const saving = originalCost - newCost;
      const subtree = [node];
      while (subtree.length) {
        const descendant = subtree.pop()!;
        costs.set(descendant, costs.get(descendant)! - saving);
        edges.get(descendant)?.forEach((e) => subtree.push(e.destination));
      }
    });

    edges.set(newNode, newEdges);
  }

  *buildGenerator(start: Q): PlanGenerator<Q> {
    const nodes = [start];
    const edges = new Map<Q, Edge<Q>[]>();

    const costs = new Map<Q, number>();
    const parents = new Map<Q, Q>();

    costs.set(start, 0);

    let i = 0;

    yield {
      status: Status.Start,
      nodes,
      edges,
      i,
    };

    while (i < this.options.maxIterations) {
      yield {
        status: Status.IterationCheck,
        nodes,
        edges,
        isPassed: true,
        i,
      };

      const randomNode = this.options.random();

      yield {
        status: Status.RandomConfig,
        nodes,
        edges,
        randomNode,
        i,
      };

      const nearestNode = this.getNearestNode(nodes, randomNode);

      yield {
        status: Status.NearestNeighbour,
        nodes,
        edges,
        randomNode,
        nearestNode,
        i,
      };

      const { isGoal, newNode, samples } = this.options.extend(
        nearestNode,
        randomNode,
      );

      yield {
        status: Status.Extend,
        nodes,
        edges,
        randomNode,
        nearestNode,
        newNode,
        i,
      };

      if (newNode) {
        yield {
          status: Status.CanConnect,
          nodes,
          edges,
          randomNode,
          nearestNode,
          newNode,
          isPassed: true,
          i,
        };

        const neighbourhood = this.getNearestNeighbours(nodes, newNode);

        yield {
          status: Status.FindNeighbourhood,
          nodes,
          edges,
          randomNode,
          newNode,
          neighbourhood,
          neighbourhoodRadius: this.radius,
          i,
        };

        const best = this.chooseParent(
          newNode,
          nearestNode,
          samples,
          neighbourhood,
          costs,
        );
        const lowestCostNode = best.node;

        yield {
          status: Status.FindLowestCostNeighbour,
          nodes,
          edges,
          newNode,
          neighbourhood,
          neighbourhoodRadius: this.radius,
          lowestCostNode,
          i,
        };

        // Add newNode to tree, joined from lowestCostNode
        nodes.push(newNode);
        edges.set(lowestCostNode, [
          ...(edges.get(lowestCostNode) ?? []),
          { destination: newNode, samples: best.samples },
        ]);
        parents.set(newNode, lowestCostNode);
        costs.set(newNode, best.cost);

        yield {
          status: Status.AddToTree,
          nodes,
          edges,
          newNode,
          neighbourhood,
          neighbourhoodRadius: this.radius,
          lowestCostNode,
          i,
        };

        this.rewireNeighbourhood(
          start,
          newNode,
          lowestCostNode,
          neighbourhood,
          edges,
          costs,
          parents,
        );

        yield {
          status: Status.Rewire,
          nodes,
          edges,
          newNode,
          neighbourhood,
          neighbourhoodRadius: this.radius,
          lowestCostNode,
          i,
        };

        yield {
          status: Status.GoalCheck,
          nodes,
          edges,
          newNode,
          isPassed: isGoal,
          i,
        };
        if (isGoal) break;
      } else {
        yield {
          status: Status.CanConnect,
          nodes,
          edges,
          randomNode,
          nearestNode,
          isPassed: false,
          i,
        };
      }

      i++;
      yield {
        status: Status.Increment,
        nodes,
        edges,
        i,
      };
    }

    let status = Status.GoalFound;

    if (i >= this.options.maxIterations) {
      yield {
        status: Status.IterationCheck,
        nodes,
        edges,
        isPassed: false,
        i,
      };
      status = Status.Fail;
    }

    return {
      nodes,
      edges,
      costs,
      status,
      i,
    };
  }
}
