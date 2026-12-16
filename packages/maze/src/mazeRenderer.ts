import { createGrid, GOAL, START, type Heuristic } from "./grid";
import type { SearchStep } from "./searchAlgos";
import type { Algorithm, Brush } from "./algorithms";

export interface SearchError {
  title: string;
  message: string;
}

export interface RendererStatus {
  isSearching: boolean;
  // The search has run to its end
  isDone: boolean;
  // Of the path to the current node, when the search tracks it
  cost: number | null;
}

interface MazeRendererOptions {
  maze: number[];
  width: number;
  height: number;
  gridSize?: number;
  algorithm: Algorithm;
  speed: number;
  onFound?: () => void;
  onError: (error: SearchError) => void;
}

const isSearchError = (err: unknown): err is SearchError =>
  typeof err === "object" &&
  err !== null &&
  typeof (err as SearchError).title === "string" &&
  typeof (err as SearchError).message === "string";

// Draws the maze and steps a search through it on an animation frame loop.
// React reads its status as an external store.
export default class MazeRenderer {
  private mazeData: number[];
  private mazeWidth: number;
  private mazeHeight: number;
  private readonly gridSize: number;
  private canvas: HTMLCanvasElement | null = null;
  private graphics: CanvasRenderingContext2D | null = null;
  private frameRequest: number | null = null;
  private lastStep = 0;
  private hasChangedSinceDraw = true;
  private stepSpeed = 0;
  private timeToStep = 0;
  private yieldsPerStep = 5;
  private stateData: SearchStep | null = null;
  private algorithm: Algorithm;
  private search: Iterator<SearchStep> | null = null;
  private readonly onFound?: () => void;
  private readonly onError: (error: SearchError) => void;
  private status: RendererStatus = {
    isSearching: false,
    isDone: false,
    cost: null,
  };
  private readonly listeners = new Set<() => void>();

  constructor({
    maze,
    width,
    height,
    gridSize = 8,
    algorithm,
    speed,
    onFound,
    onError,
  }: MazeRendererOptions) {
    this.mazeData = maze;
    this.mazeWidth = width;
    this.mazeHeight = height;
    this.gridSize = gridSize;
    this.algorithm = algorithm;
    this.onFound = onFound;
    this.onError = onError;
    this.setSpeed(speed);
    this.createSearch();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = () => this.status;

  private setStatus(change: Partial<RendererStatus>) {
    const next = { ...this.status, ...change };
    if (
      next.isSearching === this.status.isSearching &&
      next.isDone === this.status.isDone &&
      next.cost === this.status.cost
    ) {
      return;
    }
    this.status = next;
    this.listeners.forEach((listener) => listener());
  }

  // Start drawing on the canvas
  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.graphics = canvas.getContext("2d");
    this.resizeCanvas();
    this.draw();
    this.lastStep = Date.now();
    const processFrame = () => {
      this.step();
      this.frameRequest = requestAnimationFrame(processFrame);
    };
    this.frameRequest = requestAnimationFrame(processFrame);
  }

  detach() {
    if (this.frameRequest !== null) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
    this.canvas = null;
    this.graphics = null;
  }

  private resizeCanvas() {
    if (!this.canvas) return;
    this.canvas.width = this.gridSize * this.mazeWidth;
    this.canvas.height = this.gridSize * this.mazeHeight;
    this.hasChangedSinceDraw = true;
  }

  private step() {
    const now = Date.now();
    const dt = (now - this.lastStep) / 1000;
    this.lastStep = now;
    this.update(dt);
    this.draw();
  }

  private fromIndex(index: number) {
    return {
      y: Math.floor(index / this.mazeWidth),
      x: index % this.mazeWidth,
    };
  }

  private toIndex(x: number, y: number) {
    if (x < 0 || x >= this.mazeWidth) return null;
    if (y < 0 || y >= this.mazeHeight) return null;
    return y * this.mazeWidth + x;
  }

  // x, y are in CSS pixels from the canvas's top-left corner; the canvas
  // may be scaled down to fit the screen
  drawTool(tool: Brush, color: number, x: number, y: number) {
    if (!this.canvas) return;
    const scale = this.canvas.width / this.canvas.getBoundingClientRect().width;
    const cellX = Math.floor((x * scale) / this.gridSize);
    const cellY = Math.floor((y * scale) / this.gridSize);

    const indices = [this.toIndex(cellX, cellY)];
    if (tool === "large" && color >= 0) {
      indices.push(this.toIndex(cellX + 1, cellY));
      indices.push(this.toIndex(cellX, cellY + 1));
      indices.push(this.toIndex(cellX + 1, cellY + 1));
    }

    // There's only one start
    if (color === START) {
      for (let i = 0; i < this.mazeData.length; ++i) {
        if (this.mazeData[i] === color) {
          this.mazeData[i] = 255;
        }
      }
    }

    for (const squareIndex of indices) {
      if (squareIndex !== null) {
        this.mazeData[squareIndex] = color;
      }
    }

    this.resetSearch();
  }

