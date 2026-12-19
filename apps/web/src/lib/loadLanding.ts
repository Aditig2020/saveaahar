/** The home page is its own chunk (it carries the 3D map data and its motion); main.tsx starts it early on "/". */
export const loadLanding = () => import("../pages/Landing");
