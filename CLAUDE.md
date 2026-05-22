# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **bun** (see `bun.lock`).

- `bun dev` — Vite dev server with HMR
- `bun run build` — `tsc -b && vite build` (type-check then build to `dist/`)
- `bun lint` — ESLint over the repo
- `bun run preview` — preview the production build

There is no test runner configured.

## Architecture

Single-page editorial scrollytelling site ("FOLIO — A Slow Magazine") built on Vite + React 19 + TypeScript (SWC). Everything renders from `src/App.tsx`: `<Masthead />`, `<ScrollStory />`, `<IndexSection />`, `<Colophon />`. There is no router.

### The scroll engine (the only non-trivial part)

`src/components/ScrollStory.tsx` is the centerpiece and the file you'll touch most. It scrubs a 176-frame JPEG sequence onto a `<canvas>` as the user scrolls. Three pieces work together:

1. **Lenis smooth-scroll** (`src/lib/useLenis.ts`) is mounted once in `App` via `useLenis()`. It drives `ScrollTrigger.update` and runs on the GSAP ticker — do not also let GSAP run its own RAF for ScrollTrigger.
2. **GSAP ScrollTrigger** pins `.story__stage` for the duration of the `.story` container and reports `progress` (0→1) on every tick.
3. **A phase timeline** (`buildPhases()` in `ScrollStory.tsx`) maps that progress onto frame numbers. The timeline is **alternating rest/transition phases**: a "rest" phase holds a single frame while a chapter's editorial text is readable; a "transition" phase animates between two rest frames. Five chapters → 5 rests + 4 transitions = 9 phases, weighted `[3, 1.4, 3, 1.4, …]` so transitions get more scroll runway and feel slower.

Smoothness tricks already in place — preserve these when editing:

- `ScrollTrigger.scrub: 1.2` cushions the rendered progress behind the actual scroll.
- `smootherstep` (quintic) easing on transitions and on text fade.
- Sub-frame cross-fade: `render()` blends adjacent frames by the fractional part of the frame index, so motion isn't stepped.
- `sectionOpacity()` runs each panel's opacity off the same progress value (fade window `±0.05` around the rest range) — text and frame stay in lockstep.

### Frame assets

- Frames live in `public/frames/` and are named `ezgif-frame-001.jpg` … `ezgif-frame-176.jpg` (3-digit padding). `public/frames/README.md` describes a different pattern (`0001.jpg`, 4-digit, 150 frames) — that doc is **stale**; trust the actual filenames and the constants in `ScrollStory.tsx`.
- Constants live at the top of `ScrollStory.tsx`: `TOTAL_FRAMES = 176`, `FRAME_WIDTH = 1366`, `FRAME_HEIGHT = 768`, `FRAME_EXT = 'jpg'`. If you swap the frame set, update all four plus the filename builder `framePath()`.
- All frames are preloaded eagerly on mount via `new Image()`. A loading overlay reports progress; if more than half fail to load, the overlay swaps to a "no frames found" message.

### Editorial chapters

Chapters and their "rest" frame numbers are declared in the `CHAPTERS` array near the top of `ScrollStory.tsx`. Changing a chapter's `restFrame` or adding/removing a chapter requires also adjusting the `weights` array in `buildPhases()` and the matching `.story__spacer` divs at the bottom of the JSX — those invisible spacers define the actual scroll runway and must alternate rest/transition to match the phase count.

### Styling

- Dark editorial theme. Design tokens (paper/ink palette, fonts, gutter) live in `:root` in `src/index.css`. Fonts are Fraunces (serif), Bricolage Grotesque (sans), JetBrains Mono.
- Each component owns a sibling CSS file (`ScrollStory.css`, `Masthead.css`, etc.). No CSS modules, no Tailwind.

### TypeScript / ESLint

- TypeScript is split into `tsconfig.app.json` (app code) and `tsconfig.node.json` (Vite config). `tsconfig.json` is the project-references root.
- ESLint flat config in `eslint.config.js`: `@eslint/js` + `typescript-eslint` recommended + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` for Vite. `dist/` is globally ignored.
