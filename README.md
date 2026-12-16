# Algorithm Zoo

Example implementations of AI-related algorithms which can be stepped through and operate within virtual environments and demonstrations.

Live at <https://dcollien.github.io/algorithm-zoo/>.

## What's here

An npm workspaces monorepo with two apps, deployed together:

- [`packages/pathfinding`](packages/pathfinding): step-through demos with flowcharts (React + TypeScript). Served at `/algorithm-zoo/`.
  - Graph search: depth-first, breadth-first, uniform cost, best-first and A\* (`?demo=bfs`, `?demo=a-star-search`, …).
  - Motion planning: RRT and RRT\* for a drone and a Dubins-path vacuum cleaner (`?demo=rrt`, `?demo=rrt-star`).
  - A Dubins path viewer (`?demo=dubins`).
- [`packages/maze`](packages/maze): a grid maze playground. Draw or generate mazes and watch 13 search algorithms explore them (plain JS UI, TypeScript algorithms). Served at `/algorithm-zoo/maze/`. It can also be embedded in a learning environment, which sets it up via `postMessage`.

## Embedding

Every page can be put in an iframe. Embedded pages follow OpenLearning's [iFrame widget messages](https://help.openlearning.com/articles/iframe-widgets-for-developers-resize-completion-sharing-and-configuration):

- All pages send `ready`, then `resize` whenever their height changes, and `complete` once the learner runs an algorithm to the end (the maze: when a search finds the goal).
- The maze reads `setup.hiddenAlgos` from `init`, shares the learner's maze as a `text/html` attachment, and has a setup view at `maze/?setup` that sends `set` messages.

## Development

Needs Node 22 or later.

```sh
npm install
npm run dev        # pathfinding demos at http://localhost:5173/algorithm-zoo/
npm run dev:maze   # maze at http://localhost:5173/algorithm-zoo/maze/
```

## Checks

```sh
npm run lint
npm run typecheck
npm test           # unit and component tests (Vitest), both packages
npm run build      # builds both packages into dist/
npm run test:e2e   # browser smoke tests against the build (Playwright)
```

Run `npx playwright install chromium` once before the first `test:e2e`.

## Deployment

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the checks on every pull request, and deploys `dist/` to GitHub Pages on every push to `master`.
