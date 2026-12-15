import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Notification } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { useAuth } from "./useAuth";
import { useQuery } from "./useQuery";

interface NotificationsValue {
  notifications: Notification[];
  unread: number;
  loading: boolean;
  error: unknown;
  reload: () => Promise<void>;
  markAllRead: () => Promise<void>;
}

const Ctx = createContext<NotificationsValue | null>(null);

/** Polls the signed-in person's notifications once a minute, shared by the bell and the page. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const { user } = useAuth();
  const q = useQuery(() => api.me.notifications(), user?.id ?? "none", { enabled: Boolean(user), pollMs: 60_000 });
  const { reload } = q;
  const markAllRead = useCallback(async () => {
    await api.me.markNotificationsRead();
    await reload(true);
  }, [api, reload]);
  const value = useMemo<NotificationsValue>(
    () => ({
      notifications: user ? (q.data?.notifications ?? []) : [],
      unread: user ? (q.data?.unread ?? 0) : 0,
      loading: q.loading,
      error: q.error,
      reload: () => reload(true),
      markAllRead,
    }),
    [user, q.data, q.loading, q.error, reload, markAllRead],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): NotificationsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return v;
}
