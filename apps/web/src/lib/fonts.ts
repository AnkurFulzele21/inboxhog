import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
// import localFont from "next/font/local";

/**
 * Local Bundled Font Loader for InboxHog (zero external CDN drift).
 *
 * Active right now (matching Fruitful.com's exact typography pairing):
 * - Display / Headings: `@fontsource-variable/instrument-sans` (closest open Swiss neo-grotesque
 *   match to Fruitful's PP Neue Montreal — tight vertical terminals, crisp geometry)
 * - Body / UI:          `@fontsource-variable/figtree` (Fruitful's exact body font!)
 * - Mono / Code:        `GeistMono` (--font-geist-mono)
 *
 * 10-second drop-in for literal PP Neue Montreal (requires a Pangram Pangram commercial license):
 * 1. Place `PPNeueMontreal-Medium.woff2` and `PPNeueMontreal-SemiBold.woff2` in `apps/web/src/app/fonts/`.
 * 2. Uncomment the `localFont` block below and add `${ppNeueMontreal.variable}` to `fontVariables`.
 * 3. Prepend `var(--font-pp-neue-montreal),` to `--font-display` in `globals.css`.
 *
 * ```ts
 * import localFont from "next/font/local";
 *
 * export const ppNeueMontreal = localFont({
 *   src: [
 *     { path: "../app/fonts/PPNeueMontreal-Medium.woff2", weight: "500", style: "normal" },
 *     { path: "../app/fonts/PPNeueMontreal-SemiBold.woff2", weight: "600", style: "normal" },
 *   ],
 *   variable: "--font-pp-neue-montreal",
 *   display: "swap",
 * });
 * ```
 *
 * IMPORTANT (AGPL-3.0 licensing note):
 * Commercial foundry `.woff2` binaries (e.g., PP Neue Montreal, Sohne, Berkeley Mono) must be
 * added to `.gitignore` and never committed directly to a public AGPL-3.0 repository.
 */

export const geistSans = GeistSans;
export const geistMono = GeistMono;

export const fontVariables = `${geistSans.variable} ${geistMono.variable}`;
