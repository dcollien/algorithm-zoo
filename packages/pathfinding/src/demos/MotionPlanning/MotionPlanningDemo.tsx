import { useState } from "react";
import { SimpleSelector } from "../../components/SimpleSelector/SimpleSelector";
import { RRTPlanning } from "./RRTPlanning";
import type { IAgent } from "../../components/Floorplan/Floorplan";
import { css } from "@emotion/css";

const inputCss = css`
  display: inline-block;
  width: 10rem !important;
`;
const inputGridCss = css`
  display: grid;
  grid-template-columns: 20% auto;
`;

export interface IExampleMotionPlan {
  isSteering: boolean;
  floorplanUrl: string;
  initialAgent: IAgent;
  goalBias?: number;
  turnRadius?: number;
  algorithm: "RRT" | "RRT*";
}

export interface IMotionPlanningExamples {
  [key: string]: IExampleMotionPlan;
}

interface IMotionPlanningDemoProps {
  examples: IMotionPlanningExamples;
}

// A number input which keeps whatever is typed, but only reports
// positive whole numbers.
const PositiveIntInput = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) => {
  const [text, setText] = useState(String(value));
  return (
    <input
      type="number"
      aria-label={label}
      min={1}
      value={text}
      onChange={(event) => {
        setText(event.currentTarget.value);
        const number = Number(event.currentTarget.value);
        if (Number.isInteger(number) && number > 0) onChange(number);
      }}
      className={inputCss}
    />
  );
};

export const MotionPlanningDemo = ({ examples }: IMotionPlanningDemoProps) => {
  const [exampleName, setExampleName] = useState(Object.keys(examples)[0]);
  const example = examples[exampleName];
  const [maxExplorationDistance, setMaxExplorationDistance] = useState(20);
  const [maxIterations, setMaxIterations] = useState(1000);

  return (
    <div>
      <div>
        Select from one of the following examples:
        <br />
        <SimpleSelector
          examples={Object.keys(examples)}
          onSelect={setExampleName}
        />
        <hr />
      </div>
      <RRTPlanning
        key={exampleName}
        example={example}
        maxExplorationDistance={maxExplorationDistance}
        maxIterations={maxIterations}
        neighbourhoodRadius={2 * maxExplorationDistance}
      >
        <div className={inputGridCss}>
          <div>Maximum exploration distance per iteration:</div>
          <div>
            <PositiveIntInput
              label="Maximum exploration distance per iteration"
              value={maxExplorationDistance}
              onChange={setMaxExplorationDistance}
            />
          </div>
          <div>Maximum iterations:</div>
          <div>
            <PositiveIntInput
              label="Maximum iterations"
              value={maxIterations}
              onChange={setMaxIterations}
            />
          </div>
        </div>
        <p>
          Drive the agent around the environment using the arrow buttons, or by
          selecting the environment and using the keys 'W', 'A', 'S', 'D'.
        </p>
        <p>
          Click on the environment to place a goal location (and drag to change
          direction), then run the {example.algorithm} algorithm. You will need
          to reset the algorithm before changing the goal or agent position.
        </p>
      </RRTPlanning>
    </div>
  );
};
