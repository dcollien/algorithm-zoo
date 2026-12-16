import { useMemo, useRef, useState } from "react";
import type React from "react";

import { css } from "@emotion/css";

import type { IAgent, IState } from "../../components/Floorplan/Floorplan";
import { Floorplan } from "../../components/Floorplan/Floorplan";
import type { IExampleMotionPlan } from "./MotionPlanningDemo";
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
import { StepPlayer } from "../../components/StepPlayer/StepPlayer";
import { usePlayer } from "../../hooks/usePlayer";
import { reportCompletion } from "../../embed";
import { toolbarContainer } from "../../styles/toolbar";
import { flowchart as RrtFlowchart } from "../../algorithms/SpaceFilling/rrtFlowchart";
import { flowchart as RrtStarFlowchart } from "../../algorithms/SpaceFilling/rrtStarFlowchart";
import { Mermaid } from "../../components/Mermaid/Mermaid";
import { dubinsShortestPath, plotDubinsPathGen } from "../../utils/dubins";
import { drawArrow } from "../../utils/drawing";

const toolbarCss = css`
  ${toolbarContainer}
  background: white;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  padding-top: 8px;
  z-index: 10;
`;

const rowCss = css({
  display: "flex",
  justifyContent: "center",
  flexWrap: "wrap",
});

const environmentArea = css`
  position: sticky;
  top: 60px;
  z-index: 0;
`;

const containerCss = css`
  display: inline-block;
`;

const iterationCss = css`
  text-align: center;
`;

interface IRRTPlanningProps {
  example: IExampleMotionPlan;
  children?: React.ReactNode;
  maxExplorationDistance: number;
  maxIterations: number;
  neighbourhoodRadius?: number;
}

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

const isFinished = (step: IStepResult<RotationalAgentState> | null) =>
  step?.status === Status.GoalFound || step?.status === Status.Fail;

// Remount (e.g. with a `key`) to plan in a different example.
export const RRTPlanning = ({
  example,
  maxExplorationDistance,
  maxIterations,
  neighbourhoodRadius,
  children,
}: IRRTPlanningProps) => {
  const [planStep, setPlanStep] =
    useState<IStepResult<RotationalAgentState> | null>(null);
  const [path, setPath] = useState<PathNode<RotationalAgentState>[] | null>(
    null,
  );
  const [start, setStart] = useState<RotationalAgentState>(() => ({
    ...example.initialAgent.position,
    angle: example.initialAgent.angle,
  }));
  const [goal, setGoal] = useState<RotationalAgentState | null>(null);
  const [floorplanImage, setFloorplanImage] = useState<ImageData | null>(null);
  // The run in progress, and the planner it belongs to
  const run = useRef<{
    planner: RRT<RotationalAgentState>;
    generator: PlanGenerator<RotationalAgentState>;
  } | null>(null);

  const planner = useMemo(() => {
    if (floorplanImage === null || goal === null) return null;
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
    return example.algorithm === "RRT" ? new RRT(config) : new RRTStar(config);
  }, [
    example.algorithm,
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
  const canStep = planner !== null && !isFinished(planStep);

  const onStep = () => {
    if (!planner) return;
    if (run.current?.planner !== planner) {
      run.current = {
        planner,
        generator: planner.generatePlan(
          example.turnRadius !== undefined ? start : { ...start, angle: 0 }, // ignore angle for holonomic motion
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
  });

  const onReset = () => {
    player.stop();
    run.current = null;
    setPlanStep(null);
    setPath(null);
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

  const handleClick = (position: { x: number; y: number }) => {
    if (!hasStarted) {
      setGoal({
        x: Math.floor(position.x),
        y: Math.floor(position.y),
        angle: 0,
      });
    }
  };

  const handleDrag = (drag: {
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
    setStart({
      ...agent.position,
      angle: agent.angle,
    });
  };

  const flowchart =
    example.algorithm === "RRT" ? RrtFlowchart : RrtStarFlowchart;

  const decision =
    planStep?.isPassed !== undefined
      ? planStep.isPassed
        ? "Yes"
        : "No"
      : undefined;

  return (
    <>
      <div className={toolbarCss}>
        <StepPlayer
          onStep={onStep}
          onPlay={player.play}
          onStop={player.stop}
          onReset={onReset}
          onSpeedToggle={player.toggleSpeed}
          isFast={player.isFast}
          canStep={canStep}
          canReset={!player.isPlaying}
          isPlaying={player.isPlaying}
        />
      </div>
      <div>{children}</div>
      <div className={rowCss}>
        <div className={containerCss}>
          <div className={environmentArea}>
            <div className={iterationCss}>
              {planStep ? (
                <>
                  Iteration: {planStep.i} / {maxIterations}
                </>
              ) : null}
            </div>
            <Floorplan
              imageUrl={example.floorplanUrl}
              renderOverlay={renderOverlay}
              renderAgent={renderAgent}
              agent={example.initialAgent}
              isMovementEnabled={!hasStarted}
              isSteering={example.turnRadius !== undefined}
              onUpdate={() => {}}
              onAgentMove={onAgentMove}
              onFloorplanChange={setFloorplanImage}
              onSelectPosition={handleClick}
              onDragPosition={handleDrag}
              tabIndex={0}
            />
          </div>
        </div>
        {/* Highlighting every step at full speed is too fast to follow */}
        <Mermaid>
          {!player.isFast || !player.isPlaying
            ? flowchart(planStep?.status, decision)
            : flowchart()}
        </Mermaid>
      </div>
    </>
  );
};
