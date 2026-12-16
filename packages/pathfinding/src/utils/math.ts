export const M = {
  TAU: Math.PI * 2,
  vary: function (amt: number) {
    return 2 * amt * (Math.random() - 0.5);
  },
  rand: function (amt: number) {
    return amt * Math.random();
  },
  randInt: function (amt: number) {
    return Math.floor(M.rand(amt));
  },
  randRange: function (min: number, max: number) {
    return Math.random() * (max - min) + min;
  },
  randIntRange: function (min: number, max: number) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(M.randRange(min, max));
  },
  lerp: function (t: number, from: number, to: number) {
    return t * to + (1 - t) * from;
  },
  sq: function (x: number) {
    return x * x;
  },
  cube: function (x: number) {
    return x * x * x;
  },
  clamp: (values: number[], max: number, min = 0) =>
    values.map((value) => Math.min(max, Math.max(min, value))),
  sum: (...args: number[]) =>
    args.reduce((acc: number, val: number) => acc + val, 0),
  product: (...args: number[]) =>
    args.reduce((acc: number, val: number) => acc * val, 1),
  fmodr: (x: number, y: number) => x - y * Math.floor(x / y),
  modCircle: (theta: number) => M.fmodr(theta, M.TAU),
  // Smallest signed difference between two angles, in [-PI, PI)
  angleDiff: (a: number, b: number) =>
    M.fmodr(a - b + Math.PI, M.TAU) - Math.PI,
};
