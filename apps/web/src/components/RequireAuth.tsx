import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import type { Role } from "@saveaahar/shared";
import { useAuth } from "../hooks/useAuth";
import { roleHome } from "../navigation";
import { Skeleton } from "./Feedback";

/** Signed-out visitors go to sign-in (and come back after); other roles go to their own home. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading, needsEmailCode } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page"><Skeleton lines={4} /></div>;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }
  if (needsEmailCode) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/verify-email?next=${next}`} replace />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return <>{children}</>;
}