  setAlgorithm(algorithm: Algorithm) {
    this.algorithm = algorithm;
    this.resetSearch();
  }

  private createSearch() {
    let start: number | null = null;
    const goals = new Set<number>();

    if (!this.mazeData.length) return;

    for (let i = 0; i !== this.mazeData.length; ++i) {
      if (this.mazeData[i] === START) {
        start = i;
      } else if (this.mazeData[i] === GOAL) {
        goals.add(i);
      }
    }

    const { heuristic = "manhatten", bidirectional } = this.algorithm;
    const isGoal = (node: number) => goals.has(node);
    const grid = createGrid(this.mazeData, this.mazeWidth, this.mazeHeight);

    const requireStart = () => {
      if (start === null) {
        throw {
          title: "No Starting Location",
          message: "This search needs a place to start.",
        };
      }
    };

    const goalChecks = () => {
      if (goals.size > 1) {
        throw {
          title: "Multiple Goals",
          message: "This search requires there to be only one goal.",
        };
      }
      if (goals.size === 0) {
        throw {
          title: "Goal Required",
          message: "This search needs a goal.",
        };
      }
    };

    const expandNode = (node: number) => {
      requireStart();
      if (bidirectional) goalChecks();
      return grid.neighbours(node);
    };

    const expandNodeReverse = (node: number) => {
      requireStart();
      goalChecks();
      return grid.reverseNeighbours(node);
    };

    const goal = Array.from(goals)[0];
    const toGoal = goal === undefined ? null : grid.heuristics[heuristic](goal);
    const toStart = start === null ? null : grid.heuristics[heuristic](start);

    const heuristicToGoal: Heuristic = (node) => {
      goalChecks();
      return toGoal!(node);
    };
    const heuristicToStart: Heuristic = (node) => {
      requireStart();
      return toStart!(node);
    };

    // Without a start, the searches throw (a message for the learner) as
    // soon as they expand it
    const startNode = start ?? -1;
    if (this.algorithm.bidirectional) {
      this.search = this.algorithm.search(
        startNode,
        goal ?? -1,
        expandNode,
        expandNodeReverse,
        heuristicToGoal,
        heuristicToStart,
      );
    } else {
      this.search = this.algorithm.search(
        startNode,
        isGoal,
        expandNode,
        heuristicToGoal,
      );
    }
  }

  stepSearch(steps = this.yieldsPerStep) {
    if (!this.search) return;
    try {
      for (let i = 0; i < steps; ++i) {
        const nextIteration = this.search.next();
        if (nextIteration.done) {
          this.setStatus({ isSearching: false, isDone: true });
          break;
        }
        this.stateData = nextIteration.value;
        this.hasChangedSinceDraw = true;
        this.setStatus({
          cost:
            typeof this.stateData.cost === "number"
              ? this.stateData.cost
              : null,
        });
        if (this.stateData.action === "found") this.onFound?.();
      }
    } catch (err) {
      if (isSearchError(err)) {
        this.onError({ title: err.title, message: err.message });
      } else {
        console.error(err);
        this.onError({
          title: "Something went wrong",
          message: err instanceof Error ? err.message : String(err),
        });
      }
      this.setStatus({ isSearching: false });
      this.resetSearch();
    }
  }

  startSearch() {
    this.setStatus({ isSearching: true });
  }

  pauseSearch() {
    this.setStatus({ isSearching: false });
  }

  resetSearch() {
    this.createSearch();
    this.stateData = null;
    this.hasChangedSinceDraw = true;
    this.setStatus({ isDone: false, cost: null });
  }

  setSpeed(speed: number) {
    if (speed < 0) {
      this.yieldsPerStep = -speed;
      speed = 0;
    } else {
      this.yieldsPerStep = 1;
    }
    this.stepSpeed = speed === 0 ? 0 : speed / 100;
  }

