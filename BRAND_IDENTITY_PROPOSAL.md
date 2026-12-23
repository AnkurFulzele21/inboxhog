# InboxHog — Brand Identity & UI/UX Architecture Proposal

**Product:** InboxHog (`inboxhog.com`) — Open-Source, Agent-First ManyChat + Reel Publisher for Instagram (`GNU AGPL-3.0`, Dodo Payments MoR)  
**Scope:** Replace Day 1 placeholder tokens and establish a complete, WCAG-verified visual identity, typography system, competitive UX blueprint, and component/motion architecture across all five core screens.

---

## 1. Executive Summary & Current Placeholder Audit

The current placeholder in [`globals.css`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/globals.css) and [`page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/page.tsx) gets the positioning words right ("Two Doors", `AGPL-3.0`, `npx inboxhog login`), but its visual layer signals an early weekend prototype rather than a funded, reliable product comparable to Linear, Cal.com, Resend, or Postiz.

### Measured Failures in the Current Placeholder

| Area | Current Implementation | Measured / Structural Defect |
| :--- | :--- | :--- |
| **Primary CTA Contrast** | `#ffffff` text on `#ff6b2b` button (`page.tsx:34`) | **FAIL — `2.84:1` WCAG AA** (minimum `4.5:1` for normal text). Measured via Python WCAG 2.1/2.2 relative luminance formula. |
| **Neutral Surface System** | `#0b0f17` canvas, `#121826` card, `rgba(255,255,255,0.09)` border | Classic blue-navy SaaS template slate with no tonal separation across hover, elevated, popover, or control-border roles. |
| **Color Role Discipline** | Raw hex literals scattered inline (`bg-[#0b0f17]`, `text-[#9aa4b8]`, `emerald-400`, `slate-300`) | Zero separation between primitive and semantic tokens; no light-theme tokens; `emerald` added inline without status token naming. |
| **Typography** | `-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif` | Relies on banned default cliché fallbacks (`Inter`/`Roboto`), no loaded display/mono fonts via `next/font`, no explicit scale or `tabular-nums`. |
| **Brand Mark** | Rounded orange box with `IH` bold letters (`page.tsx:10-12`) | Indistinguishable from a generic Tailwind starter template avatar. |
| **Iconography** | Standard `lucide-react` defaults (`ArrowRight`, `Bot`, `CheckCircle2`, `Instagram`) | Needs migration to unified thin-stroke icons (`@phosphor-icons/react`, Light/Regular weights) for higher optical poise. |
| **Hero Conversion** | Text-only hero + static engineering milestone card (`Day 1 Engineering Milestone Active`) | Exposes internal scaffolding to visitors instead of a 45-second dogfooded Reel-to-Lead demo above the fold. |
| **Interactive States** | Static pill CTA (`<span>Start 7-Day Trial</span>` isn't even a `<button>`/`<Link>`) | Lacks `:focus-visible`, `:active` press scale, disabled/loading/error/success feedback, and custom motion curves. |

*Other placeholder pairs measured for baseline:* `#ff6b2b` text on `#121826` = `6.24:1` (PASS), `#f5f7fb` on `#0b0f17` = `17.88:1` (PASS), `#9aa4b8` on `#121826` = `7.07:1` (PASS), `#ff9b70` on `#24191b` (10% overlay approx.) = `8.27:1` (PASS).

---

## 2. Mobbin Competitive Teardown

All research was run directly through Mobbin MCP (`platform: "web"` where applicable, `output_destination: "doc"`, `task_intent: "Research ManyChat and SaaS references to design InboxHog brand identity"`). No `ai_usage_notice` block was returned by any call. Every image below was visually inspected before writing.

### 2.1 ManyChat Direct Audit (Screens & Flows)

ManyChat *is* indexed on Mobbin. Inspecting its live screens exposes both the rare patterns worth preserving and the clutter/trust defects InboxHog can win against immediately.

| Pattern Observed | Mobbin Reference | Borrow for InboxHog | Cut / Fix in InboxHog |
| :--- | :--- | :--- | :--- |
| **Node-graph Flow Builder** | [ManyChat — Automation Flow Canvas](https://mobbin.com/screens/03294c5a-baee-4c87-a733-c48e1caff58b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Crisp top status indicator (`DRAFT` / `Saved`) and right-side live `Preview` + primary `Set Live` pairing. | Cut the sprawling 40-box noodle canvas, floating `+` FAB, and desperate `"Go To Basic Builder"` escape hatch. Replace with InboxHog's **Unified Reel + 3-Field Playbook Composer**. |
| **Step Drawer Inside Canvas** | [ManyChat — Welcoming Customers Sidebar](https://mobbin.com/screens/05068184-4378-4225-b385-d44df3f1c49e?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Surface the **24-hour Meta reply window** right inside the composer (ManyChat explicitly labels `"Send within 24 hour window"`). | Cut duplicated lavender/teal/green card borders, raw emojis inside buttons/copy, and split attention between a cramped left drawer and zoomed canvas nodes. |
| **Live Phone Preview** | [ManyChat — Conversation Starters](https://mobbin.com/screens/056a9a6d-f331-4da7-8edb-47476f587bd0?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Keep this split layout:** simple structured inputs on the left, dark-mode iPhone IG DM preview updating live on the right. | Strip raw emojis as bullet markers (`💰`, `⏰`, `📦`) and add a **Comment-to-DM tab toggle** so creators see the public Reel comment *and* the private DM sequence. |
| **AI Tone Calibration Drawer** | [ManyChat — Set AI's Tone](https://mobbin.com/screens/04e2e147-5ff0-4a6f-8905-9580d7bda5de?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Brilliant trust mechanic: showing a sample comment, the AI's drafted reply, binary `[Not My Style]` / `[Sounds Good]` review, and a `2/3 approved` progress chip. | Adapt this directly into InboxHog's **Draft & Approve onboarding gate** inside the 3-Pane DM Inbox (Approve & Send / Edit / Dismiss) before unlocking Auto-Send. |
| **Quick Automation Linear Summary** | [ManyChat — Deleting an Automation Flow](https://mobbin.com/flows/15bcd91b-71d3-4025-887a-7e8fcc6876d8?tab=screens&utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Screen 1's vertical Mad-Libs summary (`When someone comments on` → `And this comment has` → `They will get`) is far clearer than the node graph. | Fix ManyChat's severe visual errors: bright pink heart upsell banner, **a destructive `Delete` confirmation button styled in primary blue** instead of danger red, and a jarring full-width solid-red trash banner. |
| **Developer App Creation** | [ManyChat — Create New Application](https://mobbin.com/screens/039b626b-e1cc-4dd6-b6a8-30f88c322479?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean two-tab split (`Main` / `API Access`) with header CTA right-aligned. | Never force developers to paste raw JSON action blobs in a white textarea (`"find_pokemon"`). Replace with `npx inboxhog login`, copyable `SKILL.md`, and Remote MCP toggle. |
| **Billing & Home Dashboard** | [ManyChat — Subscriptions Expired](https://mobbin.com/screens/03b30f47-6ee9-449c-80cc-58456bf3d871?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) & [Home Dashboard](https://mobbin.com/screens/05ad1b3c-9551-4e77-8990-47c721c30b60?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Single-glance usage summary (`Seats`, `Price`, `Contacts`) and a 3-step onboarding checklist (`2 of 3 completed`). | Remove aggressive top-bar lock/expiry warnings, random **button-color drift** (green header in App Creation, blue in Automations/Settings, dark green toast on Home), and `"Download the app"` promo clutter inside the workspace. |
| **AI Playground & Knowledge Base** | [ManyChat — Adding a Source Flow](https://mobbin.com/flows/14b646ee-74a6-4f1e-a58e-6b0947aa1a0d?tab=screens&utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Immediate side-panel edit + `"Want to see the updated answer?"` loop builds user confidence after adding grounded facts. | Avoid stark empty whitespace with unstyled generic inputs; frame InboxHog's URL whitelist and FAQ facts inside clean hairline panels with live validation states. |
| **Settings & Analytics** | [ManyChat — Disabling Card URL Shortener](https://mobbin.com/flows/0d980b5e-c745-4f86-b6b2-a07007511ba7?tab=screens&utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) & [Requesting Analytics](https://mobbin.com/flows/0ee3302a-6c3a-4902-905d-d3e0b28de370?tab=screens&utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clear row-by-row setting description paired with a right-aligned explanation note and a single global date picker in Analytics (`March 26 – April 1, 2026`). | Replace ManyChat's `"Didn't find what you're looking for?"` analytics form banner and mixed bright blue/neon-mint bar colors with real **Daily Outcomes** telemetry (leads captured, calls booked, checkouts closed) using `tabular-nums`. |

**Core Takeaway:** ManyChat feels stitched together from four eras of SaaS — blue buttons here, green buttons there, red banners, raw emojis, and a scary node canvas. **Calm, disciplined single-accent craft alone creates immediate perceived superiority.**

### 2.2 Developer-Tool Hero Sections

| Site | Mobbin Reference | Visual Lesson for InboxHog Landing Page |
| :--- | :--- | :--- |
| **Frontify** | [Frontify — Developer Hero](https://mobbin.com/sites/sections/67380933-75aa-40ed-b13c-617db6250c9c?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Standout reference.** Detached split-pill nav (brand left, auth/CTA right), deep calm carbon ground with zero purple blobs, editorial serif headline paired with sans UI, and a framed split-screen showing code beside visual creative output — directly mirrors InboxHog's CLI/MCP + IG Reel preview duality. |
| **Anchor** | [Anchor — Developer Experience Hub](https://mobbin.com/sites/sections/c9310efe-b671-4cb9-8c59-0807ff33ab22?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm espresso-charcoal background with cream headline and muted terracotta CTA breaks completely free of generic blue/indigo dark mode. Shows how warm dark surfaces still read as serious infrastructure. |
| **1Password (Dark)** | [1Password — Dark Developer Hero](https://mobbin.com/sites/sections/84ae4767-03c2-40fd-a88b-d10071d797d8?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Centered video player right below headline + dual primary/secondary pills (`Try free` / `Explore docs`). InboxHog should use this exact above-the-fold framing for the **45-second dogfooded Reel-to-Lead video**. |
| **1Password (Light)** | [1Password — Light Developer Hero](https://mobbin.com/sites/sections/330752c2-0212-49ba-a09a-ea977cbab9b7?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Crisp white canvas with high-contrast dark navy ink and one cobalt CTA demonstrates high institutional trust — useful blueprint if choosing Direction B. |
| **Miro** | [Miro — Developers Hero](https://mobbin.com/sites/sections/ccb3ed6f-ea96-4486-9578-8be87aa19f55?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Inline theme toggle + `⌘K` search pill in the top bar reinforces developer credibility immediately; avoid Miro's noisy yellow 3D illustration clutter. |
| **What to Avoid** | [Shopify Editions](https://mobbin.com/sites/sections/1a1c2145-71da-40a3-9e78-56b515a907e8?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp), [Grammarly](https://mobbin.com/sites/sections/d6cbb462-28bd-4e04-8338-e8d7785c04c0?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp), [Canva](https://mobbin.com/sites/sections/69ba4b70-608e-44f8-bbcb-c75d1465e6dd?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Blurred purple/violet radial glows around video frames (Shopify), corner indigo/teal mesh blobs (Grammarly), and purple-gradient headline highlights (Canva) are now visual AI clichés. Avoid all three. |

### 2.3 SaaS Pricing Sections

| Site | Mobbin Reference | Visual Lesson for InboxHog Pricing & 1-Page Checkout |
| :--- | :--- | :--- |
| **Plain** | [Plain — Dark SaaS Pricing](https://mobbin.com/sites/sections/7e0fc745-3555-4bdf-8792-6aa8b35522ca?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Best dark-mode pattern.** Subtle pixel/dot backdrop, annual toggle with `Save 10%` chip, **one** highlighted middle tier (`Grow`) carrying the single filled accent CTA while peer tiers stay neutral dark buttons. Directly fulfills the "one filled primary action per view" rule. |
| **Cursor** | [Cursor — Light SaaS Pricing](https://mobbin.com/sites/sections/32775893-d17d-4162-a2a8-bc5054fbe3e7?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean `MONTHLY / YEARLY (SAVE 20%)` segmented pill and sharp separation between individual/creator tiers and team/agency tiers. Skip the bottom rainbow gradient blur on Cursor's Pro card. |
| **Runner** | [Runner — Editorial Pricing](https://mobbin.com/sites/sections/b1e65803-d2a9-4349-b305-07046cb2a67c?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Dotted hairline grid dividers, square bullet marks, serif heading, and a calm full-width footer bar below the three tiers — ideal spot for InboxHog's **`Self-Host Free (AGPL-3.0)`** row without competing with paid tiers. |
| **Height** | [Height — Light Pricing Cards](https://mobbin.com/sites/sections/1974c03f-c0ff-4f8e-ae30-250355677442?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | `"Everything in Starter, plus:"` scannable inheritance and trial reassurance placed directly inline beside the Pro button (`7-day free trial`). |
| **Exa** | [Exa — Asymmetric Split Pricing](https://mobbin.com/sites/sections/a5ab6229-01ba-49ea-a9ca-63f90a1f00df?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | High-trust left-anchor / right-rows layout for technical usage specs (e.g., DM volume, connected IG accounts, MCP calls) instead of a bloated comparison matrix. |
| **Clerk** | [Clerk — Add-On & Enterprise Strip](https://mobbin.com/sites/sections/6716a237-837a-4634-8aa7-c0592e15e2f6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean hairline add-on row with a checkbox (`+$100/mo`) — useful blueprint if InboxHog later adds dedicated proxy/agency add-ons directly inside the 1-page Dodo Payments checkout. |
| **What to Avoid** | [Framer](https://mobbin.com/sites/sections/7506bd76-c42f-431d-8478-8f477d4ba895?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp), [Equals](https://mobbin.com/sites/sections/54c59322-41f7-4850-8426-73d076f881ce?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Avoid Framer's competing electric-blue + bright-purple buttons side by side and Equals' floating purple chat bubble widget. |

---

## 3. Three Distinct Brand Identity Directions

Every direction below strictly follows:
- **1 neutral ramp** (12 steps with tightened light end `0.027–0.045` OKLCH `L` steps and machined dark surfaces — never raw `#000` or navy-slate `#0b0f17`), **1 primary accent ramp**, and **4 status ramps** (`success`, `warning`, `danger`, `info`), each separated by **≥15° OKLCH hue** from the accent.
- **Zero component hex literals** — components consume semantic tokens only (`--color-bg-canvas`, `--color-text-primary`, `--color-accent-solid`, etc.).
- **Every contrast ratio verified in Python** using the WCAG 2.1/2.2 relative luminance formula (`4.5:1` AA normal text, `3.0:1` large text & UI control borders). Every OKLCH value was clamped inside sRGB gamut where noted.
- **Zero banned fonts** (`Inter`, `Roboto`, `Arial`, `Open Sans`, `Helvetica`), unitless line-heights, `em` tracking, `rem` sizes, weight `≥400` below `18px`, `tabular-nums`, and `16px` mobile inputs.

---

### Direction A — "Carbon Studio" (Dark-First Warm Graphite + Signal Vermilion)

**Positioning & Emotional Feel:** Machined precision hardware meets creator momentum. Think **Linear + Leica + Teenage Engineering**. Replaces the old blue-navy `#0b0f17` with warm charcoal-graphite (`H=68°`) and upgrades the failing neon `#ff6b2b` orange to a richer, WCAG-passing **Signal Vermilion** (`H=34°`). GitHub engineers read it as serious tooling; Instagram creators feel energy without visual fatigue.

- **Accent Hue:** `34°` (Signal Vermilion)
- **Status Hue Separation Check:** `success` `158°` (`Δ = 124.0°` ✅) · `warning` `82°` (`Δ = 48.0°` ✅) · `danger` `10°` (`Δ = 24.0°` ✅ — leans rose-crimson so it never blurs into vermilion CTAs) · `info` `244°` (`Δ = 150.0°` ✅)

#### Primitive Ramp (sRGB Hex)
- **Neutral (`H=68°`, warm graphite):** `50 #fbf9f6` · `100 #f2efed` · `200 #e4e1dd` · `300 #d0cdca` · `400 #a6a29e` · `500 #6d6a66` · `600 #514e4b` · `700 #3a3735` · `800 #2d2b29` · `850 #242220` · `900 #1b1a18` · `950 #131110`
- **Accent (`H=34°`, Signal Vermilion):** `50 #fdf2f0` · `100 #fce1da` · `200 #f8c0b2` · `300 #f7947d` · `400 #f37255` · `500 #e54c2a` · `600 #c82e02` · `700 #a42300` *(sRGB gamut-clamped `C=0.169`)* · `800 #7d1900` · `900 #4d1307` · `950 #2e0e07`
- **Status Tokens:**
  - `success` (`158°`): Light `#00683f` *(C=0.107)* / `#e5f5eb` · Dark `#54d192` / `#0f291b`
  - `warning` (`82°`): Light `#765400` *(C=0.097)* / `#fbf0dd` · Dark `#f1b842` / `#302308`
  - `danger` (`10°`): Light `#a50c42` / `#fdebed` · Dark `#ff8399` *(C=0.151)* / `#38171d`
  - `info` (`244°`): Light `#005e94` *(C=0.115)* / `#e4f2fe` · Dark `#64bbfe` / `#0b2538`

#### Semantic Token Mapping & Python-Verified WCAG 2.1/2.2 Contrast

| Semantic Token Pair | Light Theme | Ratio (Min) | Dark Theme (Default) | Ratio (Min) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--color-text-primary` / `--color-bg-canvas` | `#1b1a18` on `#fbf9f6` | **16.55:1** (4.5) | `#fbf9f6` on `#131110` | **17.92:1** (4.5) | PASS |
| `--color-text-primary` / `--color-bg-surface` | `#1b1a18` on `#ffffff` | **17.39:1** (4.5) | `#fbf9f6` on `#1b1a18` | **16.55:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-canvas` | `#514e4b` on `#fbf9f6` | **7.86:1** (4.5) | — | — | PASS |
| `--color-text-secondary` / `--color-bg-surface` | `#514e4b` on `#ffffff` | **8.26:1** (4.5) | `#d0cdca` on `#1b1a18` | **10.99:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-elevated` | — | — | `#d0cdca` on `#242220` | **10.02:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-canvas` | `#6d6a66` on `#fbf9f6` | **5.12:1** (4.5) | `#a6a29e` on `#131110` | **7.43:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-surface` | `#6d6a66` on `#ffffff` | **5.38:1** (4.5) | `#a6a29e` on `#1b1a18` | **6.86:1** (4.5) | PASS |
| `--color-accent-fg` / `--color-accent-solid` | `#ffffff` on `#c82e02` | **5.46:1** (4.5) | `#ffffff` on `#c82e02` | **5.46:1** (4.5) | PASS |
| `--color-accent-text` / `--color-bg-surface` | `#a42300` on `#ffffff` | **7.45:1** (4.5) | `#f37255` on `#1b1a18` | **6.09:1** (4.5) | PASS |
| `--color-border-control` / `--color-bg-surface` | `#6d6a66` on `#ffffff` | **5.38:1** (3.0) | `#6d6a66` on `#1b1a18` | **3.23:1** (3.0) | PASS |
| `--color-status-success-fg` / `-bg` | `#00683f` on `#e5f5eb` | **6.09:1** (4.5) | `#54d192` on `#0f291b` | **8.06:1** (4.5) | PASS |
| `--color-status-warning-fg` / `-bg` | `#765400` on `#fbf0dd` | **6.12:1** (4.5) | `#f1b842` on `#302308` | **8.52:1** (4.5) | PASS |
| `--color-status-danger-fg` / `-bg` | `#a50c42` on `#fdebed` | **6.69:1** (4.5) | `#ff8399` on `#38171d` | **6.85:1** (4.5) | PASS |
| `--color-status-info-fg` / `-bg` | `#005e94` on `#e4f2fe` | **6.09:1** (4.5) | `#64bbfe` on `#0b2538` | **7.55:1** (4.5) | PASS |

*(Hairline structural dividers use `--neutral-800` `#2d2b29` in dark / `--neutral-200` `#e4e1dd` in light; interactive form/focus boundaries use `--color-border-control` `#6d6a66` so inputs clear `3.0:1` WCAG 1.4.11.)*

#### Typography Pairing (`next/font/google`, 2 families)
- **Display & UI:** `Bricolage Grotesque` (variable `400..800`, crisp geometric-humanist warmth with subtle ink-trap character)
- **Mono / Data / CLI:** `JetBrains Mono` (`400`, `500`, `600`; `font-variant-numeric: tabular-nums` on timers, prices, and lead counters)

| Role | Size (`rem` / px) | Line-Height (unitless) | Letter-Spacing (`em`) | Weight | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display Hero (`h1`) | `clamp(2.5rem, 5vw, 4rem)` | `1.06` | `-0.03em` | `700` | `text-wrap: balance` |
| Section Heading (`h2`) | `clamp(1.75rem, 3vw, 2.5rem)` | `1.15` | `-0.025em` | `600` | `text-wrap: balance` |
| Card / Pane Title (`h3`) | `1.25rem` (20px) | `1.25` | `-0.015em` | `600` | Sentence case |
| Body Prose | `1rem` (16px) | `1.6` | `0` | `400` | `max-width: 65ch`, `text-wrap: pretty` |
| UI Control / Table | `0.875rem` (14px) | `1.45` | `0` | `500` | Inputs stay `text-base sm:text-sm` (`16px` on iOS!) |
| Caption / Metadata | `0.8125rem` (13px) | `1.4` | `0` | `400` | Floor `0.75rem` (12px) only on badges/shortcuts |
| KPI / Price / Timer | `1.75rem` (28px) | `1.1` | `-0.02em` | `600` | `JetBrains Mono`, `tabular-nums` |

#### Logo / Wordmark / Icon Concept
- **Mark:** A minimal `28×28` rounded-square inbox tray (`rx="7"`) containing a crisp **two-slot pill snout** whose angled inner cuts echo `> <` prompt brackets — reads instantly as both "inbox hog" and "agent command slot". Single color (`#c82e02` fill on `#fbf9f6` icon or monochrome outline in nav). Zero cartoon eyelashes, tails, or gradients.
- **Wordmark:** `inboxhog` set in `Bricolage Grotesque` `600`, `-0.03em`, tight baseline alignment beside the mark.

---

### Direction B — "Editorial Dispatch" (Warm Light-First Alabaster + Deep Ink + International Cobalt)

**Positioning & Emotional Feel:** Calm editorial studio software — **Cal.com + Runner + Notion** meets developer clarity. Instagram creators spend all day inside dark, noisy apps and overstimulating rainbow tools like ManyChat; greeting them with warm alabaster paper (`#fcf9f3`), deep ink typography (`#1b1a17`), and one authoritative **International Cobalt** accent (`H=258°`) instantly reduces cognitive friction and builds institutional trust. Full warm-obsidian dark theme toggle included for power users.

- **Accent Hue:** `258°` (International Cobalt — clean print-ink blue, zero violet/indigo)
- **Status Hue Separation Check:** `success` `152°` (`Δ = 106.0°` ✅) · `warning` `68°` (`Δ = 170.0°` ✅) · `danger` `24°` (`Δ = 126.0°` ✅) · `info` `205°` (`Δ = 53.0°` ✅ — distinct teal-slate)

#### Primitive Ramp (sRGB Hex)
- **Neutral (`H=84°`, alabaster stone):** `50 #fcf9f3` · `100 #f4f0e8` · `200 #e5e1d9` · `300 #d1cdc5` · `400 #a6a39b` · `500 #6d6a64` · `600 #514e49` · `700 #3a3833` · `800 #2d2b27` · `850 #23221f` · `900 #1b1a17` · `950 #13110f`
- **Accent (`H=258°`, International Cobalt):** `50 #eff5fe` · `100 #d9e8ff` *(C=0.035)* · `200 #b0d0ff` *(C=0.075)* · `300 #7db1fe` · `400 #569bff` *(C=0.164)* · `500 #046de9` · `600 #0057bf` *(C=0.178)* · `700 #00489f` *(C=0.156)* · `800 #00367c` *(C=0.130)* · `900 #002254` *(C=0.099)* · `950 #041633`
- **Status Tokens:**
  - `success` (`152°`): Light `#006531` *(C=0.117)* / `#e6f5e9` · Dark `#69cf89` / `#122919`
  - `warning` (`68°`): Light `#7e4c00` *(C=0.102)* / `#feeede` · Dark `#fcac4b` / `#342008`
  - `danger` (`24°`): Light `#a71924` / `#ffebe9` · Dark `#ff8781` *(C=0.147)* / `#381816`
  - `info` (`205°`): Light `#006169` *(C=0.077)* / `#e2f4f6` · Dark `#48cedc` / `#04282c`

#### Semantic Token Mapping & Python-Verified WCAG 2.1/2.2 Contrast

| Semantic Token Pair | Light Theme (Default) | Ratio (Min) | Dark Theme (Toggle) | Ratio (Min) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--color-text-primary` / `--color-bg-canvas` | `#1b1a17` on `#fcf9f3` | **16.56:1** (4.5) | `#fcf9f3` on `#13110f` | **17.93:1** (4.5) | PASS |
| `--color-text-primary` / `--color-bg-surface` | `#1b1a17` on `#ffffff` | **17.40:1** (4.5) | `#fcf9f3` on `#1b1a17` | **16.56:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-canvas` | `#514e49` on `#fcf9f3` | **7.88:1** (4.5) | — | — | PASS |
| `--color-text-secondary` / `--color-bg-surface` | `#514e49` on `#ffffff` | **8.28:1** (4.5) | `#d1cdc5` on `#1b1a17` | **10.98:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-elevated` | — | — | `#d1cdc5` on `#23221f` | **10.04:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-canvas` | `#6d6a64` on `#fcf9f3` | **5.13:1** (4.5) | `#a6a39b` on `#13110f` | **7.48:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-surface` | `#6d6a64` on `#ffffff` | **5.39:1** (4.5) | `#a6a39b` on `#1b1a17` | **6.91:1** (4.5) | PASS |
| `--color-accent-fg` / `--color-accent-solid` | `#ffffff` on `#0057bf` | **6.74:1** (4.5) | `#ffffff` on `#0057bf` | **6.74:1** (4.5) | PASS |
| `--color-accent-text` / `--color-bg-surface` | `#00489f` on `#ffffff` | **8.65:1** (4.5) | `#569bff` on `#1b1a17` | **6.24:1** (4.5) | PASS |
| `--color-border-control` / `--color-bg-surface` | `#6d6a64` on `#ffffff` | **5.39:1** (3.0) | `#6d6a64` on `#1b1a17` | **3.23:1** (3.0) | PASS |
| `--color-status-success-fg` / `-bg` | `#006531` on `#e6f5e9` | **6.40:1** (4.5) | `#69cf89` on `#122919` | **8.02:1** (4.5) | PASS |
| `--color-status-warning-fg` / `-bg` | `#7e4c00` on `#feeede` | **6.33:1** (4.5) | `#fcac4b` on `#342008` | **8.22:1** (4.5) | PASS |
| `--color-status-danger-fg` / `-bg` | `#a71924` on `#ffebe9` | **6.52:1** (4.5) | `#ff8781` on `#381816` | **6.89:1** (4.5) | PASS |
| `--color-status-info-fg` / `-bg` | `#006169` on `#e2f4f6` | **6.35:1** (4.5) | `#48cedc` on `#04282c` | **8.28:1** (4.5) | PASS |

#### Typography Pairing (`next/font/google`, 3 families — deliberate serif / sans / mono contrast)
- **Display Headlines (marketing + page H1s only):** `Newsreader` (variable optical serif `400..700`, `opsz` auto; subtle editorial poise like Frontify/Runner/Exa)
- **UI & Body:** `Plus Jakarta Sans` (variable `400..800`, generous x-height, friendly for IG creators)
- **Mono / Code / CLI / Data:** `IBM Plex Mono` (`400`, `500`, `600`; `tabular-nums`)

| Role | Size (`rem` / px) | Line-Height (unitless) | Letter-Spacing (`em`) | Weight | Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display Hero (`h1`) | `clamp(2.75rem, 5.2vw, 4.25rem)` | `1.06` | `-0.03em` | `500` | `Newsreader` |
| Section Heading (`h2`) | `clamp(1.875rem, 3.2vw, 2.625rem)` | `1.15` | `-0.025em` | `500` | `Newsreader` |
| App View Title (`h1` inside app) | `1.5rem` (24px) | `1.2` | `-0.02em` | `600` | `Plus Jakarta Sans` |
| Body Prose | `1rem` (16px) | `1.6` | `0` | `400` | `Plus Jakarta Sans` (`max-width: 68ch`) |
| UI Control / Table | `0.875rem` (14px) | `1.45` | `0` | `500` | `Plus Jakarta Sans` (`16px` mobile inputs) |
| Caption / Metadata | `0.8125rem` (13px) | `1.4` | `0` | `400` | `Plus Jakarta Sans` |
| KPI / Price / Timer | `1.75rem` (28px) | `1.1` | `-0.02em` | `500` | `IBM Plex Mono` (`tabular-nums`) |

#### Logo / Wordmark / Icon Concept
- **Mark:** A single-stroke (`1.75px`) geometric envelope whose top flap folds into **two subtle angled hog ears** over a flat inbox tray line. Looks crisp at `16px` favicon and editorial at `48px`. Rendered in deep ink `#1b1a17` (light) / `#fcf9f3` (dark) with optional cobalt dot indicator only inside notification states.
- **Wordmark:** `InboxHog` set in `Newsreader` `500`, `-0.03em`, giving unmistakable print-house authority next to `Plus Jakarta Sans` UI chrome.

---

### Direction C — "Mineral Mint" (High-Craft Cool Graphite + Botanical Acid Mint)

**Positioning & Emotional Feel:** Agent-first infrastructure precision — inspired by **Plain (`7e0fc745...`) + Supabase + modern CLI platforms**, tuned with a cool mineral graphite neutral (`H=220°`) and a razor-sharp **Botanical Acid Mint** accent (`H=135°`). Instantly commands GitHub stars, Hacker News respect, and "open-source alternative" authority. Highest risk of the three for non-technical lifestyle IG creators, who may initially read it as dev-focused.

- **Accent Hue:** `135°` (Botanical Acid Mint — dark-ink text on vivid mint in dark mode gives an extraordinary **`11.90:1`** button contrast!)
- **Status Hue Separation Check:** `success` `172°` (`Δ = 37.0°` ✅ — distinct deep teal-green) · `warning` `74°` (`Δ = 61.0°` ✅) · `danger` `18°` (`Δ = 117.0°` ✅) · `info` `245°` (`Δ = 110.0°` ✅)

#### Primitive Ramp (sRGB Hex)
- **Neutral (`H=220°`, mineral graphite):** `50 #f6fafb` · `100 #ecf1f3` · `200 #dce3e5` · `300 #c7cfd2` · `400 #9ba5a8` · `500 #636c6f` · `600 #485053` · `700 #32393c` · `800 #262d2f` · `850 #1e2325` · `900 #161b1d` · `950 #0e1214`
- **Accent (`H=135°`, Acid Mint — zero sRGB clipping across all 11 steps!):** `50 #f0f9ec` · `100 #dbf2cf` · `200 #bae8a1` · `300 #9ae071` · `400 #84cf53` · `500 #66ae32` · `600 #3f770f` · `700 #2f5d06` · `800 #234606` · `900 #152c06` · `950 #0b1903`
- **Status Tokens:**
  - `success` (`172°`): Light `#00604c` *(C=0.084)* / `#e2f5ee` · Dark `#55d2b0` / `#0a2921`
  - `warning` (`74°`): Light `#7a4f00` *(C=0.099)* / `#fef0de` · Dark `#fab348` / `#322209`
  - `danger` (`18°`): Light `#aa1333` / `#ffebea` · Dark `#ff858c` *(C=0.148)* / `#381719`
  - `info` (`245°`): Light `#005e96` *(C=0.117)* / `#e4f2fe` · Dark `#66bafe` / `#0c2538`

#### Semantic Token Mapping & Python-Verified WCAG 2.1/2.2 Contrast

| Semantic Token Pair | Light Theme | Ratio (Min) | Dark Theme (Default) | Ratio (Min) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--color-text-primary` / `--color-bg-canvas` | `#161b1d` on `#f6fafb` | **16.54:1** (4.5) | `#f6fafb` on `#0e1214` | **17.92:1** (4.5) | PASS |
| `--color-text-primary` / `--color-bg-surface` | `#161b1d` on `#ffffff` | **17.38:1** (4.5) | `#f6fafb` on `#161b1d` | **16.54:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-canvas` | `#485053` on `#f6fafb` | **7.84:1** (4.5) | — | — | PASS |
| `--color-text-secondary` / `--color-bg-surface` | `#485053` on `#ffffff` | **8.24:1** (4.5) | `#c7cfd2` on `#161b1d` | **10.99:1** (4.5) | PASS |
| `--color-text-secondary` / `--color-bg-elevated` | — | — | `#c7cfd2` on `#1e2325` | **10.05:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-canvas` | `#636c6f` on `#f6fafb` | **5.12:1** (4.5) | `#9ba5a8` on `#0e1214` | **7.48:1** (4.5) | PASS |
| `--color-text-muted` / `--color-bg-surface` | `#636c6f` on `#ffffff` | **5.38:1** (4.5) | `#9ba5a8` on `#161b1d` | **6.90:1** (4.5) | PASS |
| `--color-accent-fg` / `--color-accent-solid` | `#ffffff` on `#2f5d06` | **7.81:1** (4.5) | `#0e1214` on `#9ae071` | **11.90:1** (4.5) | PASS |
| `--color-accent-text` / `--color-bg-surface` | `#2f5d06` on `#ffffff` | **7.81:1** (4.5) | `#9ae071` on `#161b1d` | **10.98:1** (4.5) | PASS |
| `--color-border-control` / `--color-bg-surface` | `#636c6f` on `#ffffff` | **5.38:1** (3.0) | `#636c6f` on `#161b1d` | **3.23:1** (3.0) | PASS |
| `--color-status-success-fg` / `-bg` | `#00604c` on `#e2f5ee` | **6.67:1** (4.5) | `#55d2b0` on `#0a2921` | **8.31:1** (4.5) | PASS |
| `--color-status-warning-fg` / `-bg` | `#7a4f00` on `#fef0de` | **6.36:1** (4.5) | `#fab348` on `#322209` | **8.48:1** (4.5) | PASS |
| `--color-status-danger-fg` / `-bg` | `#aa1333` on `#ffebea` | **6.43:1** (4.5) | `#ff858c` on `#381719` | **6.89:1** (4.5) | PASS |
| `--color-status-info-fg` / `-bg` | `#005e96` on `#e4f2fe` | **6.06:1** (4.5) | `#66bafe` on `#0c2538` | **7.49:1** (4.5) | PASS |

#### Typography Pairing (`next/font/google`, 2 families)
- **Display & UI:** `Archivo` (variable `400..800`, neo-grotesque square shoulders — sharp industrial precision)
- **Mono / Data / CLI:** `Fira Code` (`400`, `500`, `600`; ligatures ON for CLI/code blocks, OFF for prices/metrics with `tabular-nums`)

| Role | Size (`rem` / px) | Line-Height (unitless) | Letter-Spacing (`em`) | Weight | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display Hero (`h1`) | `clamp(2.5rem, 5vw, 3.875rem)` | `1.06` | `-0.03em` | `700` | Tight neo-grotesque lockup |
| Section Heading (`h2`) | `clamp(1.75rem, 3vw, 2.375rem)` | `1.15` | `-0.02em` | `600` | `text-wrap: balance` |
| Card / Pane Title (`h3`) | `1.1875rem` (19px) | `1.25` | `-0.01em` | `600` | Sentence case |
| Body Prose | `0.9375rem` (15px) | `1.58` | `0` | `400` | `max-width: 65ch` |
| UI Control / Table | `0.875rem` (14px) | `1.45` | `0` | `500` | Inputs `text-base sm:text-sm` (`16px` mobile) |
| Caption / Metadata | `0.75rem` (12px) | `1.4` | `0.01em` | `500` | Keep weight `>=400` |
| KPI / Price / Timer | `1.75rem` (28px) | `1.1` | `-0.02em` | `500` | `Fira Code`, `tabular-nums` |

#### Logo / Wordmark / Icon Concept
- **Mark:** A crisp geometric terminal-tray monogram (`>_` enclosed inside a notched inbox bottom-bracket), rendered with uniform `1.5px` strokes inside a `28×28` square (`rx="6"`). Noticeable at `16px` browser tab scale and natural as an ASCII/CLI banner.
- **Wordmark:** `INBOXHOG` or `inboxhog` set in `Archivo` `600` (`-0.02em`) with an optional subtle monospace `//` slash separator before workspace names.

---

## 4. Component & Motion Architecture (5 Signature Screens)

Every `kokonutui` name below was verified directly against the live 142-component KokonutUI MCP catalog returned in this session. None are invented.

### Global Motion Tokens & Interaction Rules

```css
:root {
  --ease-ui: cubic-bezier(0.23, 1, 0.32, 1);       /* Snappy ease-out for buttons, menus, tabs */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);   /* Drawers, modals, split panes */
  --ease-morph: cubic-bezier(0.77, 0, 0.175, 1);   /* On-screen sliding indicators */
}
```

- **0ms (instant):** Keyboard-driven inbox triage (`j`/`k` navigation, `Cmd+K` command palette, `Cmd+Enter` Approve & Send). Never animate 100+/day actions.
- **100–160ms:** Button press feedback (`:active { transform: scale(0.97) }`), focus rings, hover color shifts gated behind `@media (hover: hover) and (pointer: fine)`.
- **150–250ms:** Dropdowns/popovers scaling from `scale(0.95)` + `opacity: 0` with `transform-origin: var(--transform-origin)` (never `scale(0)`).
- **200–350ms:** Drawers and billing sheet transitions (`transform` + `opacity` only — zero `width`/`height`/`top`/`left` animations).
- **Reduced motion:** Wrap transform animations inside `@media (prefers-reduced-motion: no-preference)` or fall back to gentle opacity crossfades under `prefers-reduced-motion: reduce`.
- **Icons:** `@phosphor-icons/react` (Light/Regular `1.5px` unified optical weight) across the entire app, replacing raw emojis and mixed icon weights.

### Screen-by-Screen Mapping

#### 1. Landing Page (`inboxhog.com`)
- **Structure:** Frontify-inspired floating island nav → 45s real dogfooded Reel-to-Lead video frame in a **double-bezel container** (outer subtle tray + `p-1.5` + concentric inner radius `R_inner = R_outer - 6px`) → **"Two Doors" asymmetric split** (Door 1: Creator Cloud vs. Door 2: `npx inboxhog` CLI / Remote MCP) → Plain-inspired 3-tier pricing strip + Runner-style `Self-Host Free (AGPL-3.0)` horizontal footer bar.
- **Verified `kokonutui` Components:**
  - `morphic-navbar` — Floating split pill navigation that smoothly tracks active anchor.
  - `switch-button` — Light/dark appearance toggle with circular reveal transition.
  - `slide-text-button` — Clean secondary documentation / GitHub links with vertical text glide.
  - `ai-terminal` — Interactive Door 2 preview streaming `npx inboxhog login` and Remote MCP connect output.
  - `status-island` — Compact live status chip below the video (`AGPL-3.0 · Meta Webhook Verified`).
  - `background-paths` — *Optional, ultra-subtle* low-opacity vector rhythm behind the hero section only (skip noisy WebGL effects like `caustics-background` or `rain-glass-background` to protect Core Web Vitals and trust).
- **Pairing (`shadcn/ui` + free libraries):** `shadcn/ui` `Button`, `Badge`, `Separator`, `Dialog` (video modal fallback); optional `Motion Primitives` subtle viewport reveal (`translateY(12px) → 0`, `once: true`, disabled under reduced motion).

#### 2. Auth + 1-Page Checkout (`/login`, `/billing`)
- **Structure:** Zero multi-page redirect maze. Centered single-column double-bezel card: **Starter `$29` / Pro `$79` / Agency `$199`** segmented picker (Pro highlighted with the single filled accent button per Plain's pattern), auto-applied `VIBE20` coupon line showing `20% off` math in `tabular-nums`, inline Dodo Payments card input, and 7-day trial reassurance directly beside the button.
- **Verified `kokonutui` Components:**
  - `smooth-tab` — Billing tier & Monthly/Annual toggle (`Starter $29` / `Pro $79` / `Agency $199`) with sliding spring indicator.
  - `card-field` — One-row card entry formatting groups then sliding to last four digits for expiry/CVC.
  - `particle-button` — Async payment submit button transitioning cleanly from spinner to drawn check on trial start.
  - `smooth-drawer` — Mobile Vaul snap-point order summary peeking at discounted `VIBE20` total.
  - `currency-transfer` — *Reference pattern/adapt* for live discounted invoice breakdown (`$79.00 → $63.20/mo with VIBE20`).
  - `inline-alert` — Actionable validation error banner (e.g., declined card or invalid coupon) with one-click retry.
- **Pairing (`shadcn/ui`):** `Form`, `Input` (`text-base sm:text-sm` for `16px` mobile), `Label`, `Checkbox`, `Skeleton`.

#### 3. Unified Reel + 3-Field Playbook Composer (`/reels/new`)
- **Structure:** Replaces ManyChat's 40-box graph canvas with a calm 2-column split (ManyChat Conversation Starters' best idea, stripped of clutter):
  - **Left column (60%):** Reel video upload + 3 concise fields — (1) Trigger Keyword(s), (2) Reply Voice & Guardrail + Whitelisted URL, (3) Goal (`Capture Email` / `Book Call` / `Send Dodo Checkout`). Default safety toggle set to `Draft & Approve`.
  - **Right column (40%):** Live, sticky iPhone IG preview with a `Comment → DM` switch updating on every keystroke.
- **Verified `kokonutui` Components:**
  - `file-upload` — Multi-state Reel `.mp4` drop zone with per-file progress, retry, and cancel.
  - `clip-trimmer` — Compact thumbnail cover/start-frame trimmer timeline for Reel publishing.
  - `save-status` — Autosave pill in composer header (`Editing` / `Saving` / `Saved` + offline queue count).
  - `ai-autocomplete` — Optional inline phrase suggestions inside the playbook reply field (`Tab` to accept).
  - `ai-post` — *Reference pattern/adapt* for caption character-limit counter and scheduled publish timestamp row.
  - `promise-toast` — Non-blocking publish toast tracking Reel upload → Meta container processing → Scheduled check.
- **Pairing (`shadcn/ui`):** `Textarea`, `Select`, `Switch`, `Tabs`, `Tooltip` (with `data-instant` skip delay on sibling toolbar tooltips).

#### 4. Superhuman-Style 3-Pane Realtime DM Inbox (`/inbox`)
- **Structure:** Keyboard-first 3-pane workspace:
  - **Pane 1 (List, 280px):** Filter pills (`Needs Approval`, `All DMs`, `Leads`, `Human Takeover`) + compact conversation rows with `tabular-nums` **24-hour Meta reply window countdown**.
  - **Pane 2 (Thread, flex-1):** Live IG conversation stream + highlighted **Pending AI Draft Card** (`[Approve & Send]`, `[Edit]`, `[Dismiss]`) pinned cleanly above the composer.
  - **Pane 3 (Contact & Safety Context, 280px):** Captured email, Reel source attribution, URL whitelist check badge, and instant **Human Takeover toggle** (`AI Paused`).
- **Verified `kokonutui` Components:**
  - `ai-send` — **Hero fit:** Editable AI-drafted DM reply with brief undo countdown window before Meta API dispatch.
  - `ai-tool-approval` — Guardrail card for high-stakes actions (sending payment links or bulk DM sends) showing approve/deny + folded trace.
  - `ai-handoff` — Clean visual handoff banner when switching from AI Autopilot to Human Takeover so context carries seamlessly.
  - `action-search-bar` — `⌘K` command palette (0ms open/close!) for instant jumps across threads, playbooks, and keyboard actions.
  - `undo-button` — Edge-progress undo button immediately after sending or dismissing a draft.
  - `stacked-empty-state` — Zero-state visual when `"Needs Approval"` queue hits Inbox Zero.
  - `command-button` — Subtle action buttons displaying sunk keycap hints (`⌘↵` Approve, `E` Edit, `D` Dismiss).
- **Pairing (`shadcn/ui`):** `ResizablePanelGroup`, `ScrollArea`, `Badge`, `Avatar`, `Popover` (trigger-origin anchored).

#### 5. Daily Outcomes & Agent Connect (`/outcomes`, `/agents`)
- **Structure:** Unified page-level date control bar (zero duplicated card date pickers). Top single-row KPI strip (`Leads Captured`, `Emails Verified`, `Calls Booked`, `Checkouts Closed` — all `tabular-nums`, zero vanity stats). Below: **Agent Connect** with a clean `Cloud MCP Proxy` vs. `Self-Hosted CLI` segmented toggle, copyable `npx inboxhog login`, `SKILL.md` link, connected IG account health card, and 90-day webhook uptime rail.
- **Verified `kokonutui` Components:**
  - `metric-card` — Scrubbable daily outcomes KPI card with rolling `tabular-nums` counter and trend line.
  - `account-card` — Connected Instagram account tile displaying handle, follower count, and 14-day Reel activity mini-bars.
  - `uptime-card` — 90-day Meta webhook / DM queue health rail (click any day for incident log).
  - `ai-connect` — Inline connection prompt pattern when a tool or Instagram token requires OAuth reconnection.
  - `platform-picker` — Add-a-channel grid (Instagram active now; Threads/WhatsApp/X marked clearly as roadmap or disabled slots).
  - `ai-terminal` — Live copyable `npx inboxhog login` + `mcp.json` configuration preview.
  - `hold-button` — Press-and-hold destructive control for revoking an agent API key or disconnecting Instagram.
- **Pairing (`shadcn/ui` + free libraries):** `Table` (for lead export CSV rows), `DropdownMenu`, `Switch`, `Card`; optional `Magic UI` `CopyButton` micro-check for CLI/MCP snippets. *(Note: Avoid `split-flap-text`, `balloon-text`, `glitch-text`, `cradle-text` — playful gimmicks undercut institutional trust inside a paid SaaS workspace.)*

---

## 5. Recommended Pick & Next Implementation Step

### #1 Recommendation: **Direction A — "Carbon Studio" (Warm Graphite + Signal Vermilion)** *as the primary brand*, with **Direction B's clean Light Theme toggle** supported from Day 1

**Why Carbon Studio wins for InboxHog right now:**
1. **Fixes the current prototype while honoring brand equity:** Keeps the warm kinetic energy implied by the name *InboxHog* and the original orange intent — without discarding it for generic blue — while curing the failing `2.84:1` button contrast (`#c82e02` passes at `5.46:1`) and ditching the blue-navy `#0b0f17` template slate.
2. **Bridges both "Two Doors" equally:** Warm graphite (`#131110` / `#1b1a18`) + `Bricolage Grotesque` + `JetBrains Mono` looks right at home for GitHub engineers running `npx inboxhog` *and* feels curated and tactile enough for design-conscious Instagram creators (far calmer than ManyChat's rainbow clutter, far warmer than cold cyan-slate DevTools).
3. **Strongest contrast & visual separation:** Signal Vermilion (`34°`) separates cleanly from emerald success (`158°`, `Δ=124°`), amber warning (`82°`, `Δ=48°`), rose-crimson danger (`10°`, `Δ=24°`), and cerulean info (`244°`, `Δ=150°`). **Runner-up:** Pick **Direction B ("Editorial Dispatch")** if your launch marketing targets coaches/consultants and newsletter creators over indie hackers/agent builders.

### Decision Checklist for Ankur

- [ ] **Choose visual direction:** `A — Carbon Studio` *(recommended)*, `B — Editorial Dispatch`, or `C — Mineral Mint`?
- [ ] **Confirm default appearance:** Dark-first with crisp light toggle (`A`/`C`), or Light-first with dark toggle (`B`)?
- [ ] **Confirm mark style:** Geometric two-slot snout tray (`A`), folded envelope pig ears (`B`), or notched terminal tray (`C`)?
- [ ] **Confirm icon swap:** Replace `lucide-react` with `@phosphor-icons/react` (Light/Regular) across `apps/web`?
- [ ] **Approve Phase 1 implementation:** Once picked, wire `next/font` + full semantic light/dark CSS variables into [`apps/web/src/app/globals.css`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/globals.css), initialize `shadcn/ui` (`components.json`), add the selected `kokonutui` components, and build the conversion-ready Landing Page shell with the real 45s demo slot and 1-page pricing (`Starter $29` / `Pro $79` / `Agency $199` + auto `VIBE20`).

---

*Verification Notes: Contrast ratios and OKLCH sRGB gamut clamping were computed programmatically via Python (`verify_palettes.py`, WCAG 2.1/2.2 relative luminance formula); zero ratios were estimated. Browser-rendered opacity compositing, live `next/font` fallback metrics, and physical iOS Safari tap/zoom checks remain **Not verified** until implementation runs in `apps/web`.*
