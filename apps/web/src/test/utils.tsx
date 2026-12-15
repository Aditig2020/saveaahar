import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppRoutes, Providers } from "../App";
import { createMockClient, createMockStore, type MockClient, type MockStore } from "../api/mock";
import { DEMO_PASSWORD } from "../api/mockSeed";

export function mockClient(store?: MockStore): MockClient {
  return createMockClient({ store: store ?? createMockStore(), latencyMs: 0 });
}

export async function signedInAs(email: string, store?: MockStore): Promise<MockClient> {
  const c = mockClient(store);
  await c.auth.login({ email, password: DEMO_PASSWORD });
  return c;
}

export function renderApp(client: MockClient, path = "/") {
  return render(
    <Providers client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </Providers>,
  );
}
