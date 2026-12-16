// A maze is a grid of cells stored row by row. Each cell holds a shade
// (0 = wall, 1-255 = open, darker costs more to cross), or START / GOAL.

export const START = -1;
export const GOAL = -2;

export interface Neighbour {
  node: number;
  weight: number;
}

export type Heuristic = (node: number) => number;

// The cost of moving into a cell, or null for a wall / outside the grid.
// The start and goal sit on plain open floor, so they cost 1 like it.
export const weightOf = (shade: number | undefined): number | null => {
  if (shade === undefined || shade === 0) return null;
  if (shade < 0) return 1;
  if (shade < 96) return 7;
  if (shade < 128) return 6;
  if (shade < 160) return 5;
  if (shade < 192) return 4;
  if (shade < 224) return 3;
  if (shade < 254) return 2;
  return 1;
};

export const createGrid = (maze: number[], width: number, height: number) => {
  const toIndex = (x: number, y: number) =>
    x < 0 || x >= width || y < 0 || y >= height ? null : y * width + x;

  const fromIndex = (index: number) => ({
    x: index % width,
    y: Math.floor(index / width),
  });

  const neighbours = (node: number): Neighbour[] => {
    const { x, y } = fromIndex(node);
    const result: Neighbour[] = [];
    for (const index of [
      toIndex(x + 1, y),
      toIndex(x - 1, y),
      toIndex(x, y + 1),
      toIndex(x, y - 1),
    ]) {
      const weight = index === null ? null : weightOf(maze[index]);
      if (index !== null && weight !== null) {
        result.push({ node: index, weight });
      }
    }
    return result;
  };

  // The same neighbours, but costing what it takes to move from each of
  // them into this node
  const reverseNeighbours = (node: number): Neighbour[] => {
    const weight = weightOf(maze[node]);
    return weight === null
      ? []
      : neighbours(node).map(({ node }) => ({ node, weight }));
  };

  const heuristics = {
    manhatten: (goal: number): Heuristic => {
      const g = fromIndex(goal);
      return (node) => {
        const { x, y } = fromIndex(node);
        return Math.abs(g.x - x) + Math.abs(g.y - y);
      };
    },
    euclid: (goal: number): Heuristic => {
      const g = fromIndex(goal);
      return (node) => {
        const { x, y } = fromIndex(node);
        return Math.hypot(g.x - x, g.y - y);
      };
    },
  };

  const find = (shade: number) =>
    maze.flatMap((value, index) => (value === shade ? [index] : []));

  return {
    toIndex,
    fromIndex,
    neighbours,
    reverseNeighbours,
    heuristics,
    find,
  };
};
