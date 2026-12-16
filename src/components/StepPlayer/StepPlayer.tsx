import React, { useState, useEffect } from "react";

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
  speed: number;
  canStep: boolean;
  canReset: boolean;
  isPlaying?: boolean;
}

export const StepPlayer: React.FC<IStepPlayer> = ({
  onStep,
  onPlay,
  onStop,
  onReset,
  onSpeedToggle,
  speed,
  canStep,
  canReset,
  isPlaying,
}) => {
  const [_isPlaying, setIsPlaying] = useState(false);

  if (isPlaying === undefined) {
    isPlaying = _isPlaying;
  }

  useEffect(() => {
    if (!canStep) {
      setIsPlaying(false);
    }
  }, [canStep]);

  const stepHandler = () => {
    onStep();
  };
  const playPauseHandler = () => {
    if (isPlaying) {
      onStop();
    } else {
      onPlay();
    }
    setIsPlaying(!isPlaying);
  };
  const resetHandler = () => {
    onReset();
  };
  const speedToggleHandler = () => {
    onSpeedToggle();
  };

  return (
    <div>
      <Toolbar
        className={css(toolbarCss)}
        focusLoop
        aria-label="Step/Play Toolbar"
      >
        <ToolbarItem
          className={buttonCss}
          onClick={resetHandler}
          disabled={!canReset}
        >
          <FontAwesomeIcon icon={faBackward} /> Reset
        </ToolbarItem>
        <ToolbarSeparator />
        <ToolbarItem
          className={buttonCss}
          onClick={stepHandler}
          disabled={!canStep || isPlaying}
        >
          <FontAwesomeIcon icon={faStepForward} /> Step
        </ToolbarItem>
        <ToolbarItem
          className={buttonCss}
          onClick={playPauseHandler}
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
        <ToolbarItem className={buttonCss} onClick={speedToggleHandler}>
          {speed === 1 && (
            <>
              <FontAwesomeIcon icon={faAngleRight} /> Slow
            </>
          )}
          {speed === 0 && (
            <>
              <FontAwesomeIcon icon={faAngleDoubleRight} /> Fast
            </>
          )}
        </ToolbarItem>
      </Toolbar>
    </div>
  );
};
