import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { connectToHost } from "./embed";

import "milligram/dist/milligram.min.css";
import "./index.css";

const params = new URLSearchParams(window.location.search);
connectToHost();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App demo={params.get("demo") ?? ""} />
  </StrictMode>,
);
