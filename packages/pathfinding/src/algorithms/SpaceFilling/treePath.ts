import type { Edge } from "./RRT";

export interface PathNode<Q> {
  node: Q;
  // Intermediate samples along the edge arriving at this node, if any
  samples?: Q[];
}

// The tree path from its root to the given node, as a list of nodes, each
// paired with the edge samples leading into it.
export const findTreePath = <Q>(
  edges: Map<Q, Edge<Q>[]>,
  destination: Q,
): PathNode<Q>[] => {
  const incoming = new Map<Q, { parent: Q; edge: Edge<Q> }>();
  edges.forEach((outgoing, parent) => {
    outgoing.forEach((edge) =>
      incoming.set(edge.destination, { parent, edge }),
    );
  });

  const path: PathNode<Q>[] = [];
  let current: Q | undefined = destination;
  while (current !== undefined) {
    const arrival = incoming.get(current);
    path.unshift({ node: current, samples: arrival?.edge.samples });
    current = arrival?.parent;
  }
  return path;
};
