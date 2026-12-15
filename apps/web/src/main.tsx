import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { createAppClient } from "./api/client";
import { motionAllowed } from "./lib/motion";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/pages.css";
import "./styles/dark.css";
import { applyTheme } from "./lib/theme";

applyTheme();

registerSW({ immediate: true });

// Set before the first paint so revealed sections don't flash in and out.
if (motionAllowed()) document.documentElement.classList.add("motion-ok");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App client={createAppClient()} />
  </StrictMode>,
);
