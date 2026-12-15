import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NAV_ITEMS, navFor, roleHome } from "../navigation";
import { mockClient, renderApp, signedInAs } from "./utils";

describe("role-based routing", () => {
  it("sends signed-out visitors to sign in", async () => {
    renderApp(mockClient(), "/donations");
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back" })).toBeInTheDocument();
  });

  it("keeps a volunteer out of the donor wizard and sends them to food near them", async () => {
    renderApp(await signedInAs("volunteer@demo.saveaahar.in"), "/donate/new");
    expect(await screen.findByRole("heading", { level: 1, name: "Food near me" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Post extra food", level: 1 })).not.toBeInTheDocument();
  });

  it("keeps a donor out of the admin page", async () => {
    renderApp(await signedInAs("donor@demo.saveaahar.in"), "/admin");
    expect(await screen.findByRole("heading", { level: 1, name: "My donations" })).toBeInTheDocument();
  });

  it("shows NGO requests only to NGOs", async () => {
    renderApp(await signedInAs("volunteer@demo.saveaahar.in"), "/requests");
    expect(await screen.findByRole("heading", { level: 1, name: "Food near me" })).toBeInTheDocument();
  });

  it("lets an admin see pending verifications", async () => {
    renderApp(await signedInAs("admin@demo.saveaahar.in"), "/admin");
    expect(await screen.findByRole("heading", { level: 1, name: "Verify organisations" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Aasra Night Shelter" })).toBeInTheDocument();
  });

  it("shows a friendly 404", async () => {
    renderApp(mockClient(), "/no-such-page");
    expect(await screen.findByRole("heading", { name: "We couldn't find this page" })).toBeInTheDocument();
  });

  it("builds navigation per role, with every role landing somewhere it may go", () => {
    expect(navFor("donor").map((i) => i.to)).toEqual(["/donate/new", "/donations", "/impact"]);
    expect(navFor("volunteer").map((i) => i.to)).toContain("/near");
    expect(navFor("ngo").map((i) => i.to)).toContain("/requests");
    expect(navFor(null).map((i) => i.to)).toEqual(["/impact"]);
    expect(NAV_ITEMS.some((i) => i.to === "/rewards")).toBe(false); // reserved, not built
    for (const role of ["donor", "volunteer", "ngo", "admin"] as const) {
      const home = roleHome(role);
      expect(navFor(role).some((i) => i.to === home)).toBe(true);
    }
  });
});
