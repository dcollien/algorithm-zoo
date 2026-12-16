import type React from "react";
import { useState } from "react";
import {
  CanvasFrame,
  EmbedButton,
  Legend,
  LineSwatch,
  PageLayout,
  Panel,
  Slider,
  SquareSwatch,
  Status,
  getNumberParam,
  getNumbersParam,
} from "@algorithm-zoo/ui";
import { AnimatedCanvas } from "../../components/AnimatedCanvas/AnimatedCanvas";
import { drawArrow } from "../../utils/drawing";
import { M } from "../../utils/math";
import { v } from "../../utils/vector";
import {
  dubinsPathLength,
  dubinsPathSample,
  dubinsShortestPath,
} from "../../utils/dubins";
import { demos } from "../../demoList";

const width = 640;
const height = 480;
const handleLength = 40;

interface Pose {
  x: number;
  y: number;
  angle: number;
}

// Turn directions for each of the six Dubins path types, in the order of
// dubins.ts's DubinsPathType. The maths has y pointing up, but the canvas
// has y pointing down, so the maths' left turns appear as right turns.
const PATH_TYPES = ["RSR", "RSL", "LSR", "LSL", "LRL", "RLR"];
const WORDS: Record<string, string> = { L: "left", R: "right", S: "straight" };
const describe = (type: string) =>
  type
    .split("")
    .map((c) => WORDS[c])
    .join(", ");

const colours = {
  start: "#dc2626",
  end: "#2563eb",
  turn: "#7c3aed",
  straight: "#111827",
};

const tip = (pose: Pose) => v.add(pose, v.forAngle(pose.angle, handleLength));

// A pose from a URL parameter "x,y,degrees", or the fallback
const poseParam = (name: string, fallback: Pose): Pose => {
  const [x, y, degrees = 0] = getNumbersParam(name) ?? [];
  return x === undefined || y === undefined
    ? fallback
    : {
        x: Math.min(width, Math.max(0, x)),
        y: Math.min(height, Math.max(0, y)),
        angle: (degrees * Math.PI) / 180,
      };
};

const poseText = (pose: Pose) =>
  `${Math.round(pose.x)},${Math.round(pose.y)},${Math.round((pose.angle * 180) / Math.PI)}`;

type Grab = { pose: "start" | "end"; part: "position" | "heading" };

export const DubinsDemo = () => {
  const [start, setStart] = useState<Pose>(() =>
    poseParam("start", { x: 160, y: 360, angle: -M.TAU / 4 }),
  );
  const [end, setEnd] = useState<Pose>(() =>
    poseParam("end", { x: 480, y: 140, angle: 0 }),
  );
  const [turnRadius, setTurnRadius] = useState(() =>
    getNumberParam("radius", 50, { min: 10, max: 150 }),
  );
  const [grab, setGrab] = useState<Grab | null>(null);

  const path = dubinsShortestPath(start, end, turnRadius);
  const length = dubinsPathLength(path);
  const type = PATH_TYPES[path.type];
  const [first, second] = path.segmentLengths.map((l) => l * path.rho);

  const render = (ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, width, height);

    // The path, coloured by segment
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    const segmentOf = (t: number) =>
      t < first ? 0 : t < first + second ? 1 : 2;
    let previous = { x: start.x, y: start.y };
    for (let t = 1; t <= length + 1; t += 1) {
      const sample = dubinsPathSample(path, Math.min(t, length));
      ctx.strokeStyle =
        type[segmentOf(t)] === "S" ? colours.straight : colours.turn;
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(sample.x, sample.y);
      ctx.stroke();
      previous = sample;
    }

    for (const [pose, colour] of [
      [start, colours.start],
      [end, colours.end],
    ] as const) {
      const heading = tip(pose);
      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      ctx.lineWidth = 2;
      drawArrow(ctx, 6, pose.x, pose.y, heading.x, heading.y);
      ctx.fillRect(pose.x - 7, pose.y - 7, 14, 14);
      ctx.beginPath();
      ctx.arc(heading.x, heading.y, 6, 0, M.TAU);
      ctx.fillStyle = "white";
      ctx.fill();
      ctx.stroke();
    }
  };

  const toCanvas = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = width / rect.width;
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = toCanvas(event);
    const near = (target: { x: number; y: number }) =>
      v.dist(point, target) < 16;
    const found: Grab | null = near(tip(start))
      ? { pose: "start", part: "heading" }
      : near(tip(end))
        ? { pose: "end", part: "heading" }
        : near(start)
          ? { pose: "start", part: "position" }
          : near(end)
            ? { pose: "end", part: "position" }
            : null;
    if (found) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setGrab(found);
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!grab) return;
    const point = toCanvas(event);
    const update = (pose: Pose): Pose =>
      grab.part === "position"
        ? {
            ...pose,
            x: Math.min(width, Math.max(0, point.x)),
            y: Math.min(height, Math.max(0, point.y)),
          }
        : { ...pose, angle: v.sub(point, pose).angle() };
    if (grab.pose === "start") setStart(update);
    else setEnd(update);
  };

  return (
    <PageLayout
      title={demos.dubins.title}
      summary={demos.dubins.description}
      homeHref="."
      headerActions={
        <EmbedButton
          params={{
            demo: "dubins",
            radius: turnRadius,
            start: poseText(start),
            end: poseText(end),
          }}
          summary={`turning radius ${turnRadius} px`}
        />
      }
      controls={
        <>
          <Slider
            label="Turning radius"
            value={turnRadius}
            onChange={setTurnRadius}
            minValue={10}
            maxValue={150}
            format={(value) => `${value} px`}
          />
          <Status>
            <span>
              Path: <strong>{describe(type)}</strong>
            </span>
            <span>
              Length: <strong>{Math.round(length)} px</strong>
            </span>
          </Status>
        </>
      }
      stage={
        <>
          <CanvasFrame
            hint={
              grab
                ? undefined
                : "Drag the squares to move the poses, and the circles to turn them"
            }
          >
            <AnimatedCanvas
              width={width}
              height={height}
              onFrame={() => {}}
              render={render}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => setGrab(null)}
              onPointerCancel={() => setGrab(null)}
              style={{
                touchAction: "none",
                cursor: grab ? "grabbing" : "grab",
              }}
              role="img"
              aria-label={`Dubins path from the red pose to the blue pose: ${describe(type)}, ${Math.round(length)} pixels`}
            />
          </CanvasFrame>
          <Legend
            items={[
              {
                label: "Start",
                swatch: (
                  <SquareSwatch fill={colours.start} stroke={colours.start} />
                ),
              },
              {
                label: "End",
                swatch: (
                  <SquareSwatch fill={colours.end} stroke={colours.end} />
                ),
              },
              { label: "Turning", swatch: <LineSwatch color={colours.turn} /> },
              {
                label: "Straight",
                swatch: <LineSwatch color={colours.straight} />,
              },
            ]}
          />
        </>
      }
      below={
        <Panel title="How it works">
          <p>
            A car-like robot can only drive forwards and can&rsquo;t turn more
            tightly than its turning radius. A Dubins path is the shortest route
            between two poses (a position and a heading) for such a robot.
          </p>
          <p>
            Lester Dubins showed that the shortest route is always made of three
            pieces, each either a turn at the full turning radius or a straight
            line, in one of six patterns: a straight between two turns, or three
            turns. Try a tight radius and a wide one, and poses facing towards
            and away from each other, to see the pattern change.
          </p>
          <p>
            The robot vacuum in the RRT and RRT* demos moves along Dubins paths.
          </p>
        </Panel>
      }
    />
  );
};

export default DubinsDemo;
