import { createContext, useContext, type ReactNode } from "react";
import type { SaveAaharClient } from "@saveaahar/shared";

const ApiContext = createContext<SaveAaharClient | null>(null);

export function ApiProvider({ client, children }: { client: SaveAaharClient; children: ReactNode }) {
  return <ApiContext.Provider value={client}>{children}</ApiContext.Provider>;
}

export function useApi(): SaveAaharClient {
  const c = useContext(ApiContext);
  if (!c) throw new Error("useApi must be used inside <ApiProvider>");
  return c;
}
