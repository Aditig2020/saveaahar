import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useApi } from "../api/context";
import type { MockClient } from "../api/mock";
import { useAuth } from "../hooks/useAuth";
import { useI18n } from "../i18n";
import { navFor, roleHome } from "../navigation";
import { Icon } from "./Icon";
import { LangSwitch } from "./LangSwitch";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";

function Logo() {
  // Two hands holding a bowl with a heart: the SaveAahar mark.
  return (
    <svg
      className="logo-mark"
      viewBox="0 0 64 64"
      width="40"
      height="40"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M32 25 C24.8 20.6 23.4 14.8 27.2 13.2 C29.7 12.2 31.4 13.8 32 15.4 C32.6 13.8 34.3 12.2 36.8 13.2 C40.6 14.8 39.2 20.6 32 25 Z"
        fill="currentColor"
        strokeWidth="1.6"
      />
      <path d="M18 30.5 H46" />
      <path d="M20 30.5 C21.6 36.2 26 38.6 32 38.6 C38 38.6 42.4 36.2 44 30.5" />
      <path d="M29.6 57 C21 55 11.5 48 7.2 35.5 C6.4 32.6 10 31.2 11.6 33.8 C15.5 40.5 21.5 43.6 29.6 44.2" />
      <path d="M34.4 57 C43 55 52.5 48 56.8 35.5 C57.6 32.6 54 31.2 52.4 33.8 C48.5 40.5 42.5 43.6 34.4 44.2" />
    </svg>
  );
}

function Wordmark() {
  return (
    <span className="wordmark">
      <span className="wordmark-name">
        Save
        <span className="wordmark-a">
          A
          <svg className="wordmark-leaf" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M2.5 17.5 C2.5 9 8.5 2.5 17.5 2.5 C17.5 11 11 17.5 2.5 17.5 Z" fill="#E07B12" />
            <path d="M4.5 15.5 L13.5 6.5" stroke="#FFF9F0" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </span>
        ahar
      </span>
      <span className="wordmark-hi" lang="hi" aria-hidden="true">
        आहार
      </span>
    </span>
  );
}

function MockBanner() {
  const api = useApi() as Partial<MockClient>;
  const { t } = useI18n();
  if (!api.mock) return null;
  return (
    <div className="mock-banner" role="note">
      <span>{t("mock.banner")}</span>
      <button
        type="button"
        className="link-btn"
        onClick={() => {
          api.mock?.store.reset();
          window.location.reload();
        }}
      >
        {t("mock.reset")}
      </button>
    </div>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const items = navFor(user?.role ?? null);
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  const home = location.pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  const topMark = useRef<HTMLDivElement>(null);

  // The home page's header starts clear over the map and gets its backing once the page scrolls. A 24px marker at
  // the top of the page tells us when, so scrolling never reads layout (the smooth scroll fires one event a frame).
  useEffect(() => {
    if (!home) return;
    const mark = topMark.current;
    if (mark && typeof IntersectionObserver === "function") {
      const io = new IntersectionObserver(([e]) => setScrolled(e ? !e.isIntersecting : false));
      io.observe(mark);
      return () => io.disconnect();
    }
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [home]);

  // Move focus to the page on navigation so screen-reader and keyboard users start at the top.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [location.pathname]);

  return (
    <div className={user ? "app has-bottom-nav" : "app"} data-route={home ? "home" : undefined}>
      {home && <div ref={topMark} className="top-mark" aria-hidden="true" />}
      <a className="skip-link" href="#main">
        {t("common.skip")}
      </a>
      <MockBanner />
      <header className={home && scrolled ? "site-header is-scrolled" : "site-header"}>
        <div className="header-inner">
          <Link to={user ? roleHome(user.role) : "/"} className="brand" aria-label={t("header.home")}>
            <Logo />
            <Wordmark />
          </Link>
          <nav className="top-nav" aria-label={t("header.mainNav")}>
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} className="top-nav-link">
                {t(i.labelKey)}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <LangSwitch />
            {user ? (
              <>
                <NotificationBell />
                <NavLink to="/profile" className="icon-btn" aria-label={t("nav.profile")} title={t("nav.profile")}>
                  <Icon name="user" size={22} />
                </NavLink>
                <button
                  type="button"
                  className="icon-btn hide-mobile"
                  aria-label={t("auth.signOut")}
                  title={t("auth.signOut")}
                  onClick={async () => {
                    await logout();
                    navigate("/");
                  }}
                >
                  <Icon name="logout" size={22} />
                </button>
              </>
            ) : (
              <Link to="/signin" className="btn btn-small btn-outline">
                {t("auth.signIn")}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-row">
            <p className="footer-tag">
              <strong>SaveAahar</strong> · {t("footer.tagline")}
            </p>
            <p className="footer-links">
              <Link to="/impact">{t("nav.impact")}</Link>
              {!user && <Link to="/signup">{t("auth.join")}</Link>}
            </p>
          </div>
          {home && (
            <>
              <p className="footer-word" aria-hidden="true">
                <span className="footer-word-inner">SaveAahar</span>
              </p>
              <div className="footer-base mono">
                <span>© SaveAahar</span>
                <span className="footer-credits">{t("footer.credits")}</span>
              </div>
            </>
          )}
        </div>
      </footer>

      {user && (
        <nav className="bottom-nav" aria-label={t("header.quickNav")}>
          {items
            .filter((i) => i.roles !== "all")
            .slice(0, 3)
            .map((i) => (
              <NavLink key={i.to} to={i.to} className="bottom-nav-link">
                <Icon name={i.icon} size={22} />
                <span>{t(i.labelKey)}</span>
              </NavLink>
            ))}
          <NavLink to="/profile" className="bottom-nav-link">
            <Icon name="user" size={22} />
            <span>{t("nav.profile")}</span>
          </NavLink>
        </nav>
      )}
    </div>
  );
}
