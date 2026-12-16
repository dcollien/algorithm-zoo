import { describe, expect, it } from "vitest";
import {
  RRT,
  RRTStar,
  type Status,
  type Edge,
  type IRRTStarOptions,
} from "./RRT";
import { findTreePath } from "./treePath";
import {
  dubins2dConfig,
  holonomic2dConfig,
  type IAlgorithmParameters,
  type RotationalAgentState,
} from "./rrtConfigs";
import {
  decisions as rrtDecisions,
  flowchart as rrtFlowchart,
} from "./rrtFlowchart";
import {
  decisions as rrtStarDecisions,
  flowchart as rrtStarFlowchart,
} from "./rrtStarFlowchart";
import { M } from "../../utils/math";

interface P {
  x: number;
  y: number;
}

const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

const run = <Q>(planner: RRT<Q>, start: Q) => {
  const generator = planner.generatePlan(start);
  const statuses: Status[] = [];
  let next = generator.next();
  while (!next.done) {
    statuses.push(next.value.status);
    next = generator.next();
  }
  return { result: next.value, statuses };
};

const parentOf = <Q>(edges: Map<Q, Edge<Q>[]>, node: Q) =>
  [...edges].find(([, out]) => out.some((e) => e.destination === node))?.[0];

// A planner in open space that visits the given points in order.
const scripted = (
  points: P[],
  {
    radius = 11,
    blocked = (_a: P, _b: P): boolean => false,
  }: { radius?: number; blocked?: (a: P, b: P) => boolean } = {},
): IRRTStarOptions<P> => {
  let i = 0;
  return {
    random: () => points[i++ % points.length],
    extend: (from, to) =>
      blocked(from, to) ? { isGoal: false } : { newNode: to, isGoal: false },
    connect: (from, to) => (blocked(from, to) ? undefined : {}),
    distance: dist,
    maxIterations: points.length,
    radius,
  };
};

const isPair = (a: P, b: P, c: P, d: P) =>
  (a === c && b === d) || (a === d && b === c);

