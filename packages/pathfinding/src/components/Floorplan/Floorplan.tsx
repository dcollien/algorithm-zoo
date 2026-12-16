import type {
  HTMLAttributes,
  PointerEventHandler,
  ReactNode,
  KeyboardEventHandler,
} from "react";
import React, { useEffect, useState, useRef } from "react";
import { css } from "@emotion/css";
import { AnimatedCanvas } from "../AnimatedCanvas/AnimatedCanvas";
import type { VectLike } from "../../utils/vector";
import { v } from "../../utils/vector";
import { M } from "../../utils/math";
import type { PixelColor } from "../../utils/imageData";
import { getRect, isMatchingColor } from "../../utils/imageData";

import { Button, CanvasFrame } from "@algorithm-zoo/ui";
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
} from "@tabler/icons-react";

const floorplanCss = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const driveCss = css`
  display: flex;
  justify-content: center;
  gap: 4px;
`;

export interface IAgent {
  position: VectLike;
  angle: number;
  radius: number;
}

enum Action {
  DRIVE_AGENT = 1,
  TRANSLATE_AGENT = 2,
  COMMAND_AGENT = 3,
  COLLISION = 4,
  CHANGE_FLOORPLAN = 5,
  RESET = 6,
  CHANGE_SETTING = 7,
}

enum Command {
  FORWARD = "forward",
  REVERSE = "reverse",
  LEFT = "left",
  RIGHT = "right",
}

interface ICommands {
  [Command.FORWARD]: boolean;
  [Command.REVERSE]: boolean;
  [Command.LEFT]: boolean;
  [Command.RIGHT]: boolean;
}

interface IStateRepresentation {
  commands: ICommands;
  agent: IAgent;
  lastCollision: null | { x: number; y: number };
  floorplan: null | ImageData;
  isSteering: boolean;
  isMovementEnabled: boolean;
}

interface IAction {
  action: Action;
  [key: string]: unknown;
}

interface IReset extends IAction {
  action: Action.RESET;
  initialState: IStateRepresentation;
}

interface IDriveAgent extends IAction {
  action: Action.DRIVE_AGENT;
  distance?: number;
  angle?: number;
}

interface ITranslateAgent extends IAction {
  action: Action.TRANSLATE_AGENT;
  x: number;
  y: number;
}

interface ICommandAgent extends IAction {
  action: Action.COMMAND_AGENT;
  command: Command;
  isActive: boolean;
}

interface IAgentCollided extends IAction {
  action: Action.COLLISION;
  collision: VectLike;
}

interface IFloorplanChange extends IAction {
  action: Action.CHANGE_FLOORPLAN;
  floorplan: ImageData;
}

interface IChangeSeting extends IAction {
  action: Action.CHANGE_SETTING;
  isMovementEnabled?: boolean;
}

export interface IState {
  reduceAction(action: IAction): IState;
  getAgent(): IAgent;
  getCommands(): ICommands;
  getFloorplan(): null | ImageData;
  getLastCollision(): null | { x: number; y: number };
  isSteering: boolean;
}

interface IReducers {
  [Action.RESET]: (action: IAction) => void;
  [Action.COMMAND_AGENT]: (action: IAction) => void;
  [Action.DRIVE_AGENT]: (action: IAction) => void;
  [Action.TRANSLATE_AGENT]: (action: IAction) => void;
  [Action.COLLISION]: (action: IAction) => void;
  [Action.CHANGE_FLOORPLAN]: (action: IAction) => void;
  [Action.CHANGE_SETTING]: (action: IAction) => void;
}

