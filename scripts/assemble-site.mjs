// Combine the built packages into one site: pathfinding at the root, maze under /maze/.
import { cpSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
cpSync("packages/pathfinding/dist", "dist", { recursive: true });
cpSync("packages/maze/dist", "dist/maze", { recursive: true });
