// Support for being embedded in another page, e.g. an OpenLearning iFrame
// widget: https://help.openlearning.com/articles/iframe-widgets-for-developers-resize-completion-sharing-and-configuration
// Messages are stringified JSON posted to the embedding window.

export interface HostMessage {
  action: string;
  [key: string]: unknown;
}

// The page that embedded this one (an iframe's parent), or opened it
const host = (): Window => window.opener ?? window.parent;

export const isEmbedded = () => host() !== window;

export const sendToHost = (message: HostMessage) => {
  if (isEmbedded()) {
    host().postMessage(JSON.stringify(message), "*");
  }
};

const parse = (data: unknown): HostMessage | null => {
  if (typeof data === "object" && data !== null) return data as HostMessage;
  if (typeof data !== "string") return null;
  try {
    const message = JSON.parse(data);
    return typeof message === "object" && message !== null ? message : null;
  } catch {
    return null;
  }
};

// Listen for the host's first "init" message (which carries any setup
// data). Messages from other windows are ignored.
export const onHostInit = (
  callback: (setup: unknown, message: HostMessage) => void,
) => {
  let hasInitialised = false;
  const listener = (event: MessageEvent) => {
    if (hasInitialised || event.source !== host()) return;
    const message = parse(event.data);
    if (message?.action === "init") {
      hasInitialised = true;
      callback(message.setup, message);
    }
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
};

// Tell the host we're loaded, and keep it told of the page's height so the
// iFrame can fit the content without scrolling.
export const connectToHost = () => {
  if (!isEmbedded()) return () => {};

  let lastHeight = -1;
  const reportHeight = () => {
    const height = document.documentElement.offsetHeight;
    if (height !== lastHeight) {
      lastHeight = height;
      sendToHost({ action: "resize", height });
    }
  };

  // The host sizes the iframe to fit, so the page never scrolls itself:
  // styles can't rely on sticky positioning
  document.documentElement.classList.add("az-embedded");

  const observer = new ResizeObserver(reportHeight);
  observer.observe(document.documentElement);
  sendToHost({ action: "ready" });
  reportHeight();
  return () => observer.disconnect();
};

let hasReportedCompletion = false;

// The learner has finished the activity. The host only acts on this if the
// widget is set to complete on a "complete" message.
export const reportCompletion = () => {
  if (hasReportedCompletion) return;
  hasReportedCompletion = true;
  sendToHost({ action: "complete" });
};
