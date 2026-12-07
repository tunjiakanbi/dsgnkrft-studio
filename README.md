# dsgnkrft Studio

An apparel mockup customizer for the dsgnkrft print-on-demand shop. Pick a fabric colorway, place preset or uploaded artwork inside a 12" × 16" DTG safe-print area, check print readiness at 300 DPI, preview a clean mockup, and export a JSON print spec.

![dsgnkrft Studio workspace: a vintage-black tee with the DSGN KRFT crest inside the dashed 12 × 16 in print area, preset graphics on the left and color, placement and print-spec controls on the right](docs/screenshot.png)

| Mockup Preview | Back print on Terracotta |
| --- | --- |
| ![Mockup Preview modal showing a Forest Olive tee with the DSGN KRFT crest, print-ready status, garment details and Export Print Spec button](docs/screenshot-preview.png) | ![Back view of a Terracotta tee with the Studio 2026 arch graphic inside the print area, inspector showing DTG upper back print specs](docs/screenshot-back-terracotta.png) |

This is the code half of the **dsgnkrft Studio — Design System & Prototype** Figma file. The Figma variables, components and screens map one-to-one to the tokens and components here.

## Stack

- [Vite](https://vite.dev) + React 19 + TypeScript (strict)
- [Tailwind CSS v4](https://tailwindcss.com) with design tokens in `@theme`
- [lucide-react](https://lucide.dev) icons, [Inter](https://rsms.me/inter/) via `@fontsource-variable/inter`
- [oxlint](https://oxc.rs) for linting

| Mobile (Color, Placement, Preview) | Tablet |
| --- | --- |
| ![Three mobile screens: the editor with the Color tab open, the editor with the Placement tab's sliders, and the full-screen Mockup Preview](docs/screenshot-mobile.png) | ![Tablet editor: the tee on top with the Front/Back toggle, Artwork and Color/Placement columns below, and a Print Specs strip with Export](docs/screenshot-tablet.png) |

## Getting started

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build to dist/
npm run preview   # serve the production build
npm run lint
```

## Features

- **Responsive layouts** matching page 04 of the Figma file: on mobile (under 768px), a bottom sheet with Color, Artwork, Placement and Specs tabs and a full-screen preview; on tablet (768–1023px), the stage on top with a two-column control panel; on desktop (1024px and up), three columns.
- **Five fabric colorways** with a 180 ms fill transition, matching the Smart Animate in the Figma prototype.
- **Front / Back** sides, each with its own artwork and placement.
- **Four vector presets** (crest, arch, geometric stamp, monogram). Ink switches between light and dark to suit the fabric.
- **PNG / SVG upload** by click or drag and drop, capped at 50 MB and kept in memory as an object URL.
- **Placement controls**: scale 50–125%, horizontal offset ±30 mm, vertical offset −30 to +35 mm, plus Center X / Center Y snapping.
- **Live print readiness**: effective DPI for raster uploads and a safe-area check, shown in the header and the Print Specs card.
- **Mockup Preview** modal: a render without guides, built on the native `<dialog>` element.
- **Export Print Spec**: downloads `dsgnkrft-print-spec-<colorway>-<date>.json` covering both sides.

## Project structure

```
src/
├── index.css                      # Tailwind import + @theme Studio Tokens + slider styles
├── App.tsx                        # Picks the layout for the current breakpoint
├── types/studio.ts                # GarmentColorId, PresetArtwork, PlacementState, …
├── data/studioPresets.ts          # Colorways, presets, print-area constants
├── hooks/
│   ├── useStudio.ts               # All customizer state, shared by every layout
│   ├── useBreakpoint.ts           # mobile < 768px ≤ tablet < 1024px ≤ desktop
│   └── useSpecRows.ts             # Print Specs rows
├── lib/
│   ├── printMath.ts               # DPI + safe-area checks, print-spec JSON
│   └── artworkInks.ts             # Ink/accent colors per fabric
└── components/studio/
    ├── layouts.tsx                # Desktop, Tablet and Mobile workspaces
    ├── panels.tsx                 # Upload, presets, colors, placement, specs, export
    ├── GarmentCanvas.tsx          # Tee silhouette + 12" × 16" print zone
    ├── ArtworkGraphic.tsx         # Preset SVGs / uploaded image
    ├── MockupPreviewModal.tsx     # Preview dialog (full-screen sheet on mobile)
    └── controls.tsx               # Button, StatusPill, RadioGroup, SliderRow
```

## Design tokens

All 18 Figma variables in the **Studio Tokens** collection are defined in `src/index.css` under `@theme static`. The slashes in Figma names become dashes, so `colors/bg/canvas` is `--color-bg-canvas` and you use it as `bg-bg-canvas`. Garment colors are `--color-garment-*` and are read as CSS variables by the canvas and swatches.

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

## Accessibility (target: WCAG 2.2 AA)

- The mobile control sheet uses the ARIA tabs pattern (arrow keys, Home and End), and slider thumbs grow to 22px with a 44px hit area on touch screens.
- Swatches and the Front/Back toggle are ARIA radio groups with arrow-key, Home and End navigation.
- Sliders have visible labels and `aria-valuetext`, for example "+12 mm".
- The upload input stays keyboard-focusable, and errors are announced with `role="alert"`.
- The modal uses `<dialog>`: focus is trapped, Escape closes it, and focus returns to the trigger afterwards.
- Visible focus rings use `guide/print-area`. Transitions respect `prefers-reduced-motion`.
- **Token contrast:** `text/muted` (#9CA3AF), `status/success` (#059669) and `status/warning` (#D97706) are below 4.5:1 on white for small text. The UI uses them only for borders, icons and tints. Status labels and small labels use `text/primary` or `text/secondary`. If you want muted text that passes, consider darkening `text/muted` to around #6B7280 in Figma and here.

## Roadmap

- Drag to position artwork directly on the canvas
- Persist designs in `localStorage`
- More garment silhouettes (hoodie, long sleeve)
- Export a print-ready PNG alongside the JSON spec
