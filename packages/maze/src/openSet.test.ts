import { describe, expect, it } from "vitest";
import { OpenSet } from "./openSet";

const drain = <T>(set: OpenSet<T>) => {
  const out: T[] = [];
  while (set.size) out.push(set.remove());
  return out;
};

describe("OpenSet", () => {
  it("as a stack, removes the most recently added first", () => {
    const set = new OpenSet<string>("stack");
    ["a", "b", "c"].forEach((n) => set.add(n));
    expect(drain(set)).toEqual(["c", "b", "a"]);
  });

  it("as a queue, removes the earliest added first", () => {
    const set = new OpenSet<string>("queue");
    ["a", "b", "c"].forEach((n) => set.add(n));
    expect(drain(set)).toEqual(["a", "b", "c"]);
  });

  it("as a priority queue, removes the lowest rank first, ties in insertion order", () => {
    const set = new OpenSet<string>();
    set.add("a", 3);
    set.add("b", 1);
    set.add("c", 2);
    set.add("d", 1);
    expect(drain(set)).toEqual(["b", "d", "c", "a"]);
  });

  it("skips deleted nodes, and re-adding a node replaces its rank", () => {
    const set = new OpenSet<string>();
    set.add("a", 1);
    set.add("b", 2);
    set.add("c", 3);
    set.delete("a");
    set.add("c", 0);
    expect(set.has("a")).toBe(false);
    expect(set.size).toBe(2);
    expect(drain(set)).toEqual(["c", "b"]);
  });

  it("keeps heap order over many random operations", () => {
    const set = new OpenSet<number>();
    const ranks = new Map<number, number>();
    for (let i = 0; i < 2000; i++) {
      const node = Math.floor(Math.random() * 300);
      const rank = Math.floor(Math.random() * 100);
      set.add(node, rank);
      ranks.set(node, rank);
    }
    const order = drain(set).map((n) => ranks.get(n)!);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).toHaveLength(ranks.size);
  });
});
