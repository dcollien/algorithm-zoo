import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { connectToHost } from "@algorithm-zoo/ui";
import App from "./App";

import "@algorithm-zoo/ui/styles.css";
import "./index.css";

const params = new URLSearchParams(window.location.search);
connectToHost();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App demo={params.get("demo") ?? ""} />
  </StrictMode>,
);
