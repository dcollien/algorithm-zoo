import { describe, expect, it } from "vitest";
import generators from "./mazeGen";
import { createGrid, GOAL, START } from "./grid";

const size = 31;

const openCells = (maze: number[]) =>
  maze.filter((shade) => shade !== 0).length;

// Undirected connections between neighbouring open cells
const connections = (maze: number[]) => {
  const grid = createGrid(maze, size, size);
  return (
    maze.reduce(
      (sum, shade, i) => (shade === 0 ? sum : sum + grid.neighbours(i).length),
      0,
    ) / 2
  );
};

const reachable = (maze: number[], from: number) => {
  const grid = createGrid(maze, size, size);
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    for (const { node } of grid.neighbours(queue.shift()!)) {
      if (!seen.has(node)) {
        seen.add(node);
        queue.push(node);
      }
    }
  }
  return seen;
};

describe.each([
  ["path", false, false],
  ["path", true, false],
  ["path", true, true],
  ["circle", false, false],
  ["circle", true, false],
  ["circle", true, true],
  ["alternating", false, false],
  ["empty", false, false],
] as const)(
  "%s maze (graph: %s, weighted: %s)",
  (type, isGraph, isWeighted) => {
    const mazes = Array.from({ length: 10 }, () =>
      generators[type](size, size, isGraph, isWeighted),
    );

    it("has one start and one goal, connected to each other", () => {
      for (const maze of mazes) {
        expect(maze).toHaveLength(size * size);
        expect(maze.filter((s) => s === START)).toHaveLength(1);
        expect(maze.filter((s) => s === GOAL)).toHaveLength(1);
        expect(
          reachable(maze, maze.indexOf(START)).has(maze.indexOf(GOAL)),
        ).toBe(true);
      }
    });

    if (!isGraph) {
      it("can reach every open cell from the start", () => {
        for (const maze of mazes) {
          expect(reachable(maze, maze.indexOf(START)).size).toBe(
            openCells(maze),
          );
        }
      });
    }

    if (type === "path" || type === "circle") {
      it(
        isGraph
          ? "has loops"
          : "has no loops (exactly one route between any two cells)",
        () => {
          for (const maze of mazes) {
            const isTree = connections(maze) === openCells(maze) - 1;
            expect(isTree).toBe(!isGraph);
          }
        },
      );

      it(
        isWeighted
          ? "has cells of differing costs"
          : "has only walls and plain floor",
        () => {
          for (const maze of mazes) {
            const shades = new Set(maze.filter((s) => s > 0));
            expect(shades.size > 1).toBe(isWeighted);
          }
        },
      );
    }
  },
);
