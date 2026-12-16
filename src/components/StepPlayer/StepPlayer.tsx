import { css } from "@emotion/css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlay,
  faPause,
  faBackward,
  faStepForward,
  faAngleRight,
  faAngleDoubleRight,
} from "@fortawesome/free-solid-svg-icons";
import { Toolbar, ToolbarItem, ToolbarSeparator } from "@ariakit/react";

import { toolbarCss } from "../../styles/toolbar";

const buttonCss = css({
  minWidth: "100px",
});

interface IStepPlayer {
  onStep: () => void;
  onPlay: () => void;
  onStop: () => void;
  onReset: () => void;
  onSpeedToggle: () => void;
  isFast: boolean;
  canStep: boolean;
  canReset: boolean;
  isPlaying: boolean;
}

export const StepPlayer = ({
  onStep,
  onPlay,
  onStop,
  onReset,
  onSpeedToggle,
  isFast,
  canStep,
  canReset,
  isPlaying,
}: IStepPlayer) => (
  <div>
    <Toolbar className={toolbarCss} focusLoop aria-label="Step/Play Toolbar">
      <ToolbarItem className={buttonCss} onClick={onReset} disabled={!canReset}>
        <FontAwesomeIcon icon={faBackward} /> Reset
      </ToolbarItem>
      <ToolbarSeparator />
      <ToolbarItem
        className={buttonCss}
        onClick={onStep}
        disabled={!canStep || isPlaying}
      >
        <FontAwesomeIcon icon={faStepForward} /> Step
      </ToolbarItem>
      <ToolbarItem
        className={buttonCss}
        onClick={isPlaying ? onStop : onPlay}
        disabled={!canStep}
      >
        {isPlaying ? (
          <>
            <FontAwesomeIcon icon={faPause} /> Pause
          </>
        ) : (
          <>
            <FontAwesomeIcon icon={faPlay} /> Play
          </>
        )}
      </ToolbarItem>
      <ToolbarSeparator />
      <ToolbarItem className={buttonCss} onClick={onSpeedToggle}>
        {isFast ? (
          <>
            <FontAwesomeIcon icon={faAngleRight} /> Slow
          </>
        ) : (
          <>
            <FontAwesomeIcon icon={faAngleDoubleRight} /> Fast
          </>
        )}
      </ToolbarItem>
    </Toolbar>
  </div>
);
