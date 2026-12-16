import { useMemo, useRef, useState } from "react";

import {
  ControlGroup,
  CrossSwatch,
  DotSwatch,
  EmbedButton,
  Legend,
  LineSwatch,
  NumberField,
  PageLayout,
  Panel,
  PlaybackControls,
  Select,
  Spacer,
  Status as StatusText,
  getChoiceParam,
  getNumberParam,
  getNumbersParam,
  reportCompletion,
  usePlayer,
} from "@algorithm-zoo/ui";

import type { IAgent, IState } from "../../components/Floorplan/Floorplan";
import { Floorplan } from "../../components/Floorplan/Floorplan";
import type {
  IStepResult,
  PlanGenerator,
} from "../../algorithms/SpaceFilling/RRT";
import {
  findTreePath,
  type PathNode,
} from "../../algorithms/SpaceFilling/treePath";
import { RRT, Status, RRTStar } from "../../algorithms/SpaceFilling/RRT";
import type {
  RotationalAgentState,
  IAlgorithmParameters,
} from "../../algorithms/SpaceFilling/rrtConfigs";
import {
  holonomic2dConfig,
  dubins2dConfig,
} from "../../algorithms/SpaceFilling/rrtConfigs";
import { v } from "../../utils/vector";
import type { PixelColor } from "../../utils/imageData";
import { flowchart as RrtFlowchart } from "../../algorithms/SpaceFilling/rrtFlowchart";
import { flowchart as RrtStarFlowchart } from "../../algorithms/SpaceFilling/rrtStarFlowchart";
import { Mermaid } from "../../components/Mermaid/Mermaid";
import { dubinsShortestPath, plotDubinsPathGen } from "../../utils/dubins";
import { drawArrow } from "../../utils/drawing";

export interface IExampleMotionPlan {
  floorplanUrl: string;
  initialAgent: IAgent;
  // Where the goal starts (the learner can click to move it)
  defaultGoal: RotationalAgentState;
  goalBias?: number;
  // Set for a car-like robot following Dubins paths; unset for a drone
  turnRadius?: number;
}

export type IMotionPlanningExamples = Record<string, IExampleMotionPlan>;

const isEmpty = (color: PixelColor) =>
  color.r !== 0 || color.g !== 0 || color.b !== 0;
const nodeRadius = 4;

const renderPath = <Q extends { x: number; y: number }>(
  ctx: CanvasRenderingContext2D,
  path: PathNode<Q>[],
) => {
  ctx.save();

  ctx.lineWidth = 2;
  ctx.strokeStyle = "#00ff00";

  ctx.beginPath();
  path.forEach(({ node, samples }, i) => {
    if (i === 0) {
      ctx.moveTo(node.x, node.y);
      return;
    }
    samples?.forEach((sample) => ctx.lineTo(sample.x, sample.y));
    ctx.lineTo(node.x, node.y);
  });
  ctx.stroke();

  ctx.restore();
};

