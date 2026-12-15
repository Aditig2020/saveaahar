import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";
  // jsdom doesn't implement scrolling.
  window.scrollTo = () => undefined;
});

afterEach(() => {
  cleanup();
});
