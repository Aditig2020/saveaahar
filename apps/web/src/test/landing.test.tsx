import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { en } from "../i18n/en";
import { mockClient, renderApp, signedInAs } from "./utils";

describe("home page", () => {
  it("shows sample pickups to signed-out visitors, labelled as sample, without calling protected endpoints", async () => {
    const client = mockClient();
    const nearby = vi.spyOn(client.listings, "nearby");
    renderApp(client, "/");
    const panel = await screen.findByRole("complementary", { name: "Food near me" });
    expect(within(panel).getByText("Sample")).toBeInTheDocument();
    const cards = within(panel).getAllByRole("button");
    expect(cards).toHaveLength(4);
    expect(cards[0]).toHaveTextContent("Dal, rice and jeera aloo");
    expect(cards[0]).toHaveAttribute("aria-pressed", "false");
    expect(nearby).not.toHaveBeenCalled();

    // Picking a sample keeps it lit (pressed); picking it again lets it go.
    const user = userEvent.setup();
    await user.click(cards[1]!);
    expect(cards[1]).toHaveAttribute("aria-pressed", "true");
    await user.click(cards[1]!);
    expect(cards[1]).toHaveAttribute("aria-pressed", "false");

    // Map legend and the illustrative note are readable text.
    expect(screen.getByText("Illustrative neighbourhood · sample data")).toBeInTheDocument();
    for (const label of ["Waiting for pickup", "Shelter / NGO"]) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  });

  it("shows the real impact figures and the FAO line with its source", async () => {
    const client = mockClient();
    const impact = await client.impact();
    renderApp(client, "/");
    const counters = await screen.findByRole("region", { name: "So far on SaveAahar" });
    expect(await within(counters).findByText(impact.mealsDelivered.toLocaleString("en-IN"))).toBeInTheDocument();
    expect(within(counters).getByText("Meals delivered")).toBeInTheDocument();
    // The statement is split into word spans for the scroll fill; its text must stay exactly the FAO line.
    expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === en["landing.fao"])).toBeInTheDocument();
    expect(screen.getByText("Food and Agriculture Organization of the United Nations (FAO)")).toBeInTheDocument();
  });

  it("follows one donation through the three steps", async () => {
    renderApp(mockClient(), "/");
    const how = await screen.findByRole("region", { name: "How it works" });
    const steps = within(how).getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    const titles = steps.map((s) => within(s).getAllByRole("heading", { level: 3 }).map((h) => h.textContent));
    expect(titles).toEqual([
      ["Post it in a minute", "See food near you"],
      ["A volunteer claims it", "Claim and pick up"],
      ["See where it went", "Deliver and mark done"],
    ]);
    expect(within(steps[0]!).getByText("Waiting for pickup")).toBeInTheDocument();
    expect(within(steps[2]!).getByText("Delivered")).toBeInTheDocument();
  });

  it("shows real nearby listings once signed in", async () => {
    const client = await signedInAs("volunteer@demo.saveaahar.in");
    renderApp(client, "/");
    const panel = await screen.findByRole("complementary", { name: "Food near me" });
    expect(within(panel).queryByText("Sample")).not.toBeInTheDocument();
    const links = await within(panel).findAllByRole("link", { name: /plates/ });
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThanOrEqual(4);
    expect(links[0]).toHaveAttribute("href", expect.stringMatching(/^\/listings\//));
    expect(within(panel).getByRole("link", { name: "See all food near you" })).toHaveAttribute("href", "/near");
  });
});