  private update(dt: number) {
    if (this.status.isSearching) {
      if (this.timeToStep <= 0) {
        this.timeToStep = this.stepSpeed;
        this.stepSearch();
      }
      this.timeToStep -= dt;
    }
  }

  updateMaze(maze: number[], width = this.mazeWidth, height = this.mazeHeight) {
    this.mazeData = maze;
    this.mazeWidth = width;
    this.mazeHeight = height;
    this.resizeCanvas();
    this.resetSearch();
  }

  getMaze() {
    return {
      maze: [...this.mazeData],
      width: this.mazeWidth,
      height: this.mazeHeight,
    };
  }

  getImageDataUrl() {
    return this.canvas?.toDataURL() ?? "";
  }

  private *gridIterator(): Generator<[number, number, number]> {
    for (let y = 0; y !== this.mazeHeight; ++y) {
      for (let x = 0; x !== this.mazeWidth; ++x) {
        yield [x, y, y * this.mazeWidth + x];
      }
    }
  }

  private draw() {
    const g = this.graphics;
    if (!g || !this.hasChangedSinceDraw) return;
    const size = this.gridSize;
    const centre = (cell: number) => cell * size + size / 2;

    // The maze
    g.clearRect(0, 0, size * this.mazeWidth, size * this.mazeHeight);
    for (const [x, y, i] of this.gridIterator()) {
      const shade = this.mazeData[i];
      if (shade === START) {
        g.fillStyle = "#00bb00";
      } else if (shade === GOAL) {
        g.fillStyle = "#ee0000";
      } else {
        g.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      }
      g.fillRect(x * size, y * size, size, size);
    }

    // The search's progress
    const state = this.stateData;
    if (state) {
      const openSet = state.open ?? new Set();
      const closedSet = state.closed ?? new Set();
      const current = state.current;
      const neighbours = state.neighbours ?? new Set();
      const path = new Set(state.path);
      const { nodesA, nodesB } = state;

      for (const [x, y, i] of this.gridIterator()) {
        if (neighbours.has(i)) {
          g.strokeStyle = "rgb(150, 0, 150)";
          g.fillStyle = "rgb(150, 0, 150)";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(centre(x), centre(y), (size / 2) * 0.75, 0, 2 * Math.PI, false);
          g.fill();
          if (current !== null) {
            const { x: currX, y: currY } = this.fromIndex(current);
            g.beginPath();
            g.moveTo(centre(currX), centre(currY));
            g.lineTo(centre(x), centre(y));
            g.stroke();
          }
        }
      }

      for (const [x, y, i] of this.gridIterator()) {
        if (openSet.has(i)) {
          g.fillStyle = "rgba(255, 0, 255, 0.5)";
          g.fillRect(x * size, y * size, size, size);
        } else if (closedSet.has(i)) {
          if (nodesA && nodesA.has(i)) {
            g.fillStyle = "rgba(255, 127, 0, 0.3)";
          } else if (nodesB && nodesB.has(i)) {
            g.fillStyle = "rgba(127, 96, 0, 0.3)";
          } else {
            g.fillStyle = "rgba(255, 127, 0, 0.3)";
          }
          g.fillRect(x * size, y * size, size, size);
        }

        if (i === current) {
          g.fillStyle = "rgb(0, 200, 127)";
          g.strokeStyle = "rgba(0, 80, 50, 0.8)";
          g.lineWidth = 1;
          g.beginPath();
          g.arc(centre(x), centre(y), (size / 2) * 0.8, 0, 2 * Math.PI, false);
          g.fill();
          g.stroke();
        } else if (path.has(i)) {
          g.fillStyle = pathColour(state);
          g.beginPath();
          g.arc(centre(x), centre(y), (size / 2) * 0.5, 0, 2 * Math.PI, false);
          g.fill();
        }
      }

      g.strokeStyle = pathColour(state);
      let prev: { x: number; y: number } | null = null;
      for (const node of state.path) {
        const point = this.fromIndex(node);
        if (prev !== null) {
          g.beginPath();
          g.lineWidth = 1;
          g.moveTo(centre(point.x), centre(point.y));
          g.lineTo(centre(prev.x), centre(prev.y));
          g.stroke();
        }
        prev = point;
      }
    }
    this.hasChangedSinceDraw = false;
  }
}

const pathColour = ({ action }: SearchStep) =>
  action === "found"
    ? "rgba(0, 200, 0, 0.8)"
    : action === "giveup"
      ? "rgba(255, 0, 0, 0.8)"
      : "rgba(0, 0, 255, 0.8)";
