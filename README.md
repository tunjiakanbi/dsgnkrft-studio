# dsgnkrft Studio

An apparel mockup customizer for the dsgnkrft print-on-demand shop. Pick a fabric colorway, place preset or uploaded artwork inside a 12" × 16" DTG safe-print area, check print readiness at 300 DPI, save designs, and send print specs to a production queue. It runs on a small API backed by Neon Postgres and Vercel Blob.

**Live:** [dsgnkrft-studio.vercel.app](https://dsgnkrft-studio.vercel.app)

![dsgnkrft Studio workspace: a vintage-black tee with the DSGN KRFT crest inside the dashed 12 × 16 in print area, preset graphics on the left and color, placement and print-spec controls on the right](docs/screenshot.png)

| Mockup Preview | Back print on Terracotta |
| --- | --- |
| ![Mockup Preview modal showing a Forest Olive tee with the DSGN KRFT crest, print-ready status, garment details and Export Print Spec button](docs/screenshot-preview.png) | ![Back view of a Terracotta tee with the Studio 2026 arch graphic inside the print area, inspector showing DTG upper back print specs](docs/screenshot-back-terracotta.png) |

| Mobile (Color, Placement, Preview) | Tablet |
| --- | --- |
| ![Three mobile screens: the editor with the Color tab open, the editor with the Placement tab's sliders, and the full-screen Mockup Preview](docs/screenshot-mobile.png) | ![Tablet editor: the tee on top with the Front/Back toggle, Artwork and Color/Placement columns below, and a Print Specs strip with Export](docs/screenshot-tablet.png) |

This is the code half of the **dsgnkrft Studio — Design System & Prototype** Figma file. The Figma variables, components and screens map one-to-one to the tokens and components here.

## Stack

- **Frontend:** [Vite](https://vite.dev) + React 19 + TypeScript (strict), [Tailwind CSS v4](https://tailwindcss.com) with design tokens in `@theme`, [lucide-react](https://lucide.dev) icons, [Inter](https://rsms.me/inter/)
- **API:** one Vercel function (`api/index.ts`) written as `Request → Response`, so the same code runs on Vercel, in the Vite dev server and in the browser
- **Data:** [Neon](https://neon.tech) Postgres through `@neondatabase/serverless`
- **Files:** [Vercel Blob](https://vercel.com/docs/storage/vercel-blob) with direct browser uploads
- **Quality:** [Vitest](https://vitest.dev) with [PGlite](https://pglite.dev) (real Postgres in-process), [oxlint](https://oxc.rs)

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173 (app + API)
npm run test:run   # API tests against the memory store and Postgres (PGlite)
npm run lint
npm run build      # type-check app, API and config, then build to dist/
npm run preview    # serve the production build with the API
```

No setup is needed locally: without a database or Blob token, the API keeps each visitor's sandbox and uploaded files in memory. To use real services, copy `.env.example` to `.env.local` and fill in `DATABASE_URL` and/or `BLOB_READ_WRITE_TOKEN`.

## Deploying to Vercel

1. Import the repository in Vercel. The Vite preset is detected; no build settings are needed.
2. In the project's **Storage** tab, choose **Create Database → Neon** (the free plan is enough):
   - Create a **new** database for this project rather than connecting one another app uses. Table names such as `sessions` would clash.
   - Under **Custom Prefix**, enter `DATABASE`, so the connection string arrives as `DATABASE_URL`.
   - Optional add-ons such as Managed Better Auth aren't used and can stay off.
3. In the same tab, create a **Blob** store:
   - Choose **Public** access. Uploaded artwork is shown by its Blob URL; each URL has a random suffix and nothing lists them.
   - Tick **Add a read-write token env var**, which sets `BLOB_READ_WRITE_TOKEN`.
4. Redeploy. On first use the API creates its tables and seeds the catalog. `GET /api/health` shows which stores are active:

```json
{ "ok": true, "store": "postgres", "files": "vercel-blob" }
```

If either service is missing, that part falls back to memory, which works but resets now and then on Vercel. Neon's free tier pauses an idle database, so the first request after a quiet spell can take a second longer.

## Features

- **Responsive layouts** matching page 04 of the Figma file: on mobile (under 768px), a bottom sheet with Color, Artwork, Placement and Specs tabs and a full-screen preview; on tablet (768–1023px), the stage on top with a two-column control panel; on desktop (1024px and up), three columns.
- **Per-visitor sandbox:** each visitor gets a random ID in an HttpOnly cookie and only sees their own data, with no sign-in. New sandboxes start with two sample designs and one print job. A visitor's designs, print jobs and uploaded files are deleted after 14 days without a visit (each visit restarts the clock); the app, catalog and database are unaffected, and a returning visitor simply gets a fresh sandbox. This keeps the free Neon and Blob tiers from filling up with abandoned data.
- **My Designs:** save, open, rename, duplicate and delete designs. The header shows the design name and whether it has unsaved changes.
- **Print queue:** Export Print Spec downloads the JSON and records a job. The server builds the spec from the saved design and the real pixel size of each upload. Jobs move Draft → Ready → Sent to print, and a job with print problems can't be marked ready.
- **Uploads to Vercel Blob:** PNG and SVG up to 50 MB go straight from the browser to Blob storage, with progress. The API then checks the file's real type and dimensions by reading its first bytes rather than trusting the file name.
- **Catalog from the database:** garments, colorways and presets are served by `GET /api/catalog`. New rows show up in the app without a code change.
- **Five fabric colorways** with a 180 ms fill transition, matching the Smart Animate in the Figma prototype. **Front / Back** sides each have their own artwork and placement.
- **Placement controls:** scale 50–125%, horizontal offset ±30 mm, vertical offset −30 to +35 mm, plus Center X / Center Y snapping.
- **Live print readiness:** effective DPI and a safe-area check, shown in the header and the Print Specs card.
- **Works without its API:** if `/api` can't be reached (for example on a static host), the app runs the same API in the browser for that visit.

## API

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/health` | Which store and file store are in use |
| GET | `/api/catalog` | Garments, colorways and preset graphics |
| GET, POST | `/api/designs` | List or save designs |
| GET, PATCH, DELETE | `/api/designs/:id` | Read, rename (`{ name }`) or update, delete |
| POST | `/api/designs/:id/duplicate` | Copy a design |
| GET, POST | `/api/print-jobs` | List the queue, or add a job from `{ designId }` or `{ design }` |
| PATCH, DELETE | `/api/print-jobs/:id` | Change status (`draft`, `ready`, `sent`), delete |
| POST | `/api/uploads/token` | Vercel Blob client-upload token |
| POST | `/api/uploads` | Record a Blob upload (`{ url, fileName }`), or the raw file locally |
| GET | `/api/uploads/:id/file` | A locally stored file |
| POST | `/api/reset` | Start the sandbox again |

Bodies are validated on the server (colorways and presets against the catalog, placement against its limits, uploads against the visitor's own files). JSON routes require `application/json`, which also blocks cross-site form posts. Each sandbox holds up to 30 designs, 40 uploads and 60 print jobs.

## Project structure

```
api/index.ts                 # The Vercel function; also issues Blob upload tokens
server/
├── router.ts                # Routes, cookies, validation errors → HTTP status
├── service.ts               # Rules: sandboxes, designs, print jobs, uploads, limits
├── files.ts                 # Vercel Blob and memory file stores, PNG/SVG size reader
├── store/                   # Store interface, Postgres (Neon) and memory versions
└── *.test.ts                # API tests, run against both stores
shared/                      # Used by the app and the API
├── types.ts                 # Domain and API types
├── catalog.ts               # Starting catalog, print-area constants, upload rules
├── printMath.ts             # DPI + safe-area checks, print-spec builder
└── validate.ts              # Request body validation
db/schema.sql                # The schema, for reading or running by hand
src/
├── api/client.ts            # Fetch wrapper, Blob uploads, offline fallback
├── hooks/useStudio.ts       # All editor and saved-data state
├── hooks/useBreakpoint.ts   # mobile < 768px ≤ tablet < 1024px ≤ desktop
└── components/studio/
    ├── layouts.tsx          # Desktop, Tablet and Mobile workspaces
    ├── panels.tsx           # Upload, presets, colors, placement, specs, save, export
    ├── DesignLibrary.tsx    # My Designs and Print queue drawer
    ├── GarmentCanvas.tsx    # Tee silhouette + 12" × 16" print zone
    ├── MockupPreviewModal.tsx
    ├── Toasts.tsx
    └── controls.tsx         # Button, StatusPill, RadioGroup, SliderRow
```

## Design tokens

All 18 Figma variables in the **Studio Tokens** collection are defined in `src/index.css` under `@theme static`. The slashes in Figma names become dashes, so `colors/bg/canvas` is `--color-bg-canvas` and you use it as `bg-bg-canvas`. Garment colors are `--color-garment-*` and are read as CSS variables by the canvas and swatches, falling back to the catalog's hex value for colorways added in the database.

| Figma variable | Tailwind utility example |
| --- | --- |
| `colors/bg/canvas` | `bg-bg-canvas` |
| `colors/border/hairline` | `border-border-hairline` |
| `colors/guide/print-area` | `border-guide-print-area` |
| `colors/text/secondary` | `text-text-secondary` |
| `colors/accent/primary` | `bg-accent-primary` |
| `garment/forest-olive` | `var(--color-garment-forest-olive)` |

## How print readiness is calculated

- The print area is 12" × 16" (3600 × 4800 px at 300 DPI).
- At 100% scale, artwork fills an 8" square box, fitted to the artwork's aspect ratio.
- **Effective DPI** is the artwork's pixel width divided by its printed width in inches. Presets and SVG uploads are vector, so they always count as 300 DPI.
- Status: **Outside safe area** if the artwork crosses the print-area edge, otherwise **Low DPI** below 300, otherwise **300 DPI Ready**.
- The browser shows this live; the API recalculates it for every print job using the dimensions it read from the uploaded file.

## Accessibility (target: WCAG 2.2 AA)

- The mobile control sheet uses the ARIA tabs pattern (arrow keys, Home and End), and slider thumbs grow to 22px with a 44px hit area on touch screens.
- Swatches and the Front/Back toggle are ARIA radio groups with arrow-key, Home and End navigation.
- Sliders have visible labels and `aria-valuetext`, for example "+12 mm".
- The upload input stays keyboard-focusable, and errors are announced with `role="alert"`.
- Mockup Preview and My Designs use `<dialog>`: focus is trapped, Escape closes them, and focus returns to the trigger afterwards. My Designs uses the ARIA tabs pattern too.
- Save, export and queue results are announced through toast live regions (errors as alerts); deletes ask for confirmation in place.
- Visible focus rings use `guide/print-area`. Transitions respect `prefers-reduced-motion`.
- **Token contrast:** `text/muted` (#9CA3AF), `status/success` (#059669) and `status/warning` (#D97706) are below 4.5:1 on white for small text. The UI uses them only for borders, icons and tints. Status labels and small labels use `text/primary` or `text/secondary`. If you want muted text that passes, consider darkening `text/muted` to around #6B7280 in Figma and here.

## Roadmap

- Micro-interactions with Motion (planned next)
- Drag to position artwork directly on the canvas
- More garment silhouettes (hoodie, long sleeve)
- Export a print-ready PNG alongside the JSON spec
