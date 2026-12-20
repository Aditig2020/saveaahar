import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, HashRouter, Route, Routes } from "react-router";
import type { SaveAaharClient } from "@saveaahar/shared";
import { ApiProvider } from "./api/context";
import { Skeleton } from "./components/Feedback";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { AuthProvider } from "./hooks/useAuth";
import { NotificationsProvider } from "./hooks/useNotifications";
import { I18nProvider } from "./i18n";
import { ForgotPassword, SignIn, SignUp, VerifyEmail } from "./pages/Auth";
import { NotFound } from "./pages/NotFound";
import { useAutoReveal } from "./hooks/useReveal";
import { loadLanding } from "./lib/loadLanding";

const Landing = lazy(loadLanding);
const PostFood = lazy(() => import("./pages/PostFood"));
const MyDonations = lazy(() => import("./pages/MyDonations"));
const ListingDetail = lazy(() => import("./pages/ListingDetail"));
const FoodNearMe = lazy(() => import("./pages/FoodNearMe"));
const MyPickups = lazy(() => import("./pages/MyPickups"));
const NgoRequests = lazy(() => import("./pages/NgoRequests"));
const NeedsNearby = lazy(() => import("./pages/NeedsNearby"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const Impact = lazy(() => import("./pages/Impact"));

export function Providers({ client, children }: { client: SaveAaharClient; children: ReactNode }) {
  return (
    <ApiProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <NotificationsProvider>{children}</NotificationsProvider>
        </AuthProvider>
      </I18nProvider>
    </ApiProvider>
  );
}

const fallback = (
  <div className="page">
    <Skeleton lines={4} />
  </div>
);

export function AppRoutes() {
  useAutoReveal();
  return (
    <Suspense fallback={fallback}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="signin" element={<SignIn />} />
          <Route path="signup" element={<SignUp />} />
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="impact" element={<Impact />} />

          <Route path="donate/new" element={<RequireAuth roles={["donor"]}><PostFood /></RequireAuth>} />
          <Route path="donations" element={<RequireAuth roles={["donor"]}><MyDonations /></RequireAuth>} />
          <Route path="listings/:id" element={<RequireAuth><ListingDetail /></RequireAuth>} />

          <Route path="near" element={<RequireAuth roles={["volunteer", "ngo"]}><FoodNearMe /></RequireAuth>} />
          <Route path="pickups" element={<RequireAuth roles={["volunteer", "ngo"]}><MyPickups /></RequireAuth>} />
          <Route path="needs" element={<RequireAuth roles={["volunteer", "ngo"]}><NeedsNearby /></RequireAuth>} />
          <Route path="requests" element={<RequireAuth roles={["ngo"]}><NgoRequests /></RequireAuth>} />

          <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="admin" element={<RequireAuth roles={["admin"]}><Admin /></RequireAuth>} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

// A static preview (VITE_PREVIEW=1) can't serve every path, so it keeps the route in the URL hash.
const Router = import.meta.env.VITE_PREVIEW === "1" ? HashRouter : BrowserRouter;

export function App({ client }: { client: SaveAaharClient }) {
  return (
    <Providers client={client}>
      <Router>
        <AppRoutes />
      </Router>
    </Providers>
  );
}
