import type { IMotionPlanningExamples } from "./RRTPlanning";
import exampleFloorplan from "./exampleFloorplan.png";

const initialAgent = {
  position: { x: 128, y: 128 },
  angle: 0,
  radius: 16,
};

// Goals in another room, which the planners reliably reach within the
// default 1000 iterations
const droneGoal = { x: 560, y: 400, angle: 0 };
const vacuumGoal = { x: 330, y: 90, angle: 0 };

export const examples: IMotionPlanningExamples = {
  Drone: {
    floorplanUrl: exampleFloorplan,
    initialAgent,
    defaultGoal: droneGoal,
  },
  "Drone, goal bias 5%": {
    floorplanUrl: exampleFloorplan,
    initialAgent,
    defaultGoal: droneGoal,
    goalBias: 0.05,
  },
  "Drone, goal bias 10%": {
    floorplanUrl: exampleFloorplan,
    initialAgent,
    defaultGoal: droneGoal,
    goalBias: 0.1,
  },
  "Robot vacuum": {
    floorplanUrl: exampleFloorplan,
    initialAgent,
    defaultGoal: vacuumGoal,
    turnRadius: 40,
  },
  "Robot vacuum, goal bias 10%": {
    floorplanUrl: exampleFloorplan,
    initialAgent,
    defaultGoal: vacuumGoal,
    turnRadius: 40,
    goalBias: 0.1,
  },
};
