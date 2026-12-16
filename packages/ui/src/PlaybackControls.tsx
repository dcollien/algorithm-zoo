import { Toolbar } from "react-aria-components";
import {
  IconBolt,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRotate,
} from "@tabler/icons-react";
import { Button, ToggleButton } from "./Button";

interface PlaybackControlsProps {
  onStep: () => void;
  onPlay: () => void;
  onStop: () => void;
  onReset: () => void;
  // Omit for a page with its own speed control
  onSpeedToggle?: () => void;
  isFast?: boolean;
  canStep: boolean;
  canReset: boolean;
  isPlaying: boolean;
}

export const PlaybackControls = ({
  onStep,
  onPlay,
  onStop,
  onReset,
  onSpeedToggle,
  isFast,
  canStep,
  canReset,
  isPlaying,
}: PlaybackControlsProps) => (
  <Toolbar className="az-toolbar" aria-label="Playback">
    <Button
      variant="primary"
      onPress={isPlaying ? onStop : onPlay}
      isDisabled={!canStep}
    >
      {isPlaying ? (
        <>
          <IconPlayerPause size={18} aria-hidden /> Pause
        </>
      ) : (
        <>
          <IconPlayerPlay size={18} aria-hidden /> Play
        </>
      )}
    </Button>
    <Button onPress={onStep} isDisabled={!canStep || isPlaying}>
      <IconPlayerTrackNext size={18} aria-hidden /> Step
    </Button>
    <Button onPress={onReset} isDisabled={!canReset}>
      <IconRotate size={18} aria-hidden /> Reset
    </Button>
    {onSpeedToggle && (
      <ToggleButton isSelected={isFast} onChange={onSpeedToggle}>
        <IconBolt size={18} aria-hidden /> Fast
      </ToggleButton>
    )}
  </Toolbar>
);
