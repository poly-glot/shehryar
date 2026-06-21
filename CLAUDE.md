# CLAUDE.md — Shehryar portfolio

Single-page parallax portfolio for "Shehryar" (full-stack developer). The marketing site is a dependency-free static
page in `src/`. A small PHP chat backend (`src/chatapp/`) and infra (Docker / Firebase / Cloud Run) share the repo.
Production: **shehryar.dev** (Firebase Hosting site `shehryar` → Cloud Run `shehryar-api`, europe-west2).

## The site (`src/`)

Rebuilt on branch `feature/new-site` from the design-tool export `sample/Shehryar Parallax.dc.html`. That export's
runtime — `x-dc` / `DCLogic`, React, `support.js`, and the `<image-slot>` web component in `image-slot.js` — was
intentionally **dropped**. The live site is hand-written and framework-free.

- `index.html` — semantic markup: one `<h1>` (home), `<h2>` per section, landmarks (`nav` / `main` / `section` /
  `article` / `figure` / `footer`), decorative blocks `aria-hidden`, skip link to a focusable `<main tabindex="-1">`.
- `style.css` — all styling. `reset.css` is a separate reused modern reset; load order is reset → style.
- `site.js` — vanilla parallax / reveal / nav-ink / contact-glow, loaded `defer`.
- `images/` — `tools_{frontend,mobile,api}.svg` are the Showcase deck poster cards (descriptive `alt`); `tool_logos/*.svg`
  are the eight stack logos in the Collections grid; `videos/{itg,amarin,fullstack2_promo}.mp4` (+ matching `*-poster.jpg`)
  are the project browser shots and the featured card. `work-01/02.webp` and `api/backend/frontend.png` are now unused.

### Sections

Eight full-viewport screens, in order: Home (`#top`), Showcase, Collections, Statement / Approach, Project 01 (`#work`,
itg — magenta `#db1c97`), Project 02 (amarin — navy `#1c355e`), About (`#about`), Contact (`#contact`).

### Scroll snap — hard + full

`html { scroll-snap-type: y mandatory }`. Every `.screen` is `min-height: 100vh; min-height: 100dvh` with
`scroll-snap-align: start; scroll-snap-stop: always`. On a normal viewport each section is exactly one screen;
`min-height` (**not** a fixed `height`) lets a section grow and the page scroll instead of clipping content at 320px /
400% zoom — a WCAG 1.4.10 requirement (see Accessibility). The scroll container is the document root — no nested
scroller. Use `dvh` (not `svh`) so each section fills the snapport on mobile.

### Parallax / motion (`site.js`)

Elements opt in through `data-*` attributes, parsed once into a cached layer list. A single idle-gated
`requestAnimationFrame` loop reads every section rect, then writes transforms — reads and writes are batched, and only
`transform` / `opacity` are touched (compositor-friendly).

- `data-speed` — parallax translate (× viewport × 1.2 intensity).
- `data-depth` — scale down + fade as the section leaves centre.
- `data-base` — base transform prepended to the computed one (e.g. `rotate(...)`, `translateX(-50%)`).
- `data-enter` — card descends from above the screen as the section enters (Collections grid).
- `data-float` + `data-phase` — continuous ambient drift (home collage frames).
- `data-reveal` — fade / translate-up on first view via `IntersectionObserver`. JS sets the hidden state inline, so a
  no-JS visitor still sees everything.
- `data-nav-ink="dark"` — marks a section with a **light** background; nav text flips to dark while that section is
  under the nav line.

The loop runs only while scrolling, or while Home or Contact is in view; a `scrollend` listener guarantees a final
settle frame so snap can't strand a section mid-transform.

Background `<video>`s (project browser shots + featured card) are muted / looping / `playsinline` with **no `autoplay`
attribute** — `setupVideos` plays each only while its slide is ≥50% in view and pauses it otherwise. `prefers-reduced-motion`
shows everything statically, disables snap, and suppresses video autoplay (the `*-poster.jpg` shows instead). Everyone
else can pause the videos + looping animations with the nav toggle (see Accessibility).

### Typography & gradient text