describe("RRT*", () => {
  const S = { x: 0, y: 0 };
  const A = { x: 8, y: 6 };
  const B = { x: 0, y: 12 };
  const D = { x: 0, y: 20 };
  const C = { x: 0, y: 6 };

  // B and D are first reached the long way round via A. C then offers
  // B a shorter route.
  it("rewires a neighbour through the new node when that is cheaper", () => {
    const { result } = run(new RRTStar(scripted([A, B, D, C])), S);
    expect(parentOf(result.edges, B)).toBe(C);
    expect(result.costs!.get(B)).toBeCloseTo(12);
  });

  it("passes the saving on to the rewired node's descendants", () => {
    const { result } = run(new RRTStar(scripted([A, B, D, C])), S);
    expect(parentOf(result.edges, D)).toBe(B);
    expect(result.costs!.get(D)).toBeCloseTo(20);
  });

  it("does not rewire through a blocked connection", () => {
    const blocked = (a: P, b: P) => isPair(a, b, C, B);
    const { result } = run(new RRTStar(scripted([A, B, D, C], { blocked })), S);
    expect(parentOf(result.edges, B)).toBe(A);
    expect(result.costs!.get(B)).toBeCloseTo(20);
  });

  describe("choosing a parent", () => {
    const A2 = { x: 0, y: 10 };
    const B2 = { x: 10, y: 10 };

    it("picks the cheapest neighbour, not just the nearest", () => {
      const { result } = run(
        new RRTStar(scripted([A2, B2], { radius: 15 })),
        S,
      );
      expect(parentOf(result.edges, B2)).toBe(S);
    });

    it("skips a cheaper neighbour that cannot reach the new node", () => {
      const blocked = (a: P, b: P) => isPair(a, b, S, B2);
      const options = scripted([A2, B2], { radius: 15, blocked });
      const { result } = run(new RRTStar(options), S);
      expect(parentOf(result.edges, B2)).toBe(A2);
    });
  });

  describe("on a random run in open space", () => {
    const seeded = (seed: number) => () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };

    const openSpace = (): IRRTStarOptions<P> => {
      const rand = seeded(42);
      return {
        random: () => ({ x: rand() * 100, y: rand() * 100 }),
        extend: (from, to) => {
          const d = dist(from, to);
          const t = Math.min(1, 10 / d);
          return {
            newNode: {
              x: from.x + (to.x - from.x) * t,
              y: from.y + (to.y - from.y) * t,
            },
            isGoal: false,
          };
        },
        connect: () => ({}),
        distance: dist,
        maxIterations: 300,
        radius: 20,
      };
    };

    const start = { x: 50, y: 50 };
    const rrtStar = run(new RRTStar(openSpace()), start).result;
    const rrt = run(new RRT(openSpace()), start).result;

    const pathLength = (edges: Map<P, Edge<P>[]>, node: P) => {
      const path = findTreePath(edges, node);
      return path
        .slice(1)
        .reduce((sum, { node }, i) => sum + dist(path[i].node, node), 0);
    };

    it("keeps a tree: every node except the start has exactly one parent", () => {
      const incoming = new Map<P, number>();
      rrtStar.edges.forEach((out) =>
        out.forEach((e) =>
          incoming.set(e.destination, (incoming.get(e.destination) ?? 0) + 1),
        ),
      );
      for (const node of rrtStar.nodes) {
        expect(incoming.get(node) ?? 0).toBe(node === start ? 0 : 1);
        expect(findTreePath(rrtStar.edges, node)[0].node).toBe(start);
      }
    });

    it("records each node's cost as the length of its path from the start", () => {
      for (const node of rrtStar.nodes) {
        expect(rrtStar.costs!.get(node)).toBeCloseTo(
          pathLength(rrtStar.edges, node),
          6,
        );
      }
    });

    it("finds much straighter paths than plain RRT", () => {
      const detour = (result: typeof rrt) =>
        result.nodes
          .filter((n) => n !== start)
          .reduce(
            (sum, n) => sum + pathLength(result.edges, n) / dist(start, n),
            0,
          ) /
        (result.nodes.length - 1);
      expect(detour(rrtStar)).toBeLessThan(1.1);
      expect(detour(rrtStar)).toBeLessThan(detour(rrt));
    });
  });
});

describe.each([
  ["RRT", RRT],
  ["RRT*", RRTStar],
] as const)("%s iteration limit", (_name, Planner) => {
  it("runs exactly the maximum number of iterations before giving up", () => {
    const points = [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ];
    const { result } = run(new Planner(scripted(points)), { x: 0, y: 0 });
    expect(result.status).toBe("fail");
    expect(result.i).toBe(3);
    expect(result.nodes).toHaveLength(4);
  });
});