const actionGuards = {
  [Action.RESET]: (action: IAction): action is IReset =>
    action.action === Action.RESET,
  [Action.COMMAND_AGENT]: (action: IAction): action is ICommandAgent =>
    action.action === Action.COMMAND_AGENT,
  [Action.DRIVE_AGENT]: (action: IAction): action is IDriveAgent =>
    action.action === Action.DRIVE_AGENT,
  [Action.TRANSLATE_AGENT]: (action: IAction): action is ITranslateAgent =>
    action.action === Action.TRANSLATE_AGENT,
  [Action.COLLISION]: (action: IAction): action is IAgentCollided =>
    action.action === Action.COLLISION,
  [Action.CHANGE_FLOORPLAN]: (action: IAction): action is IFloorplanChange =>
    action.action === Action.CHANGE_FLOORPLAN,
  [Action.CHANGE_SETTING]: (action: IAction): action is IChangeSeting =>
    action.action === Action.CHANGE_SETTING,
};

// Drives the robot while held down (mouse, touch or keyboard)
const DriveButton = ({
  label,
  icon,
  disabled,
  onPress,
  onRelease,
}: {
  label: string;
  icon: React.ReactNode;
  disabled: boolean;
  onPress: () => void;
  onRelease: () => void;
}) => (
  <Button
    variant="large-icon"
    aria-label={label}
    isDisabled={disabled}
    onPressStart={onPress}
    onPressEnd={onRelease}
  >
    {icon}
  </Button>
);

class State implements IState {
  state: IStateRepresentation;
  isSteering: boolean;
  reducers: IReducers;

  constructor(initial: IStateRepresentation) {
    this.state = initial;
    this.isSteering = initial.isSteering;

    this.reducers = {
      [Action.RESET]: (action: IAction) =>
        actionGuards[Action.RESET](action) &&
        this.resetState(action.initialState),
      [Action.COMMAND_AGENT]: (action: IAction) => {
        if (!actionGuards[Action.COMMAND_AGENT](action)) return;
        if (!this.state.isMovementEnabled) return;
        this.state.commands[action.command] = action.isActive;
      },
      [Action.DRIVE_AGENT]: (action: IAction) =>
        actionGuards[Action.DRIVE_AGENT](action) && this.driveAgent(action),
      [Action.TRANSLATE_AGENT]: (action: IAction) =>
        actionGuards[Action.TRANSLATE_AGENT](action) &&
        this.translateAgent(action),
      [Action.COLLISION]: (action: IAction) => {
        if (!actionGuards[Action.COLLISION](action)) {
          return;
        }

        this.collide(action.collision);
        this.state.lastCollision = {
          x: action.collision.x,
          y: action.collision.y,
        };
      },
      [Action.CHANGE_FLOORPLAN]: (action: IAction) => {
        if (!actionGuards[Action.CHANGE_FLOORPLAN](action)) return;
        this.state.floorplan = action.floorplan;
      },
      [Action.CHANGE_SETTING]: (action: IAction) => {
        if (!actionGuards[Action.CHANGE_SETTING](action)) return;
        if (action.isMovementEnabled !== undefined) {
          this.state.isMovementEnabled = action.isMovementEnabled;
        }
      },
    };
  }

  resetState(initial: IStateRepresentation) {
    this.state = initial;
    this.isSteering = initial.isSteering;
  }

  updateCollision() {
    const agent = this.getAgent();
    if (
      this.state.lastCollision &&
      v.dist(this.state.lastCollision, agent.position) > agent.radius
    ) {
      this.state.lastCollision = null;
    }
  }

  driveAgent(action: IDriveAgent) {
    if (action.angle) {
      this.turn(action.angle);
    }
    if (action.distance) {
      this.moveForward(action.distance);
      this.updateCollision();
    }
  }

  translateAgent(action: ITranslateAgent) {
    const agent = this.getAgent();
    agent.position = v.add(agent.position, action);
    this.updateCollision();
  }

  reduceAction(action: IAction) {
    this.reducers[action.action](action);
    return this;
  }

  getCommands() {
    return this.state.commands;
  }

  getAgent() {
    return this.state.agent;
  }

  getLastCollision() {
    return this.state.lastCollision;
  }

  getFloorplan() {
    return this.state.floorplan;
  }

  turn(angle: number) {
    const agent = this.getAgent();
    agent.angle += angle;
  }

