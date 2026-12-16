import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  connectToHost,
  isEmbedded,
  onHostInit,
  sendToHost,
} from "@algorithm-zoo/ui";
import "@algorithm-zoo/ui/styles.css";
import "./maze.css";
import { App, type AppProps } from "./App";
import { mazeSize } from "./algorithms";
import { decompressUrlData } from "./data";

const root = createRoot(document.getElementById("root")!);
const render = (props: AppProps) =>
  root.render(
    <StrictMode>
      <App {...props} />
    </StrictMode>,
  );

// When embedded, say we're ready and keep the host told of our height
connectToHost();

// "?setup" is the course author's view, and "?<data>" a shared maze. Other
// parameters (name=value) set the controls' starting values.
const queryString = window.location.search.substring(1).split("&")[0];
const isSetupMode = queryString === "setup";
const sharedData =
  !isSetupMode && !queryString.includes("=") ? queryString : "";

const start = (appId: unknown, setup: unknown) => {
  if (isSetupMode) {
    sendToHost({
      action: "set",
      name: "_artefactName",
      value: "maze",
      id: appId,
    });
  }
  render({ appId, setup, isSetupMode, exhibit: null });
};

if (sharedData) {
  decompressUrlData(sharedData)
    .then((data) => {
      const shared = data as { maze?: unknown; setup?: unknown } | null;
      if (
        !Array.isArray(shared?.maze) ||
        shared.maze.length !== mazeSize * mazeSize ||
        !shared.maze.every((cell) => typeof cell === "number")
      ) {
        throw new Error("No maze in link");
      }
      render({
        appId: "exhibit",
        setup: shared.setup ?? null,
        isSetupMode: false,
        exhibit: shared.maze,
      });
    })
    .catch((err) => {
      console.error(err);
      render({
        appId: "standalone",
        setup: null,
        isSetupMode: false,
        exhibit: null,
        initialAlert: {
          title: "Unable to open this maze",
          message:
            "The link may be incomplete or out of date. Showing a new maze instead.",
        },
      });
    });
} else if (isEmbedded()) {
  // Wait for the host's "init" message (with any setup data), but hosts
  // other than OpenLearning may never send one
  let hasStarted = false;
  const stopListening = onHostInit((setup, message) => {
    if (hasStarted) return;
    hasStarted = true;
    window.clearTimeout(timeout);
    start(message.id, setup);
  });
  const timeout = window.setTimeout(() => {
    if (hasStarted) return;
    hasStarted = true;
    stopListening();
    console.info(
      'No "init" message from the embedding page. Running standalone.',
    );
    start("standalone", null);
  }, 5000);
} else {
  start("standalone", null);
}