Poppins, weights `500;600;900` only (trimmed for speed); body default is `500`. Sizing is fluid `clamp()`; the only
width media queries are a few small-screen overrides (`max-width: 480/600/420px`) for reflow and spacing. The animated
gradient-on-text is the shared `.gradient-text` utility (`background-clip: text` + transparent fill + `background-size:
200%` + `@keyframes textGradient`); set its colours with `background-image` (not the `background` shorthand) so they keep
`background-size`. It only renders legibly on a light background, so `.about .gradient-text` is a warm orange/amber on
white; on the orange Statement the highlight is **solid white** instead (a gradient can't stay ≥3:1 on orange — see
Accessibility).

### Accessibility (WCAG 2.1 AA)

Verified AA — axe-core reports zero violations and every text/background pair is checked against the WCAG maths.

- **Contrast on the brand orange** `#E2731B`: it only clears AA with **dark** text (≈6:1); white passes for *large*
  headings (3.13 ≥ 3.0) but fails small copy. So small copy on orange (Showcase lead, featured card body) is dark
  `#1a0d07`, and the Statement highlight is **solid white**. itg note = white on magenta `#db1c97` (4.54); amarin = white
  on navy `#1c355e` (12:1).
- **Focus**: `a/button:focus-visible` draw a `currentColor` outline + offset, so the ring auto-contrasts on every
  section; the skip link is dark on focus.
- **Reflow (1.4.10)**: `.screen` uses `min-height` (above), and the project sections drop their absolute top/bottom
  intros to **stack in normal flow at `≤600px`** (desktop keeps the absolute composition), so nothing clips or overlaps
  at 320px / 400% zoom.
- **Pause/Stop/Hide (2.2.2)**: the nav play/pause button (`.nav__motion`, an icon switched by `aria-pressed`) pauses
  every `<video>` and toggles `.motion-off` (`animation-play-state: paused`); the nav is tightened at `≤420px` so it
  stays reachable. Hidden under `prefers-reduced-motion`.
- **AAA is not met**: large orange headings are ~3.1:1 (AAA-large needs 4.5).

When changing colours, re-check contrast and re-run axe (inject `axe.min.js` via the CDP browser **with reduced-motion
emulated**, so `data-reveal` text is at final opacity — otherwise axe samples mid-fade and reports false contrast fails).

## Conventions

Global rules in `~/.claude/CLAUDE.md` apply: **no code comments anywhere** (HTML/CSS/JS), CSS declarations ordered
alphabetically by lead property (related props may cluster on one line), clean-code (no dead code, intent-revealing
names, early-exit, hoisted invariants), and no duplication — a style/effect used twice becomes a shared class. The one
remaining empty decorative area (the About portrait) renders as a neutral `.slot` placeholder surface.

## Run & serve

The devcontainer's `.devcontainer/app-startup.sh` runs `php -S 0.0.0.0:8080 -t /workspace/src` on every start; port 8080
is forwarded to the host, so the page is at **http://localhost:8080**. The `serve` alias restarts it. The static site
has no build step (Firebase `public: dist`); the prod image is `docker build --target prod`.

## Visual testing (do this before claiming UI work is done)

Chrome runs on the **Mac host**. Reach it over CDP through a socat tunnel `127.0.0.1:9223 → host.docker.internal:9222` (
host Chrome on 9222 rejects non-localhost Host headers), then drive it with `playwright-core`'s
`chromium.connectOverCDP('http://localhost:9223')` (keep the npm install out of the repo, e.g. under `/tmp`). Open
`http://localhost:8080` and screenshot per section; since the scroll container is the root, scroll the window to each
`section.offsetTop`. Read-tool images must be **< 2000px** — capture at `deviceScaleFactor: 1` (a 2× shot of a 1440px
viewport is rejected). Full recipe: `~/.claude/projects/-workspace/memory/reference_remote_chrome_cdp.md`.

## Known residuals / decisions

- Footer has a single real GitHub link (`github.com/Shehryar1004`); LinkedIn/X were removed (no profiles).
- White-on-orange small copy is resolved by using dark `#1a0d07` text on orange (Showcase / featured / Statement); the
  site is verified WCAG 2.1 AA (axe-clean). The featured CTA green is `#157a4b` (white text passes). AAA is not met.
- `src/images/{api,backend,frontend}.png` and `work-01/02.webp` are unused — safe to delete.
- Push only when asked (per the user's git policy); local commits are fine.