  moveForward(d: number) {
    const agent = this.getAgent();
    const movement = v.forAngle(agent.angle, d);
    agent.position = v.add(agent.position, movement);
  }

  collide(position: VectLike) {
    const agent = this.getAgent();
    const offset = v.sub(agent.position, position);
    const overshoot = agent.radius - offset.len();
    if (overshoot > 0) {
      const correction = v.scale(offset, Math.ceil(overshoot * 100) / 100);
      agent.position = v.add(agent.position, correction);
    }
  }
}

const handleKeyBindings = <T,>(
  event: React.KeyboardEvent<T>,
  dispatch: React.Dispatch<IAction>,
) => {
  if (event.repeat) return;

  const action: ICommandAgent = {
    command: Command.FORWARD,
    action: Action.COMMAND_AGENT,
    isActive: event.type === "keydown",
  };

  switch (event.key.toLowerCase()) {
    case "w":
      dispatch({
        ...action,
        command: Command.FORWARD,
      });
      break;
    case "s":
      dispatch({
        ...action,
        command: Command.REVERSE,
      });
      break;
    case "a":
      dispatch({
        ...action,
        command: Command.LEFT,
      });
      break;
    case "d":
      dispatch({
        ...action,
        command: Command.RIGHT,
      });
      break;
  }
};

const detectCollision = (
  floorplan: ImageData,
  color: PixelColor,
  position: VectLike,
  radius: number,
) => {
  const [x1, x2] = M.clamp(
    [position.x - radius, position.x + radius],
    floorplan.width,
  ).map(Math.floor);
  const [y1, y2] = M.clamp(
    [position.y - radius, position.y + radius],
    floorplan.height,
  ).map(Math.floor);

  const rect = getRect(floorplan, x1, y1, x2, y2);

  const collisionPixel = rect.find(
    (pixel) =>
      isMatchingColor(pixel.color, color) && v.dist(pixel, position) < radius,
  );

  if (collisionPixel) {
    return v(collisionPixel.x, collisionPixel.y);
  } else {
    return null;
  }
};

const handleStateUpdate = (
  dt: number,
  state: IState,
  dispatch: React.Dispatch<IAction>,
  onAgentMove: (agent: IAgent) => void,
) => {
  const { forward, reverse, left, right } = state.getCommands();
  const floorplan = state.getFloorplan();
  const agent = state.getAgent();

  if (floorplan) {
    const hitCoord = detectCollision(
      floorplan,
      {
        r: 0,
        g: 0,
        b: 0,
      },
      agent.position,
      agent.radius,
    );

    if (hitCoord) {
      dispatch({
        action: Action.COLLISION,
        collision: hitCoord,
      });

      return;
    }
  }

  const thrust = dt * 40;
  const torque = dt * 2;

  let didMove = false;

  if (left && !right) {
    if (state.isSteering) {
      dispatch({
        action: Action.DRIVE_AGENT,
        angle: -torque,
      });
    } else {
      dispatch({
        action: Action.TRANSLATE_AGENT,
        x: -thrust,
        y: 0,
      });
    }
    didMove = true;
  } else if (right && !left) {
    if (state.isSteering) {
      dispatch({
        action: Action.DRIVE_AGENT,
        angle: torque,
      });
    } else {
      dispatch({
        action: Action.TRANSLATE_AGENT,
        x: thrust,
        y: 0,
      });
    }
    didMove = true;
  }

  // TODO: normalise translation
  if (forward && !reverse) {
    if (state.isSteering) {
      dispatch({
        action: Action.DRIVE_AGENT,
        distance: thrust,
      });
    } else {
      dispatch({
        action: Action.TRANSLATE_AGENT,
        y: -thrust,
        x: 0,
      });
    }
    didMove = true;
  } else if (reverse && !forward) {
    if (state.isSteering) {
      dispatch({
        action: Action.DRIVE_AGENT,
        distance: -thrust,
      });
    } else {
      dispatch({
        action: Action.TRANSLATE_AGENT,
        y: thrust,
        x: 0,
      });
    }
    didMove = true;
  }

  if (didMove) {
    onAgentMove(agent);
  }
};

