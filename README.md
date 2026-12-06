# Huurbaken — website

Bilingual (Dutch / English) website for **Huurbaken**, a fictional German company that buys rented apartments and apartment buildings directly from their owners.

**Main goal of the site:** property owners leave their details so Huurbaken can contact them.

| | |
|---|---|
| **Live website** | https://huurbaken-web.vercel.app |
| **Repository** | https://github.com/mobahser-reza/huurbaken-web |

> Huurbaken is fictional. All figures, quotes, people, addresses and contact details are test data.

---

## Brand identity

### Name & idea
*Huur* = rent, *baken* = beacon. A beacon is a fixed point that shows the way, which is what the company wants to be for owners selling a rented home and for the tenants who live there.

### Logo
A gable roof over an **H**. The two columns of the H stand for the building, and the amber crossbar and dot are the beacon light. The wordmark is set in Fraunces SemiBold and converted to outlines, so the SVG looks the same everywhere without the font installed.

| File | Use |
|---|---|
| [`public/brand/huurbaken-logo.svg`](public/brand/huurbaken-logo.svg) | Primary logo (on light backgrounds) |
| [`public/brand/huurbaken-logo-inverse.svg`](public/brand/huurbaken-logo-inverse.svg) | Logo on dark backgrounds |
| [`public/brand/huurbaken-mark.svg`](public/brand/huurbaken-mark.svg) | Symbol only |
| [`public/favicon.svg`](public/favicon.svg) | Favicon (SVG) |
| [`public/favicon.ico`](public/favicon.ico) | Favicon (16/32/48 ICO) |
| [`public/apple-touch-icon.png`](public/apple-touch-icon.png) | iOS home-screen icon (180×180) |
| [`public/brand/favicon-192.png`](public/brand/favicon-192.png), [`favicon-512.png`](public/brand/favicon-512.png) | PWA / manifest icons |
| [`public/og-image.png`](public/og-image.png) | Social share image (1200×630) |

### Colours

| Name | HEX | Role |
|---|---|---|
| Baken Navy | `#0E2A3B` | Primary: trust, headings, dark sections |
| Signal Amber | `#F2A33A` | Accent: the beacon, calls to action |
| Deep Ink | `#0A1A24` | Body text, footer |
| Altbau Brick | `#B5543A` | Warm secondary accent (eyebrows, illustration) |
| Tenant Sage | `#5F8A6E` | Reassurance and success states |
| Cream | `#F6F1E8` | Page background |
| Sand | `#ECE4D6` | Alternate section background |
| Stone | `#D9CFBD` | Borders and dividers |

Amber buttons with navy text have a contrast ratio of about 7:1 (WCAG AAA for large text, AA for body text).

### Fonts

| Font | Use | Licence |
|---|---|---|
| **Fraunces** (variable) | Headings and display text: a warm, trustworthy serif with a slightly old-world feel that suits Altbau property | SIL OFL |
| **Inter** (variable) | Body text, UI and forms: very legible at small sizes | SIL OFL |

Both fonts are **self-hosted** through Fontsource. The site sends no requests to Google Fonts, which matters for GDPR in Germany.

---

## Pages (all in NL and EN)

| Page | NL | EN |
|---|---|---|
| Home | `/nl/` | `/en/` |
| Request an offer (lead form) | `/nl/verkopen/` | `/en/sell/` |
| How it works | `/nl/werkwijze/` | `/en/how-it-works/` |
| For tenants | `/nl/voor-huurders/` | `/en/for-tenants/` |
| About us | `/nl/over-ons/` | `/en/about/` |
| FAQ | `/nl/veelgestelde-vragen/` | `/en/faq/` |
| Privacy | `/nl/privacy/` | `/en/privacy/` |
| Impressum | `/nl/impressum/` | `/en/imprint/` |
| Thank you | `/nl/bedankt/` | `/en/thank-you/` |

`/` sends visitors to the language they chose before (stored in `localStorage`). On a first visit it follows the browser language and falls back to Dutch. The **NL | EN switch** in the header takes visitors to the same page in the other language.

## Lead funnel

