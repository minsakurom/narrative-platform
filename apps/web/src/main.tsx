import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { bootstrapWebApi } from "./api";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Unable to find the #root element to mount Narrative Platform");
}

const bootstrap = bootstrapWebApi();
createRoot(container).render(
  <StrictMode>
    <App bootstrap={bootstrap} />
  </StrictMode>,
);