const getInitialState: (
  agent: IAgent,
  isSteering: boolean,
) => IStateRepresentation = (agent, isSteering) => ({
  commands: {
    forward: false,
    reverse: false,
    left: false,
    right: false,
  },
  agent,
  lastCollision: null,
  floorplan: null,
  isMovementEnabled: true,
  isSteering,
});

// The simulation mutates the agent, so give it its own copy.
const copyAgent = (agent: IAgent): IAgent => ({
  ...agent,
  position: { ...agent.position },
});

export type UpdateFunc = (dt: number) => void;
export type ChangeFloorplanFunc = (floorplan: ImageData) => void;

interface IFloorplanProps extends HTMLAttributes<Element> {
  imageUrl: string;
  renderOverlay: (ctx: CanvasRenderingContext2D, state: IState) => void;
  renderAgent: (ctx: CanvasRenderingContext2D, state: IState) => void;
  agent: IAgent;
  onUpdate: UpdateFunc;
  onSelectPosition?: (position: { x: number; y: number }) => void;
  onDragPosition?: (drag: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }) => void;
  onReleasePosition?: (drag: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }) => void;
  onAgentMove?: (agent: IAgent) => void;
  isSteering?: boolean;
  onFloorplanChange?: ChangeFloorplanFunc;
  isMovementEnabled?: boolean;
  // Shown over the map, e.g. instructions
  hint?: ReactNode;
}

