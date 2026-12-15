import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createMockStore } from "../api/mock";
import { renderApp, signedInAs } from "./utils";

const TITLE = "Dal makhani, jeera rice and rotis";

function cardFor(title: string): HTMLElement {
  return screen.getByRole("link", { name: title }).closest("article") as HTMLElement;
}

describe("claiming food", () => {
  it("tells you kindly when someone else claimed first, and refreshes the list", async () => {
    const store = createMockStore();
    const me = await signedInAs("volunteer@demo.saveaahar.in", store);
    const other = await signedInAs("volunteer2@demo.saveaahar.in", store);
    const user = userEvent.setup();
    renderApp(me, "/near");

    await screen.findByRole("link", { name: TITLE });
    // Someone else claims it while I'm looking at the list.
    await other.listings.claim("l_restaurant");

    await user.click(within(cardFor(TITLE)).getByRole("button", { name: /I'll pick it up/ }));
    await user.click(within(cardFor(TITLE)).getByRole("button", { name: /Yes, I'll pick it up/ }));

    expect(await screen.findByText("Someone just claimed this one. Here's what's still available.")).toBeInTheDocument();
    await screen.findByText("2 found");
    expect(screen.queryByRole("link", { name: TITLE })).not.toBeInTheDocument();
  });

  it("claims with a confirm step and opens the pickup page", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("volunteer@demo.saveaahar.in"), "/near");
    await screen.findByRole("link", { name: TITLE });
    await user.click(within(cardFor(TITLE)).getByRole("button", { name: /I'll pick it up/ }));
    // Nothing happens until confirmed.
    expect(within(cardFor(TITLE)).getByRole("group", { name: "Can you pick this up?" })).toBeInTheDocument();
    await user.click(within(cardFor(TITLE)).getByRole("button", { name: /Yes, I'll pick it up/ }));

    expect(await screen.findByRole("heading", { level: 1, name: TITLE })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Go and pick it up" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Get directions/ })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=27.889100,78.086800",
    );
    expect(screen.getByRole("link", { name: /Call \+91 98765 43210/ })).toBeInTheDocument();
  });
});
