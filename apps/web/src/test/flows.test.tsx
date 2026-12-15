import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createMockStore } from "../api/mock";
import { mockClient, renderApp, signedInAs } from "./utils";

describe("main screens render with sample data", () => {
  it.each([
    ["donor@demo.saveaahar.in", "/donations", "My donations"],
    ["volunteer@demo.saveaahar.in", "/pickups", "My pickups"],
    ["volunteer@demo.saveaahar.in", "/needs", "Who needs food"],
    ["ngo@demo.saveaahar.in", "/requests", "Our food requests"],
    ["donor@demo.saveaahar.in", "/notifications", "Notifications"],
    ["ngo@demo.saveaahar.in", "/profile", "My profile"],
  ])("%s sees %s", async (email, path, heading) => {
    renderApp(await signedInAs(email), path);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });

  it("shows the public impact page with the estimate label", async () => {
    renderApp(mockClient(), "/impact");
    expect(await screen.findByRole("heading", { level: 1, name: "Our impact" })).toBeInTheDocument();
    expect(await screen.findByText("Food saved is an estimate: 0.4 kg per plate.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Meals delivered in the last 30 days" })).toBeInTheDocument();
  });

  it("shows the unread count on the bell and clears it", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("donor@demo.saveaahar.in"), "/notifications");
    expect(await screen.findByRole("link", { name: "Notifications, 1 unread" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Mark all as read/ }));
    expect(await screen.findByRole("link", { name: "Notifications" })).toBeInTheDocument();
  });
});

describe("pickup to delivery", () => {
  it("marks picked up, then delivered, and the donor sees it", async () => {
    const store = createMockStore();
    const user = userEvent.setup();
    const { unmount } = renderApp(await signedInAs("volunteer@demo.saveaahar.in", store), "/listings/l_claimed");
    await user.click(await screen.findByRole("button", { name: /I've picked it up/ }));
    await user.click(await screen.findByRole("button", { name: /I've delivered it/ }));
    const servings = screen.getByLabelText("How many people got food?");
    await user.clear(servings);
    await user.type(servings, "35");
    await user.type(screen.getByLabelText(/Who did you give it to/), "Railway station night shelter");
    await user.click(screen.getByRole("button", { name: /Mark as delivered/ }));
    expect(await screen.findByText("Delivered! Thank you for feeding people today.")).toBeInTheDocument();
    expect(screen.getByText("Delivered: 35 plates to Railway station night shelter.")).toBeInTheDocument();
    unmount();

    renderApp(await signedInAs("donor@demo.saveaahar.in", store), "/donations");
    expect(await screen.findByText("Reached 35 people. Thank you!")).toBeInTheDocument();
  });

  it("lets a donor cancel food that nobody has claimed yet", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("hall@demo.saveaahar.in"), "/listings/l_hall");
    await user.click(await screen.findByRole("button", { name: "Cancel this post" }));
    await user.click(screen.getByRole("button", { name: "Yes, cancel it" }));
    expect(await screen.findByText("The donor cancelled this.")).toBeInTheDocument();
  });
});

describe("sign up", () => {
  it("shows zod errors inline and creates a donor account", async () => {
    const user = userEvent.setup();
    renderApp(mockClient(), "/signup?role=donor");
    await user.click(await screen.findByRole("button", { name: "Create my account" }));
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Please enter a valid email, like name@example.com.")).toBeInTheDocument();
    expect(screen.getByText("Please use at least 8 characters.")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Marriage hall" }));
    await user.type(screen.getByLabelText(/Name of your restaurant/), "Rose Garden Lawn");
    await user.type(screen.getByLabelText("Your name"), "Pooja Jain");
    await user.type(screen.getByLabelText("Email"), "pooja@example.com");
    await user.type(screen.getByLabelText("Password"), "a-long-password");
    await user.type(screen.getByLabelText("City"), "Aligarh");
    await user.click(screen.getByRole("button", { name: "Create my account" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Post extra food" })).toBeInTheDocument();
  });
});
