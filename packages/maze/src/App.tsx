import type { SearchError } from "./mazeRenderer";
import { MazeView } from "./MazeView";
import { SetupView } from "./SetupView";

export interface AppProps {
  // The host's "init" message id, echoed back in messages to it
  appId: unknown;
  setup: unknown;
  isSetupMode: boolean;
  exhibit: number[] | null;
  initialAlert?: SearchError;
}

export const App = ({
  appId,
  setup,
  isSetupMode,
  exhibit,
  initialAlert,
}: AppProps) =>
  isSetupMode ? (
    <SetupView appId={appId} setup={setup} />
  ) : (
    <MazeView
      appId={appId}
      setup={setup}
      exhibit={exhibit}
      initialAlert={initialAlert}
    />
  );
