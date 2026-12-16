import type React from "react";
import { useMemo, useRef, useState } from "react";

import type {
  DrawnGraph,
  NodeStyle,
  EdgeStyle,
  DrawnGraphNode,
} from "../../components/Graph/Graph";
import { Graph } from "../../components/Graph/Graph";
import { NodeInfo } from "../../components/Graph/NodeInfo";
import { StepPlayer } from "../../components/StepPlayer/StepPlayer";
import { Mermaid } from "../../components/Mermaid/Mermaid";
import { css } from "@emotion/css";
import type {
  ISearch,
  SearchStepResult,
} from "../../algorithms/DiscreteSearch/search";
import { startResult, Status } from "../../algorithms/DiscreteSearch/search";
import type { GraphNode, Edge } from "../../dataStructures/Graph";
import { DataCollectionDiagram } from "../../components/DataCollectionDiagram/DataCollectionDiagram";
import type { IMember } from "../../algorithms/DiscreteSearch/nodeSets";
import { toolbarContainer } from "../../styles/toolbar";
import { usePlayer } from "../../hooks/usePlayer";
import { reportCompletion } from "../../embed";

interface IGraphSearchProps {
  search: ISearch;
  graph: DrawnGraph;
  start: GraphNode;
  goals: Set<GraphNode>;
  heuristic?: (node: GraphNode) => number;
  width?: number;
  height?: number;
  children?: React.ReactNode;
}

const rowCss = css({
  display: "flex",
  justifyContent: "center",
  flexWrap: "wrap",
});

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

const graphContainerCss = css`
  display: inline-block;
`;

const graphCss = css`
  border: 1px solid #444;
`;

const environmentArea = css`
  position: sticky;
  top: 60px;
  z-index: 0;
`;

const convertCollectionMember = (member: IMember) => {
  const node: DrawnGraphNode = member.value;
  return {
    rank: member.rank,
    value: node.label || "",
  };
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
    sections.push(`style ${searchStep.status} stroke:#f66,stroke-width:2px`);
    if (searchStep.choice !== undefined) {
      const decisions = search.flowchart.decisions[searchStep.status];
      if (decisions) {
        const arrow = decisions[searchStep.choice ? "Yes" : "No"];
        sections.push(`linkStyle ${arrow} stroke:#f66`);
      }
    }
  }

  return sections.join("\n");
};

const isFinished = (step: SearchStepResult) =>
  step.status === Status.Goal || step.status === Status.NoPath;

// Steps through a search on a graph. Remount (e.g. with a `key`) to search
// with a different graph, start or goal.
export const GraphSearch = ({
  search,
  graph,
  start,
  goals,
  heuristic,
  children,
  width = 720,
  height = 240,
}: IGraphSearchProps) => {
  const generator = useRef<Generator<SearchStepResult> | null>(null);
  const [searchStep, setSearchStep] = useState<SearchStepResult>(startResult);
  const canStep = !isFinished(searchStep);

  const onStep = () => {
    generator.current ??= search.search(
      start,
      (node) => goals.has(node),
      heuristic,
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
  });

  const onReset = () => {
    player.stop();
    generator.current = null;
    setSearchStep(startResult);
  };

  const nodeStyles = useMemo(
    () => getNodeStyles(graph, searchStep),
    [graph, searchStep],
  );
  const edgeStyles = useMemo(
    () => getEdgeStyles(graph, searchStep),
    [graph, searchStep],
  );

  return (
    <div>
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
        <div className={graphContainerCss}>
          <div className={environmentArea}>
            <NodeInfo
              currentNode={searchStep.currentNode}
              cost={searchStep.currentCost}
            />
            <Graph
              className={graphCss}
              width={width}
              height={height}
              isAnimating
              graph={graph}
              nodeStyles={nodeStyles}
              edgeStyles={edgeStyles}
              onUpdate={() => {}}
            />
            {searchStep.openSet && (
              <DataCollectionDiagram
                members={searchStep.openSet
                  .members()
                  .map(convertCollectionMember)}
                dataType={searchStep.openSet.dataType}
              />
            )}
          </div>
        </div>
        <Mermaid>{getStyledFlowchart(search, searchStep)}</Mermaid>
      </div>
    </div>
  );
};
