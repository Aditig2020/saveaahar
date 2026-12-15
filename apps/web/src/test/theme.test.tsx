import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "../components/ThemeToggle";
import { I18nProvider } from "../i18n";
import { applyTheme, currentTheme, setTheme } from "../lib/theme";

describe("night theme", () => {
  beforeEach(() => {
    localStorage.clear();
    applyTheme("light");
  });

  it("follows the phone's setting until the user picks one", () => {
    expect(currentTheme()).toBe("light");
  });

  it("switches with the button and remembers the pick", () => {
    render(
      <I18nProvider>
        <ThemeToggle />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /night theme/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("saveaahar.theme")).toBe("dark");
    expect(screen.getByRole("button", { name: /day theme/i })).toBeTruthy();
    act(() => setTheme("light"));
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
