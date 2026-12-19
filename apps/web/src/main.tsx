import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { loadLanding } from "./lib/loadLanding";
import { createAppClient } from "./api/client";
import { motionAllowed } from "./lib/motion";
// Self-hosted type (SIL Open Font License). Each face downloads only when a page uses that weight.
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-700.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/pages.css";
import "./styles/landing.css";
import "./styles/dark.css";
import { applyTheme } from "./lib/theme";

applyTheme();

// Start fetching the home page alongside the app shell when that is where we are.
if (window.location.pathname === "/") void loadLanding();

registerSW({ immediate: true });

// Set before the first paint so revealed sections don't flash in and out.
if (motionAllowed()) document.documentElement.classList.add("motion-ok");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App client={createAppClient()} />
  </StrictMode>,
);
