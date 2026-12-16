import type React from "react";
import { useMemo, useRef, useState } from "react";
import { css } from "@emotion/css";
import {
  CanvasFrame,
  ControlGroup,
  DotSwatch,
  EmbedButton,
  Legend,
  LineSwatch,
  PageLayout,
  Panel,
  PlaybackControls,
  Select,
  Spacer,
  Status,
  getChoiceParam,
  getNumberParam,
  getParam,
  reportCompletion,
  usePlayer,
} from "@algorithm-zoo/ui";

import type {
  DrawnGraph,
  DrawnGraphNode,
  EdgeStyle,
  NodeStyle,
} from "../../components/Graph/Graph";
import { Graph } from "../../components/Graph/Graph";
import { Mermaid } from "../../components/Mermaid/Mermaid";
import {
  highlightLink,
  highlightNode,
} from "../../components/Mermaid/highlight";
import { OpenSetView } from "../../components/OpenSetView/OpenSetView";
import type {
  ISearch,
  SearchStepResult,
} from "../../algorithms/DiscreteSearch/search";
import {
  startResult,
  Status as StepStatus,
} from "../../algorithms/DiscreteSearch/search";
import { searches } from "../../algorithms/DiscreteSearch/searchChoices";
import { DataType } from "../../algorithms/DiscreteSearch/nodeSets";
import type { Edge, GraphNode } from "../../dataStructures/Graph";
import { demos } from "../../demoList";
import { SearchStrategy } from "./searchStrategy";

export interface IExampleHeuristic {
  description?: React.ReactNode;
  func: (goal: GraphNode) => (node: GraphNode) => number;
}

export interface IExampleGraph {
  start: DrawnGraphNode;
  graph: DrawnGraphNode[];
  goals: Set<DrawnGraphNode>;
  width: number;
  height: number;
  description?: React.ReactNode;
  heuristics?: { [key: string]: IExampleHeuristic };
}

const SEARCHES: Record<SearchStrategy, keyof typeof searches> = {
  [SearchStrategy.DFS_RANDOM]: "Depth-First (Randomly Ordered Neighbours)",
  [SearchStrategy.DFS_LEFT]: "Depth-First (Reverse Ordered Neighbours)",
  [SearchStrategy.DFS_RIGHT]: "Depth-First",
  [SearchStrategy.BFS]: "Breadth-First",
  [SearchStrategy.UNIFORM_COST]: "Uniform Cost",
  [SearchStrategy.BEST_FIRST]: "Best-First",
  [SearchStrategy.A_STAR]: "A*",
};

// The frontier's data structure, shown before the search has started
const FRONTIER: Record<SearchStrategy, DataType> = {
  [SearchStrategy.DFS_RANDOM]: DataType.Stack,
  [SearchStrategy.DFS_LEFT]: DataType.Stack,
  [SearchStrategy.DFS_RIGHT]: DataType.Stack,
  [SearchStrategy.BFS]: DataType.Queue,
  [SearchStrategy.UNIFORM_COST]: DataType.PriorityQueue,
  [SearchStrategy.BEST_FIRST]: DataType.PriorityQueue,
  [SearchStrategy.A_STAR]: DataType.PriorityQueue,
};

const DEMO_KEYS: Record<SearchStrategy, keyof typeof demos> = {
  [SearchStrategy.DFS_RANDOM]: "dfs-random",
  [SearchStrategy.DFS_LEFT]: "dfs-left",
  [SearchStrategy.DFS_RIGHT]: "dfs-right",
  [SearchStrategy.BFS]: "bfs",
  [SearchStrategy.UNIFORM_COST]: "uniform-cost-search",
  [SearchStrategy.BEST_FIRST]: "best-first-search",
  [SearchStrategy.A_STAR]: "a-star-search",
};

const DFS_ABOUT =
  "Depth-first search keeps the frontier in a stack: the most recently discovered node is expanded next (\u201Clast in, first out\u201D). So it follows one branch as deep as it goes before backing up. It finds a path, but not necessarily a short one.";

const ABOUT: Record<SearchStrategy, React.ReactNode> = {
  [SearchStrategy.DFS_LEFT]: (
    <>
      <p>{DFS_ABOUT}</p>
      <p>When a node is expanded, its neighbours are visited left to right.</p>
    </>
  ),
  [SearchStrategy.DFS_RIGHT]: (
    <>
      <p>{DFS_ABOUT}</p>
      <p>When a node is expanded, its neighbours are visited right to left.</p>
    </>
  ),
  [SearchStrategy.DFS_RANDOM]: (
    <>
      <p>{DFS_ABOUT}</p>
      <p>
        When a node is expanded, its neighbours are visited in a random order,
        so each run can take a different route.
      </p>
    </>
  ),
  [SearchStrategy.BFS]: (
    <p>
      Breadth-first search keeps the frontier in a queue: nodes are expanded in
      the order they were discovered (&ldquo;first in, first out&rdquo;). So it
      explores outward in rings from the start, and the first path it finds to
      the goal has the fewest edges.
    </p>
  ),
  [SearchStrategy.UNIFORM_COST]: (
    <p>
      Uniform cost search keeps the frontier in a priority queue, ranked by the
      cost of the path from the start. It always expands the cheapest path found
      so far, so the first path it finds to the goal is the lowest-cost one.
    </p>
  ),
  [SearchStrategy.BEST_FIRST]: (
    <p>
      Greedy best-first search ranks the frontier by a heuristic: an estimate of
      how far each node is from the goal. It heads straight for the goal, which
      is fast, but it ignores the cost so far, so its path isn&rsquo;t always
      the cheapest.
    </p>
  ),
  [SearchStrategy.A_STAR]: (
    <p>
      A* ranks the frontier by the cost of the path so far plus a heuristic
      estimate of the cost still to go. With an admissible heuristic (one that
      never overestimates), the first path it finds to the goal is the
      lowest-cost one, and it usually explores far less than uniform cost
      search.
    </p>
  ),
};

