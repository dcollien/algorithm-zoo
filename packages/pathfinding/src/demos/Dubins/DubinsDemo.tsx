import { AnimatedCanvas } from "../../components/AnimatedCanvas/AnimatedCanvas";
import { M } from "../../utils/math";
import { v } from "../../utils/vector";
import {
  dubinsShortestPath,
  dubinsPathSample,
  dubinsPathLength,
} from "../../utils/dubins";

const start = { x: 400, y: 400, angle: M.TAU / 3 };
const end = { x: 100, y: 200, angle: 0 };
const turnRadius = 40.0;

const path = dubinsShortestPath(start, end, turnRadius);
const pathLength = dubinsPathLength(path);

const drawPose = (
  ctx: CanvasRenderingContext2D,
  pose: { x: number; y: number; angle: number },
  color: string,
) => {
  const heading = v.add(pose, v.forAngle(pose.angle, 20));
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.fillRect(pose.x - 4, pose.y - 4, 8, 8);
  ctx.beginPath();
  ctx.moveTo(pose.x, pose.y);
  ctx.lineTo(heading.x, heading.y);
  ctx.stroke();
};

const render = (ctx: CanvasRenderingContext2D) => {
  ctx.clearRect(0, 0, 640, 480);
  ctx.strokeStyle = "black";
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let t = 0; t < pathLength; t += 1.0) {
    const sample = dubinsPathSample(path, t);
    ctx.lineTo(sample.x, sample.y);
  }
  ctx.stroke();

  drawPose(ctx, start, "red");
  drawPose(ctx, end, "blue");
};

const DubinsDemo = () => (
  <AnimatedCanvas width={640} height={480} onFrame={() => {}} render={render} />
);

export default DubinsDemo;
