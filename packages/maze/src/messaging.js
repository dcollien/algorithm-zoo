export const getParent = () => {
  if (window.opener) {
    return window.opener;
  } else {
    return window.parent;
  }
};

// True when running inside another page (e.g. an OpenLearning iFrame widget)
export const isEmbedded = () => getParent() !== window;

// Messages follow OpenLearning's iFrame widget API: stringified JSON sent to
// the embedding window. Standalone, they're logged to the console instead.
export const sendMessage = (message) => {
  const parent = getParent();
  const payload = JSON.stringify(message);

  if (parent) {
    parent.postMessage(payload, "*");
  }

  if (parent === window) {
    console.log(payload);
  }
};
