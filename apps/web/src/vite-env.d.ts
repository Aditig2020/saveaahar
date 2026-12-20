/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** "1" runs the app against the in-browser mock API. */
  readonly VITE_MOCK?: string;
  /** API origin, e.g. https://api.example.org. Empty means same origin. */
  readonly VITE_API_URL?: string;
  /** "1" builds a static preview: hash routing and no service worker. */
  readonly VITE_PREVIEW?: string;
  /** With VITE_MOCK=1: the mock asks new accounts for this emailed code, like a server with email set up. */
  readonly VITE_MOCK_EMAIL_CODE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