export const Floorplan: React.FC<IFloorplanProps> = ({
  imageUrl,
  renderOverlay,
  renderAgent,
  onUpdate,
  agent,
  onAgentMove = (_agent: IAgent) => {},
  isSteering = false,
  onFloorplanChange,
  isMovementEnabled,
  onSelectPosition,
  onDragPosition,
  onReleasePosition,
  hint,
  onKeyDown: onKeyDownProp,
  onKeyUp: onKeyUpProp,
  ...props
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isFocussed, setIsFocussed] = useState<boolean>(true);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
    null,
  );

  // The agent simulation is advanced every animation frame, outside of
  // React's rendering, so it lives in one long-lived mutable object.
  const [state] = useState(
    () => new State(getInitialState(copyAgent(agent), isSteering)),
  );
  const dispatch = (action: IAction) => {
    state.reduceAction(action);
  };

  useEffect(() => {
    let isCancelled = false;
    const img = new Image();
    img.onload = () => {
      if (isCancelled) return;

      // Read the pixels for collision detection from a separate canvas,
      // independent of what's drawn on screen
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const floorplan = ctx.getImageData(0, 0, img.width, img.height);

      state.reduceAction({ action: Action.CHANGE_FLOORPLAN, floorplan });
      setImage(img);
      onFloorplanChange?.(floorplan);
    };
    img.src = imageUrl;
    return () => {
      isCancelled = true;
    };
  }, [imageUrl, onFloorplanChange, state]);

  const width = image?.width || 0;
  const height = image?.height || 0;

  useEffect(() => {
    state.reduceAction({
      action: Action.RESET,
      initialState: {
        ...getInitialState(copyAgent(agent), isSteering),
        floorplan: state.getFloorplan(),
        isMovementEnabled: state.state.isMovementEnabled,
      },
    });
  }, [agent, isSteering, state]);

  useEffect(() => {
    state.reduceAction({
      action: Action.CHANGE_SETTING,
      isMovementEnabled: isMovementEnabled,
    });
  }, [isMovementEnabled, state]);

  useEffect(() => {
    const onFocus = () => setIsFocussed(true);
    const onBlur = () => setIsFocussed(false);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const handleUpdate = (dt: number) => {
    handleStateUpdate(dt, state, dispatch, onAgentMove);
    onUpdate(dt);
  };

  // Pointer position in canvas pixels (the canvas may be shown scaled down)
  const toCanvas = (event: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scale = rect.width > 0 ? width / rect.width : 1;
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
  };

  const onPointerDown: PointerEventHandler<HTMLCanvasElement> = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = canvasRef.current?.getBoundingClientRect();

    if (rect) {
      const position = {
        ...toCanvas(event),
      };
      onSelectPosition?.(position);
      setDragStart(position);
    }
  };

  const onPointerMove: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (!dragStart) return;

    const rect = canvasRef.current?.getBoundingClientRect();

    if (rect) {
      onDragPosition?.({
        x1: dragStart.x,
        y1: dragStart.y,
        x2: toCanvas(event).x,
        y2: toCanvas(event).y,
      });
    }
  };

  const onPointerUp: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (!dragStart) return;

    const rect = canvasRef.current?.getBoundingClientRect();

    if (rect) {
      onReleasePosition?.({
        x1: dragStart.x,
        y1: dragStart.y,
        x2: toCanvas(event).x,
        y2: toCanvas(event).y,
      });
    }

    setDragStart(null);
  };

  const onKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    event.stopPropagation();
    onKeyDownProp?.(event);
    handleKeyBindings(event, dispatch);
  };

  const onKeyUp: KeyboardEventHandler<HTMLDivElement> = (event) => {
    onKeyUpProp?.(event);
    handleKeyBindings(event, dispatch);
  };

  const onButtonDown = (command: Command) => () => {
    dispatch({
      action: Action.COMMAND_AGENT,
      isActive: true,
      command,
    });
  };

  const onButtonUp = (command: Command) => () => {
    dispatch({
      action: Action.COMMAND_AGENT,
      isActive: false,
      command,
    });
  };

  const render = (ctx: CanvasRenderingContext2D) => {
    const stateAgent = state.getAgent();

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    if (image) {
      ctx.drawImage(image, 0, 0);
    }

    renderOverlay(ctx, state);

    ctx.save();
    ctx.translate(stateAgent.position.x, stateAgent.position.y);
    ctx.rotate(stateAgent.angle);
    renderAgent(ctx, state);
    ctx.restore();

    const lastCollision = state.getLastCollision();
    if (lastCollision) {
      ctx.save();
      ctx.translate(lastCollision.x, lastCollision.y);
      ctx.fillStyle = "red";
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    ctx.restore();
  };

  return (
    <div className={floorplanCss} onKeyDown={onKeyDown} onKeyUp={onKeyUp}>
      <CanvasFrame hint={hint}>
        <AnimatedCanvas
          {...props}
          ref={canvasRef}
          width={width}
          height={height}
          onFrame={handleUpdate}
          isAnimating={isFocussed}
          render={render}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerMove={onPointerMove}
          style={{ touchAction: "none" }}
        />
      </CanvasFrame>
      <div className={driveCss}>
        <DriveButton
          label={isSteering ? "Drive forward" : "Move up"}
          icon={<IconArrowUp aria-hidden />}
          disabled={!isMovementEnabled}
          onPress={onButtonDown(Command.FORWARD)}
          onRelease={onButtonUp(Command.FORWARD)}
        />
        <DriveButton
          label={isSteering ? "Reverse" : "Move down"}
          icon={<IconArrowDown aria-hidden />}
          disabled={!isMovementEnabled}
          onPress={onButtonDown(Command.REVERSE)}
          onRelease={onButtonUp(Command.REVERSE)}
        />
        <DriveButton
          label={isSteering ? "Turn left" : "Move left"}
          icon={<IconArrowLeft aria-hidden />}
          disabled={!isMovementEnabled}
          onPress={onButtonDown(Command.LEFT)}
          onRelease={onButtonUp(Command.LEFT)}
        />
        <DriveButton
          label={isSteering ? "Turn right" : "Move right"}
          icon={<IconArrowRight aria-hidden />}
          disabled={!isMovementEnabled}
          onPress={onButtonDown(Command.RIGHT)}
          onRelease={onButtonUp(Command.RIGHT)}
        />
      </div>
    </div>
  );
};