const getEdgeStyles = (graph: DrawnGraph, searchStep: SearchStepResult) => {
  const edgeStyles = new Map<Edge, EdgeStyle>();

  graph.forEach((node) => {
    node.edges?.forEach((edge) => {
      edgeStyles.set(edge, { stroke: "#999" });
    });
  });

  // Edges out of the closed set use their default style
  searchStep.closedSet?.forEach((node: GraphNode) => {
    node.edges?.forEach((edge) => edgeStyles.delete(edge));
  });

  // The best path so far
  const path = searchStep.getBestPath();
  path.forEach((node, i) => {
    const nextNode = path[i + 1];
    node.edges?.forEach((edge) => {
      if (nextNode && edge.destination === nextNode) {
        edgeStyles.set(edge, { stroke: "#0f4" });
      }
    });
  });

  searchStep.neighbours?.forEach((edge) => {
    edgeStyles.set(edge, { stroke: "red" });
  });

  return edgeStyles;
};

const getNodeStyles = (graph: DrawnGraph, searchStep: SearchStepResult) => {
  const nodeStyles = new Map<GraphNode, NodeStyle>();

  graph.forEach((node) => {
    nodeStyles.set(node, { fill: "#eee", stroke: "#999" });
  });

  // Nodes in the closed set use their default style
  searchStep.closedSet?.forEach((node: GraphNode) => nodeStyles.delete(node));

  searchStep.openSet?.members().forEach((member) => {
    nodeStyles.set(member.value, { fill: "#ccf", labelColor: "black" });
  });

  if (searchStep.currentNode !== null) {
    nodeStyles.set(searchStep.currentNode, {
      fill: "#44f",
      labelColor: "white",
    });
  }

  return nodeStyles;
};

const getStyledFlowchart = (search: ISearch, searchStep: SearchStepResult) => {
  const sections = [search.flowchart?.mermaid ?? ""];

  if (search.flowchart?.steps.has(searchStep.status)) {
    sections.push(highlightNode(searchStep.status));
    if (searchStep.choice !== undefined) {
      const decisions = search.flowchart.decisions[searchStep.status];
      if (decisions) {
        sections.push(
          highlightLink(decisions[searchStep.choice ? "Yes" : "No"]),
        );
      }
    }
  }

  return sections.join("\n");
};

const isFinished = (step: SearchStepResult) =>
  step.status === StepStatus.Goal || step.status === StepStatus.NoPath;

const legend = [
  { label: "Unexplored", swatch: <DotSwatch fill="#eee" stroke="#999" /> },
  {
    label: "Frontier (open set)",
    swatch: <DotSwatch fill="#ccf" stroke="#999" />,
  },
  { label: "Current node", swatch: <DotSwatch fill="#44f" stroke="#44f" /> },
  { label: "Expanded", swatch: <DotSwatch fill="white" stroke="black" /> },
  { label: "Edges being checked", swatch: <LineSwatch color="red" /> },
  { label: "Best path so far", swatch: <LineSwatch color="#0f4" /> },
];

const nodeOptions = (graph: DrawnGraphNode[]) =>
  graph.map((node) => ({ id: node.label ?? "", label: node.label ?? "" }));

const resultCss = css`
  font-weight: 650;
  color: var(--az-text);
`;

interface IGraphSearchDemoProps {
  searchStrategy: SearchStrategy;
  examples: { [name: string]: IExampleGraph };
}