1. **Quick form in the homepage hero.** The visitor picks the property type and enters a postcode. This step is short on purpose so more people start.
2. **Two-step form** on `/sell` (`/verkopen`). Step 1 asks about the property and step 2 asks for contact details. It shows a progress bar, validates fields inline in the visitor's language, and fills in the type and postcode from step 1.
3. **`POST /api/lead`** is a serverless function. It validates the data again on the server, uses a honeypot field to catch spam bots, and then delivers the lead.
4. The visitor is redirected to the **thank-you page**.

The form also works **without JavaScript**: it posts as a normal HTML form and the server redirects to the thank-you page.

### Lead delivery (environment variables, see `.env.example`)

| Variable | Effect |
|---|---|
| `RESEND_API_KEY` + `LEAD_TO_EMAIL` (+ `LEAD_FROM_EMAIL`) | Sends each lead as an email through [Resend](https://resend.com) |
| `LEAD_WEBHOOK_URL` | POSTs each lead as JSON to a CRM, Slack, Make, n8n or similar |
| *(none set)* | Demo mode: the lead is validated and logged without personal data |

**Current production setup:** demo mode. No email or webhook channel is configured, so submitted leads are validated and written to the Vercel function log (name, email and phone redacted). They are not emailed anywhere. To deliver leads, add the variables above in Vercel → Project → Settings → Environment Variables and redeploy.

## Tech stack

- **[Astro 7](https://astro.build)**: every page is static HTML, and only `/api/lead` runs on demand.
- **Vercel** for hosting (`@astrojs/vercel` adapter).
- No CSS framework. Hand-written CSS uses design tokens (custom properties) defined in [`src/styles/global.css`](src/styles/global.css).
- No icon font and no stock-photo CDN. Icons are inline SVG, and the street illustration is generated in code ([`Skyline.astro`](src/components/Skyline.astro)).
- All copy for both languages is in one typed dictionary: [`src/i18n/content.ts`](src/i18n/content.ts). The NL object must have the same shape as the EN object, so a missing translation fails the type check.
- SEO: `hreflang` alternates, canonical URLs, a sitemap, Open Graph tags, and JSON-LD (`RealEstateAgent` and `FAQPage`).
- Accessibility: semantic landmarks, a skip link, labelled fields, `aria-invalid` on invalid fields, visible focus styles, and support for `prefers-reduced-motion`.
- Privacy: no cookies and no tracking.

## Run locally

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # production build
npm run check      # type-check (0 errors)
```

Requires Node 24 (`engines` in `package.json`; Node 22.12+ also works locally).

## Deployment

Hosted on **Vercel** (project `huurbaken-web`, Node 24.x, framework preset Astro via [`vercel.json`](vercel.json)).

```bash
vercel deploy --prod
```

Production environment variables:

| Variable | Value | Purpose |
|---|---|---|
| `SITE_URL` | `https://huurbaken-web.vercel.app` | Canonical URLs, `hreflang`, sitemap, `robots.txt`, Open Graph |

No secrets are committed. [`.env.example`](.env.example) lists the optional variables with empty values.

## How it was built

It was built AI-native with Claude Code (Claude Opus 5.5), in this order:

1. Brief
2. Brand: the logo was generated as SVG and the wordmark text was converted to outlines with `opentype.js`
3. Content model in two languages
4. Components
5. Visual QA: screenshots in headless Chrome at 1440, 1280, 820, 390 and 360 px
6. Automated end-to-end test of the whole lead funnel: quick form, prefill, validation in both steps, API, thank-you page

### Known notes
- **Dependency audit: `npm audit` reports 0 vulnerabilities.** Four high-severity advisories came from build-time tooling of `@astrojs/vercel`. They were resolved with `overrides` in `package.json`:
  - `path-to-regexp@6` → `6.3.0`: a patched release in the same major version (GHSA-9wv6-86v2-598j).
  - `tar` → `^8.1.3`: `tar` is only pulled in by `@mapbox/node-pre-gyp` through `@vercel/nft`, which uses it to look up binaries during the build. The CommonJS API is unchanged, and the build and deployment were verified after the change.
- Lead delivery runs in demo mode (see above).
- The form also works without JavaScript, but in that mode a server-side validation error sends the visitor back to the form without an inline message. With JavaScript enabled (normal browsers), every error is shown inline.
