import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LANG_STORAGE_KEY } from "../i18n";
import { en } from "../i18n/en";
import { hi } from "../i18n/hi";
import { mockClient, renderApp } from "./utils";

describe("language switch", () => {
  it("switches to Hindi, updates <html lang> and remembers it", async () => {
    const user = userEvent.setup();
    const client = mockClient();
    const { unmount } = renderApp(client, "/");
    expect(await screen.findByRole("heading", { level: 1, name: "Extra food? Let it reach someone hungry." })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "हिंदी" }));
    expect(screen.getByRole("heading", { level: 1, name: "खाना बच गया? उसे किसी भूखे तक पहुँचाइए।" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /मेरे पास खाना बचा है/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "हिंदी" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.lang).toBe("hi");
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe("hi");

    unmount();
    renderApp(client, "/");
    expect(await screen.findByRole("heading", { level: 1, name: "खाना बच गया? उसे किसी भूखे तक पहुँचाइए।" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("heading", { level: 1, name: "Extra food? Let it reach someone hungry." })).toBeInTheDocument();
  });

  it("has a non-empty Hindi string, with the same placeholders, for every English one", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(hi[key], key).toBeTruthy();
      expect(vars(hi[key]), key).toBe(vars(en[key]));
    }
  });
});