describe("flowcharts", () => {
  const cases = [
    [
      "RRT",
      rrtFlowchart,
      rrtDecisions,
      () => new RRT(scripted([{ x: 1, y: 1 }])),
    ],
    [
      "RRT*",
      rrtStarFlowchart,
      rrtStarDecisions,
      () => new RRTStar(scripted([{ x: 1, y: 1 }])),
    ],
  ] as const;

  it.each(cases)(
    "%s decision arrows point at the right arrows",
    (_n, chart, decisions) => {
      const arrows = chart()
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.includes("-->"));
      for (const [status, answers] of Object.entries(decisions)) {
        for (const [answer, index] of Object.entries(answers)) {
          expect(arrows[index]).toMatch(
            new RegExp(`^${status}-- ${answer} -->`),
          );
        }
      }
    },
  );

  it.each(cases)(
    "%s has a flowchart box for every step",
    (_n, chart, _d, planner) => {
      const { result, statuses } = run(planner(), { x: 0, y: 0 });
      const boxes = new Set(
        chart()
          .split("\n")
          .map((l) => l.match(/^(\w+)[[({]/)?.[1])
          .filter(Boolean),
      );
      for (const status of [...statuses, result.status]) {
        expect(boxes).toContain(status);
      }
    },
  );
});

describe("motion planning configs", () => {
  // A white image with optional black pixels
  const image = (
    width: number,
    height: number,
    isWall = (_x: number, _y: number) => false,
  ) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = isWall(x, y) ? 0 : 255;
        data.set([value, value, value, 255], (y * width + x) * 4);
      }
    }
    return { width, height, data, colorSpace: "srgb" } as ImageData;
  };

  const goal = { x: 100, y: 100, angle: 0 };
  const params = (
    overrides: Partial<IAlgorithmParameters> = {},
  ): IAlgorithmParameters => ({
    floorplanImage: image(200, 200, (x) => x >= 150 && x < 155),
    goal,
    agentRadius: 10,
    isEmpty: (c) => c.r !== 0 || c.g !== 0 || c.b !== 0,
    maxExplorationDistance: 40,
    maxIterations: 100,
    ...overrides,
  });

  const state = (x: number, y: number, angle = 0): RotationalAgentState => ({
    x,
    y,
    angle,
  });

  describe("straight-line (drone)", () => {
    const config = holonomic2dConfig(params());

    it("reports the goal when the new node ends up near it", () => {
      const { newNode, isGoal } = config.extend(state(70, 100), state(95, 100));
      expect(newNode).toMatchObject({ x: 95, y: 100 });
      expect(isGoal).toBe(true);
    });

    it("does not report the goal when only the starting point was near it", () => {
      const { newNode, isGoal } = config.extend(
        state(105, 100),
        state(105, 20),
      );
      expect(newNode).toMatchObject({ x: 105, y: 60 });
      expect(isGoal).toBe(false);
    });

    it("refuses motion into a wall", () => {
      expect(
        config.extend(state(120, 50), state(180, 50)).newNode,
      ).toBeUndefined();
      expect(config.connect(state(120, 50), state(180, 50))).toBeUndefined();
      expect(config.connect(state(50, 50), state(120, 120))).toEqual({});
    });

    it("treats the edge of the image as a wall", () => {
      expect(
        config.extend(state(20, 100), state(-30, 100)).newNode,
      ).toBeUndefined();
      expect(
        config.extend(state(100, 20), state(100, -30)).newNode,
      ).toBeUndefined();
    });
  });

  describe("Dubins path (vacuum cleaner)", () => {
    const config = dubins2dConfig(params({ turnRadius: 20 }));

    it("connects along a curve ending exactly at the target", () => {
      const target = state(80, 60, Math.PI / 2);
      const connection = config.connect(state(40, 40), target);
      expect(connection?.samples?.at(-1)).toBe(target);
    });

    it("refuses a connection through a wall", () => {
      expect(config.connect(state(120, 50), state(180, 50))).toBeUndefined();
    });

    it("compares headings across the 0/360 degree wrap-around", () => {
      // Just past the goal, facing (almost) the same way but written as
      // ~359 degrees vs the goal's ~0.6 degrees.
      const wrapped = dubins2dConfig(
        params({
          turnRadius: 20,
          maxExplorationDistance: 12,
          goal: { ...goal, angle: 0.01 },
        }),
      );
      const heading = M.TAU - 0.02;
      const from = state(92, 100, heading);
      const ahead = state(
        from.x + 48 * Math.cos(heading),
        from.y + 48 * Math.sin(heading),
        heading,
      );
      const { newNode, isGoal } = wrapped.extend(from, ahead);
      expect(newNode!.x).toBeGreaterThan(100);
      expect(newNode!.angle).toBeCloseTo(heading);
      expect(isGoal).toBe(true);
    });
  });
});

describe("findTreePath", () => {
  it("lists every node from the root to the destination, with the samples leading into each", () => {
    const [a, b, c] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ];
    const ab = [{ x: 0.5, y: 0 }];
    const bc = [{ x: 1.5, y: 0 }];
    const edges = new Map<P, Edge<P>[]>([
      [a, [{ destination: b, samples: ab }]],
      [b, [{ destination: c, samples: bc }]],
    ]);
    expect(findTreePath(edges, c)).toEqual([
      { node: a, samples: undefined },
      { node: b, samples: ab },
      { node: c, samples: bc },
    ]);
  });
});
