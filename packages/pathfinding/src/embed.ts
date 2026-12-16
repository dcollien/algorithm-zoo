// Support for being embedded in another page, e.g. an OpenLearning iFrame
// widget: https://help.openlearning.com/articles/iframe-widgets-for-developers-resize-completion-sharing-and-configuration
// Messages are stringified JSON posted to the embedding window.

type HostMessage =
  | { action: "ready" }
  | { action: "resize"; height: number }
  | { action: "complete" };

export const isEmbedded = () => window.parent !== window;

const send = (message: HostMessage) => {
  if (isEmbedded()) {
    window.parent.postMessage(JSON.stringify(message), "*");
  }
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
      send({ action: "resize", height });
    }
  };

  const observer = new ResizeObserver(reportHeight);
  observer.observe(document.documentElement);
  send({ action: "ready" });
  reportHeight();
  return () => observer.disconnect();
};

let hasReportedCompletion = false;

// The learner has stepped through an algorithm to the end. The host only
// acts on this if the widget is set to complete on a "complete" message.
export const reportCompletion = () => {
  if (hasReportedCompletion) return;
  hasReportedCompletion = true;
  send({ action: "complete" });
};