export const GraphSearchDemo = ({
  searchStrategy,
  examples,
}: IGraphSearchDemoProps) => {
  // URL parameters set the starting choices: ?example=2&start=A&goal=K&speed=fast
  const exampleNames = Object.keys(examples);
  const [exampleName, setExampleName] = useState(
    () =>
      exampleNames[
        getNumberParam("example", 1, { min: 1, max: exampleNames.length }) - 1
      ],
  );
  const example = examples[exampleName];
  const nodeParam = (name: string) =>
    example.graph.find((node) => node.label === getParam(name));
  const [start, setStart] = useState(() => nodeParam("start") ?? example.start);
  const [goal, setGoal] = useState(
    () => nodeParam("goal") ?? [...example.goals][0],
  );

  const search: ISearch = searches[SEARCHES[searchStrategy]];
  const heuristic = example.heuristics?.[searchStrategy];
  const { title, description } = demos[DEMO_KEYS[searchStrategy]];

  const generator = useRef<Generator<SearchStepResult> | null>(null);
  const [searchStep, setSearchStep] = useState<SearchStepResult>(startResult);
  const canStep = !isFinished(searchStep);

  const onStep = () => {
    generator.current ??= search.search(
      start,
      (node) => node === goal,
      heuristic?.func(goal),
    );

    // Skip over sub-steps which aren't shown on the flowchart
    let next = generator.current.next();
    while (!next.done && !search.flowchart?.steps.has(next.value.status)) {
      next = generator.current.next();
    }
    if (!next.done) {
      setSearchStep(next.value);
      if (isFinished(next.value)) reportCompletion();
    }
  };

  const player = usePlayer({
    onStep,
    canStep,
    slowInterval: 500,
    fastInterval: 100,
    initiallyFast: getChoiceParam("speed", ["slow", "fast"], "slow") === "fast",
  });

  const reset = () => {
    player.stop();
    generator.current = null;
    setSearchStep(startResult);
  };

  const chooseExample = (name: string) => {
    setExampleName(name);
    setStart(examples[name].start);
    setGoal([...examples[name].goals][0]);
    reset();
  };

  const findNode = (label: string) =>
    example.graph.find((node) => node.label === label)!;

  const nodeStyles = useMemo(
    () => getNodeStyles(example.graph, searchStep),
    [example.graph, searchStep],
  );
  const edgeStyles = useMemo(
    () => getEdgeStyles(example.graph, searchStep),
    [example.graph, searchStep],
  );

  const current = searchStep.currentNode as DrawnGraphNode | null;

  return (
    <PageLayout
      title={title}
      summary={description}
      homeHref="."
      headerActions={
        <EmbedButton
          params={{
            demo: DEMO_KEYS[searchStrategy],
            example: exampleNames.indexOf(exampleName) + 1,
            start: start.label,
            goal: goal.label,
            speed: player.isFast ? "fast" : undefined,
          }}
          summary={`${exampleName}, from ${start.label} to ${goal.label}${player.isFast ? ", fast" : ""}`}
        />
      }
      controls={
        <>
          <ControlGroup>
            {exampleNames.length > 1 && (
              <Select
                label="Example"
                options={exampleNames.map((name) => ({
                  id: name,
                  label: name,
                }))}
                value={exampleName}
                onChange={chooseExample}
              />
            )}
            <Select
              label="Start"
              options={nodeOptions(example.graph)}
              value={start.label ?? ""}
              onChange={(label) => {
                setStart(findNode(label));
                reset();
              }}
              width="5em"
            />
            <Select
              label="Goal"
              options={nodeOptions(example.graph)}
              value={goal.label ?? ""}
              onChange={(label) => {
                setGoal(findNode(label));
                reset();
              }}
              width="5em"
            />
          </ControlGroup>
          <PlaybackControls
            onStep={onStep}
            onPlay={player.play}
            onStop={player.stop}
            onReset={reset}
            onSpeedToggle={player.toggleSpeed}
            isFast={player.isFast}
            canStep={canStep}
            canReset={!player.isPlaying}
            isPlaying={player.isPlaying}
          />
          <Spacer />
          <Status>
            {searchStep.status === StepStatus.Goal ? (
              <span className={resultCss}>
                Path found, costing {searchStep.currentCost ?? 0}
              </span>
            ) : searchStep.status === StepStatus.NoPath ? (
              <span className={resultCss}>No path to the goal</span>
            ) : current ? (
              <>
                <span>
                  Current node: <strong>{current.label}</strong>
                </span>
                <span>
                  Cost so far: <strong>{searchStep.currentCost ?? 0}</strong>
                </span>
              </>
            ) : (
              <span>Press Play or Step to start</span>
            )}
          </Status>
        </>
      }
      stage={
        <>
          <CanvasFrame>
            <Graph
              width={example.width}
              height={example.height}
              isAnimating
              graph={example.graph}
              nodeStyles={nodeStyles}
              edgeStyles={edgeStyles}
              onUpdate={() => {}}
            />
          </CanvasFrame>
          <OpenSetView
            dataType={FRONTIER[searchStrategy]}
            members={(searchStep.openSet?.members() ?? []).map((member) => ({
              rank: member.rank,
              value: (member.value as DrawnGraphNode).label ?? "",
            }))}
          />
          <Legend items={legend} />
        </>
      }
      side={
        <Panel title="Flowchart" scroll>
          <Mermaid>{getStyledFlowchart(search, searchStep)}</Mermaid>
        </Panel>
      }
      below={
        <>
          <Panel title="How it works">{ABOUT[searchStrategy]}</Panel>
          {heuristic?.description && (
            <Panel title="The heuristic">
              <p>{heuristic.description}</p>
            </Panel>
          )}
        </>
      }
    />
  );
};
