# SaveAahar design demos

Three home-page design directions made with the immersive 3D web design workflow (Dec 2026). They are standalone static pages, kept here so the app can switch to another look later (for example as a phase 2).

| Folder | Direction | Look |
|---|---|---|
| `c-city/` | **C · Live neighbourhood** (chosen, now in the app) | Dark graphite 3D city map; food pins rise and routes light up from donors to shelters; "Food near me" panel; Space Grotesk, IBM Plex, leaf accent |
| `a-tiffin/` | **A · Tiffin trail** | Night-to-dawn scroll story; a 3D steel tiffin carries a meal from a kitchen to a shelter; Newsreader serif, saffron accent |
| `b-terra/` | **B · Haath se haath** | Light, earthy paper look; a 3D terracotta bowl fills with rice as you scroll; Young Serif, riso halftone, clay accent |

Each folder has `index.html`, `style.css`, `main.js` and a `screenshots/` folder. All three share `vendor/` (three.js 0.181.2, GSAP 3.15.1 with ScrollTrigger and SplitText, Lenis 1.3.32), loaded locally with no CDN at runtime. Fonts come from Google Fonts. Counter numbers and listings in the demos are sample data and are labelled as such.

## Open a demo

```sh
cd design-demos
python3 -m http.server 8130
# then open http://localhost:8130/a-tiffin/ (or b-terra/, c-city/)
```

## Switching the app to another direction

The app's look lives in `apps/web/src/styles/tokens.css` (colours, type, spacing for day and night), the shared parts in `apps/web/src/components/Layout.tsx` and `styles/components.css`, and the home page in `apps/web/src/pages/Landing.tsx` with its 3D scene in `apps/web/src/components/`. To switch to A or B: take the demo's tokens (top of its `style.css`) into `tokens.css` for night and day, keep the old token names as aliases so every screen keeps working, then port the demo's home sections and 3D subject into the home page the same way C was ported (one lazy-loaded canvas, a still fallback for reduced motion and no WebGL, real impact counters from the API).

This folder is not part of the app build or the Docker images (see `.dockerignore`).
