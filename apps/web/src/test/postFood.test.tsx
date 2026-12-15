import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp, signedInAs } from "./utils";

async function fillStepOne(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("What food is it?"), "Veg pulao and raita");
  await user.type(screen.getByLabelText("How many people can it feed?"), "30");
}

describe("post food wizard", () => {
  it("checks step 1 inline before moving on", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("donor@demo.saveaahar.in"), "/donate/new");
    await user.click(await screen.findByRole("button", { name: /Next/ }));
    expect(screen.getByRole("heading", { name: /Step 1 of 3/ })).toBeInTheDocument();
    expect(screen.getByLabelText("What food is it?")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Please use at least 3 characters.")).toBeInTheDocument();
  });

  it("blocks cooked food until every safety check is ticked", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("donor@demo.saveaahar.in"), "/donate/new");
    await fillStepOne(user); // "Cooked food" is the default type
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(await screen.findByRole("heading", { name: /Step 2 of 3: Safety check/ })).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /Kept covered/ }));
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("For cooked food, please tick all four checks.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Step 2 of 3/ })).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /safe temperature/ }));
    await user.click(screen.getByRole("checkbox", { name: /No sign of spoilage/ }));
    await user.click(screen.getByRole("checkbox", { name: /Clean containers/ }));
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(await screen.findByRole("heading", { name: /Step 3 of 3: Where and when/ })).toBeInTheDocument();
  });

  it("lets packaged food continue without the cooked-food checks", async () => {
    const user = userEvent.setup();
    renderApp(await signedInAs("donor@demo.saveaahar.in"), "/donate/new");
    await fillStepOne(user);
    await user.click(screen.getByRole("radio", { name: "Packaged" }));
    await user.click(screen.getByRole("button", { name: /Next/ }));
    await user.click(await screen.findByRole("button", { name: /Next/ }));
    expect(await screen.findByRole("heading", { name: /Step 3 of 3/ })).toBeInTheDocument();
  });
});