const renderStep = (
  ctx: CanvasRenderingContext2D,
  planStep: IStepResult<RotationalAgentState> | null,
  goal: RotationalAgentState | null,
  agentRadius: number,
  turnRadius?: number,
) => {
  ctx.save();

  if (planStep) {
    if (planStep.nodes && planStep.edges) {
      const nodes = planStep.nodes;

      ctx.lineWidth = 1;
      ctx.strokeStyle = "black";

      if (planStep.nearestNode && planStep.randomNode) {
        ctx.save();
        ctx.strokeStyle = "#ff0000";

        ctx.beginPath();
        if (turnRadius !== undefined) {
          const path = dubinsShortestPath(
            planStep.nearestNode,
            planStep.randomNode,
            turnRadius,
          );
          const pathSamples = plotDubinsPathGen(path, 1);

          ctx.moveTo(planStep.nearestNode.x, planStep.nearestNode.y);
          for (const sample of pathSamples) {
            ctx.lineTo(sample.x, sample.y);
          }
        } else {
          ctx.moveTo(planStep.nearestNode.x, planStep.nearestNode.y);
          ctx.lineTo(planStep.randomNode.x, planStep.randomNode.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      nodes.forEach((node) => {
        const edges = planStep.edges.get(node);

        if (edges) {
          edges.forEach((edge) => {
            const destination = edge.destination;
            ctx.beginPath();
            if (turnRadius !== undefined && edge.samples !== undefined) {
              ctx.moveTo(node.x, node.y);
              for (const sample of edge.samples) {
                ctx.lineTo(sample.x, sample.y);
              }
            } else {
              ctx.moveTo(node.x, node.y);
              ctx.lineTo(destination.x, destination.y);
            }

            ctx.stroke();
          });
        }

        ctx.save();
        if (planStep.nearestNode && planStep.nearestNode === node) {
          ctx.lineWidth = 2;
          ctx.fillStyle = "#ff00ff";
          ctx.strokeStyle = "black";
        } else {
          ctx.lineWidth = 1;
          ctx.strokeStyle = "black";
          ctx.fillStyle = "#00ffff";
        }

        ctx.beginPath();
        ctx.arc(node.x, node.y, nodeRadius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    if (planStep.randomNode) {
      ctx.fillStyle = "#0000ff";
      ctx.beginPath();
      ctx.arc(
        planStep.randomNode.x,
        planStep.randomNode.y,
        nodeRadius,
        0,
        2 * Math.PI,
      );
      ctx.fill();
      ctx.stroke();
    }

    if (planStep.newNode) {
      ctx.fillStyle = "#00ff00";
      ctx.beginPath();
      ctx.arc(
        planStep.newNode.x,
        planStep.newNode.y,
        nodeRadius,
        0,
        2 * Math.PI,
      );
      ctx.fill();
      ctx.stroke();
    }
  }

  if (goal && turnRadius === undefined) {
    ctx.strokeStyle = "#ff0000";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(goal.x - nodeRadius, goal.y - nodeRadius);
    ctx.lineTo(goal.x + nodeRadius, goal.y + nodeRadius);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(goal.x - nodeRadius, goal.y + nodeRadius);
    ctx.lineTo(goal.x + nodeRadius, goal.y - nodeRadius);
    ctx.stroke();
  } else if (goal) {
    ctx.strokeStyle = "#ff0000";
    ctx.fillStyle = "#ff0000";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, nodeRadius, 0, 2 * Math.PI);
    ctx.fill();
    const goalEnd = v.add(v(goal), v.forAngle(goal.angle, nodeRadius * 3));
    drawArrow(ctx, 4, goal.x, goal.y, goalEnd.x, goalEnd.y);
  }

  if (goal) {
    ctx.strokeStyle = "#ff0000";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, agentRadius, 0, 2 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
};

const renderAgent = (ctx: CanvasRenderingContext2D, state: IState) => {
  const agent = state.getAgent();
  const lastCollision = state.getLastCollision();

  ctx.fillStyle = "blue";
  ctx.strokeStyle = "black";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.arc(0, 0, agent.radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();

  if (lastCollision) {
    ctx.fillStyle = "#ff0000";
  } else {
    ctx.fillStyle = "#00ff00";
  }

  ctx.lineWidth = 1;

  if (state.isSteering) {
    ctx.beginPath();
    ctx.arc(agent.radius / 2, -agent.radius / 2, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(agent.radius / 2, agent.radius / 2, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
};

const configureRRT = (config: IAlgorithmParameters) => {
  if (config.turnRadius !== undefined) {
    return dubins2dConfig(config);
  } else {
    return holonomic2dConfig(config);
  }
};

// Remount (e.g. with a `key`) to plan in a different example.
// Remount (e.g. with a `key`) for a different algorithm.
export const RRTPlanningDemo = ({
  algorithm,
  title,
  summary,
  examples,
}: {
  algorithm: "RRT" | "RRT*";
  title: string;
  summary: string;
  examples: IMotionPlanningExamples;
}) => {
  // URL parameters set the starting choices:
  // ?example=4&goal=330,90,0&distance=20&iterations=1000&speed=fast
  const exampleNames = Object.keys(examples);
  const [exampleName, setExampleName] = useState(
    () =>
      exampleNames[
        getNumberParam("example", 1, { min: 1, max: exampleNames.length }) - 1
      ],
  );
  const example = examples[exampleName];
  const [maxExplorationDistance, setMaxExplorationDistance] = useState(() =>
    getNumberParam("distance", 20, { min: 1, max: 640 }),
  );
  const [maxIterations, setMaxIterations] = useState(() =>
    getNumberParam("iterations", 1000, { min: 1, max: 100000 }),
  );
  const neighbourhoodRadius = 2 * maxExplorationDistance;
  const isSteering = example.turnRadius !== undefined;

  const [planStep, setPlanStep] =
    useState<IStepResult<RotationalAgentState> | null>(null);
  const [path, setPath] = useState<PathNode<RotationalAgentState>[] | null>(
    null,
  );
  const initialStart = (example: IExampleMotionPlan) => ({
    ...example.initialAgent.position,
    angle: example.initialAgent.angle,
  });
  const [start, setStart] = useState<RotationalAgentState>(() =>
    initialStart(example),
  );
  const [goal, setGoal] = useState<RotationalAgentState>(() => {
    const [x, y, degrees = 0] = getNumbersParam("goal") ?? [];
    return x === undefined || y === undefined
      ? example.defaultGoal
      : { x, y, angle: (degrees * Math.PI) / 180 };
  });
  const [floorplanImage, setFloorplanImage] = useState<ImageData | null>(null);
  // The run in progress, and the planner it belongs to
  const run = useRef<{
    planner: RRT<RotationalAgentState>;
    generator: PlanGenerator<RotationalAgentState>;
  } | null>(null);

  const planner = useMemo(() => {
    if (floorplanImage === null) return null;
    const config = configureRRT({
      floorplanImage,
      goal,
      agentRadius: example.initialAgent.radius,
      isEmpty,
      maxExplorationDistance,
      maxIterations,
      turnRadius: example.turnRadius,
      goalBias: example.goalBias,
      neighbourhoodRadius,
    });
    return algorithm === "RRT" ? new RRT(config) : new RRTStar(config);
  }, [
    algorithm,
    example.turnRadius,
    example.goalBias,
    example.initialAgent.radius,
    maxIterations,
    floorplanImage,
    goal,
    neighbourhoodRadius,
    maxExplorationDistance,
  ]);

  // Changing the planner's settings mid-run starts the run again
  const [plannerForRun, setPlannerForRun] = useState(planner);
  if (planner !== plannerForRun) {
    setPlannerForRun(planner);
    setPlanStep(null);
    setPath(null);
  }

  const hasStarted = planStep !== null;
  const isDone =
    planStep?.status === Status.GoalFound || planStep?.status === Status.Fail;
  const canStep = planner !== null && !isDone;

  const onStep = () => {
    if (!planner) return;
    if (run.current?.planner !== planner) {
      run.current = {
        planner,
        generator: planner.generatePlan(
          isSteering ? start : { ...start, angle: 0 }, // a drone has no heading
        ),
      };
    }

    const next = run.current.generator.next();
    if (next.done) {
      reportCompletion();
      const { nodes, edges, status } = next.value;
      if (status === Status.GoalFound) {
        setPath(findTreePath(edges, nodes[nodes.length - 1]));
      }
    }
    setPlanStep(next.value);
  };

  const player = usePlayer({
    onStep,
    canStep,
    slowInterval: 500,
    fastInterval: 10,
    initiallyFast: getChoiceParam("speed", ["slow", "fast"], "slow") === "fast",
  });

  const reset = () => {
    player.stop();
    run.current = null;
    setPlanStep(null);
    setPath(null);
  };

  const chooseExample = (name: string) => {
    reset();
    setExampleName(name);
    setStart(initialStart(examples[name]));
    setGoal(examples[name].defaultGoal);
  };

  const renderOverlay = (ctx: CanvasRenderingContext2D) => {
    renderStep(
      ctx,
      planStep,
      goal,
      example.initialAgent.radius,
      example.turnRadius,
    );
    if (path) {
      renderPath(ctx, path);
    }
  };

  const placeGoal = (position: { x: number; y: number }) => {
    if (!hasStarted) {
      setGoal({
        x: Math.floor(position.x),
        y: Math.floor(position.y),
        angle: goal.angle,
      });
    }
  };

  const aimGoal = (drag: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }) => {
    if (!hasStarted) {
      setGoal({
        x: Math.floor(drag.x1),
        y: Math.floor(drag.y1),
        angle: v
          .sub({ x: drag.x2, y: drag.y2 }, { x: drag.x1, y: drag.y1 })
          .angle(),
      });
    }
  };

  const onAgentMove = (agent: IAgent) => {
    setStart({ ...agent.position, angle: agent.angle });
  };

  const flowchart = algorithm === "RRT" ? RrtFlowchart : RrtStarFlowchart;
  const decision =
    planStep?.isPassed !== undefined
      ? planStep.isPassed
        ? "Yes"
        : "No"
      : undefined;

  const hint = hasStarted
    ? isDone
      ? "Reset to move the goal or the robot"
      : undefined
    : isSteering
      ? "Click the map to move the goal, or drag to aim it"
      : "Click the map to move the goal";

  return (
    <PageLayout
      title={title}
      summary={summary}
      homeHref="."
      headerActions={
        <EmbedButton
          params={{
            demo: algorithm === "RRT" ? "rrt" : "rrt-star",
            example: exampleNames.indexOf(exampleName) + 1,
            goal: isSteering
              ? `${goal.x},${goal.y},${Math.round((goal.angle * 180) / Math.PI)}`
              : `${goal.x},${goal.y}`,
            distance: maxExplorationDistance,
            iterations: maxIterations,
            speed: player.isFast ? "fast" : undefined,
          }}
          summary={`${exampleName}, goal at ${goal.x}, ${goal.y}`}
        />
      }
      controls={
        <>
          <ControlGroup>
            <Select
              label="Example"
              options={exampleNames.map((name) => ({ id: name, label: name }))}
              value={exampleName}
              onChange={chooseExample}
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
          <StatusText>
            {planStep?.status === Status.GoalFound ? (
              <strong>Path found after {planStep.i + 1} iterations</strong>
            ) : planStep?.status === Status.Fail ? (
              <strong>No path within {maxIterations} iterations</strong>
            ) : planStep ? (
              <span>
                Iteration <strong>{planStep.i}</strong> of {maxIterations}
              </span>
            ) : (
              <span>Press Play or Step to start planning</span>
            )}
          </StatusText>
        </>
      }
      stage={
        <>
          <Floorplan
            hint={hint}
            key={exampleName}
            imageUrl={example.floorplanUrl}
            renderOverlay={renderOverlay}
            renderAgent={renderAgent}
            agent={example.initialAgent}
            isMovementEnabled={!hasStarted}
            isSteering={isSteering}
            onUpdate={() => {}}
            onAgentMove={onAgentMove}
            onFloorplanChange={setFloorplanImage}
            onSelectPosition={placeGoal}
            onDragPosition={aimGoal}
            tabIndex={0}
            aria-label="Floorplan. Use W, A, S and D to drive the robot."
          />
          <Legend
            items={[
              {
                label: "Robot",
                swatch: <DotSwatch fill="blue" stroke="black" />,
              },
              { label: "Goal", swatch: <CrossSwatch color="red" /> },
              {
                label: "Tree",
                swatch: <DotSwatch fill="#00ffff" stroke="black" radius={4} />,
              },
              {
                label: "Random sample",
                swatch: <DotSwatch fill="#0000ff" stroke="black" radius={4} />,
              },
              {
                label: "Nearest tree node",
                swatch: <DotSwatch fill="#ff00ff" stroke="black" radius={4} />,
              },
              {
                label: "New node",
                swatch: <DotSwatch fill="#00ff00" stroke="black" radius={4} />,
              },
              {
                label: "Extension towards the sample",
                swatch: <LineSwatch color="#ff0000" width={1.5} />,
              },
              { label: "Planned path", swatch: <LineSwatch color="#00ff00" /> },
            ]}
          />
        </>
      }
      side={
        <Panel title="Flowchart" scroll>
          {/* Highlighting every step at full speed is too fast to follow */}
          <Mermaid>
            {!player.isFast || !player.isPlaying
              ? flowchart(planStep?.status, decision)
              : flowchart()}
          </Mermaid>
        </Panel>
      }
      below={
        <>
          <Panel title="Settings">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
              <NumberField
                label="Max distance per step"
                value={maxExplorationDistance}
                onChange={setMaxExplorationDistance}
              />
              <NumberField
                label="Max iterations"
                value={maxIterations}
                onChange={setMaxIterations}
              />
            </div>
            <p style={{ marginTop: 12 }}>
              Move the robot with the arrow buttons under the map, or click the
              map and use W, A, S and D. Changing a setting restarts the run.
            </p>
          </Panel>
          <Panel title="How it works">
            {algorithm === "RRT" ? (
              <p>
                RRT grows a tree out from the robot. Each iteration picks a
                random spot, finds the nearest point in the tree, and simulates
                the robot moving a short way towards the spot. If that motion
                doesn&rsquo;t hit anything, the new position joins the tree.
                Random spots are most often in big unexplored areas, so the tree
                spreads quickly through open space.
              </p>
            ) : (
              <p>
                RRT* grows a tree like RRT, but connects each new point to
                whichever nearby tree node gives the cheapest route from the
                robot, then &ldquo;rewires&rdquo; nearby nodes through the new
                point when that makes their routes cheaper. The longer it runs,
                the closer its routes get to the shortest possible.
              </p>
            )}
            <p>
              {isSteering
                ? "The robot vacuum can't turn on the spot: it moves along Dubins paths, the shortest routes for a vehicle with a minimum turning circle."
                : "The drone can move in any direction, so it travels in straight lines."}
              {example.goalBias
                ? ` With a goal bias of ${Math.round(example.goalBias * 100)}%, that share of the random spots are picked at the goal instead, pulling the tree towards it.`
                : ""}
            </p>
          </Panel>
        </>
      }
    />
  );
};
