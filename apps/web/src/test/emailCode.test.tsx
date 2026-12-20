import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createMockClient, createMockStore } from "../api/mock";
import { DEMO_PASSWORD } from "../api/mockSeed";
import { mockClient, renderApp } from "./utils";

const CODE = "482913";
/** A mock that acts like a server with email set up. */
const withEmail = () => createMockClient({ store: createMockStore(), latencyMs: 0, emailCode: CODE });

async function joinAsDonor(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "Marriage hall" }));
  await user.type(screen.getByLabelText(/Name of your restaurant/), "Rose Garden Lawn");
  await user.type(screen.getByLabelText("Your name"), "Pooja Jain");
  await user.type(screen.getByLabelText("Email"), "pooja@example.com");
  await user.type(screen.getByLabelText("Password"), "a-long-password");
  await user.type(screen.getByLabelText("City"), "Aligarh");
  await user.click(screen.getByRole("button", { name: "Create my account" }));
}

describe("email code at sign-up", () => {
  it("asks a new account for the emailed code, then goes on to post food", async () => {
    const user = userEvent.setup();
    renderApp(withEmail(), "/signup?role=donor");
    await joinAsDonor(user);

    expect(await screen.findByRole("heading", { level: 1, name: "Check your email" })).toBeInTheDocument();
    expect(screen.getByText(/We sent a 6-digit code to pooja@example.com/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("6-digit code"), "12");
    await user.click(screen.getByRole("button", { name: "Confirm my email" }));
    expect(screen.getByText("Enter the 6-digit code from the email.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("6-digit code"));
    await user.type(screen.getByLabelText("6-digit code"), "111111");
    await user.click(screen.getByRole("button", { name: "Confirm my email" }));
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("6-digit code"));
    await user.type(screen.getByLabelText("6-digit code"), "482 913");
    await user.click(screen.getByRole("button", { name: "Confirm my email" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Post extra food" })).toBeInTheDocument();
  });

  it("sends a new code and then waits before allowing another", async () => {
    const user = userEvent.setup();
    renderApp(withEmail(), "/signup?role=donor");
    await joinAsDonor(user);
    await user.click(await screen.findByRole("button", { name: "Send a new code" }));
    expect(await screen.findByText("We sent a new code to pooja@example.com.")).toBeInTheDocument();
    expect(screen.getByText(/You can ask for a new code in 60 seconds/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send a new code" })).not.toBeInTheDocument();
  });

  it("lets someone with a wrong email sign out and start again", async () => {
    const user = userEvent.setup();
    renderApp(withEmail(), "/signup?role=donor");
    await joinAsDonor(user);
    await user.click(await screen.findByRole("button", { name: "Sign out and join again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Join SaveAahar" })).toBeInTheDocument();
  });

  it("doesn't ask existing accounts for a code", async () => {
    const user = userEvent.setup();
    renderApp(withEmail(), "/signin");
    await user.type(await screen.findByLabelText("Email"), "volunteer@demo.saveaahar.in");
    await user.type(screen.getByLabelText("Password"), DEMO_PASSWORD);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Food near me" })).toBeInTheDocument();
  });

  it("doesn't ask for a code when the server has no email", async () => {
    const user = userEvent.setup();
    renderApp(mockClient(), "/signup?role=donor");
    await joinAsDonor(user);
    expect(await screen.findByRole("heading", { level: 1, name: "Post extra food" })).toBeInTheDocument();
  });
});

describe("forgot password", () => {
  it("resets the password with an emailed code and signs in", async () => {
    const user = userEvent.setup();
    const client = withEmail();
    renderApp(client, "/signin");
    await user.type(await screen.findByLabelText("Email"), "volunteer@demo.saveaahar.in");
    await user.click(screen.getByRole("link", { name: "Forgot password?" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Reset your password" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("volunteer@demo.saveaahar.in");
    await user.click(screen.getByRole("button", { name: "Send me a code" }));

    expect(await screen.findByText(/a code is on its way/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("6-digit code"), CODE);
    await user.type(screen.getByLabelText("New password"), "fresh-password-1");
    await user.click(screen.getByRole("button", { name: "Set my new password" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Food near me" })).toBeInTheDocument();

    await client.auth.logout();
    await expect(client.auth.login({ email: "volunteer@demo.saveaahar.in", password: DEMO_PASSWORD })).rejects.toThrow();
    await expect(client.auth.login({ email: "volunteer@demo.saveaahar.in", password: "fresh-password-1" })).resolves.toBeTruthy();
  });

  it("says when reset by email isn't available", async () => {
    const user = userEvent.setup();
    renderApp(mockClient(), "/forgot-password");
    await user.type(await screen.findByLabelText("Email"), "volunteer@demo.saveaahar.in");
    await user.click(screen.getByRole("button", { name: "Send me a code" }));
    expect(await screen.findByText("Resetting a password by email isn't available yet.")).toBeInTheDocument();
  });
});
