# JojoCRM Brand Assets

The JojoCRM mark is a standalone, layered geometric **J** ribbon (`viewBox="0 0 128 128"`). All raster PNG files are rendered directly from the canonical SVG so vector and bitmap surfaces stay identical.

## Canonical Assets

| File | Surface | Notes |
| --- | --- | --- |
| `src/assets/jojocrm-logo.svg` | Vector mark | Transparent standalone **J** in cobalt (`#2563eb`), indigo (`#4f46e5`), and sky blue (`#60a5fa`). |
| `src/assets/jojocrm-logo.png` | Raster mark (`512x512`) | Transparent RGBA PNG rendered from `jojocrm-logo.svg` for docs, social cards, and external embeds. |
| `public/favicon.svg` | Browser favicon | Adaptive `prefers-color-scheme` squircle tile (`#f8fafc` in light mode, `#0f172a` in dark mode) with the cobalt/indigo/sky **J** centered inside. |
| `public/apple-touch-icon.png` | iOS / Safari icon (`180x180`) | Full-bleed deep slate tile (`#172033` to `#0b1120`) with the cobalt/indigo/sky **J** centered inside; linked from `index.html`. |
| `jojoCRM/mainapp/assets/jojocrm-logo.png` | Transactional emails (`128x128`) | Transparent RGBA PNG embedded inline via CID (`cid:jojocrm-logo`) in platform transactional emails. |

## React Component (`src/components/JojoLogo.jsx`)

Use `<JojoLogo />` whenever displaying the **jojoCRM** product mark (auth cards, public marketing header and footer). Keep `<WorkspaceLogoMark />` for tenant-specific workspace logos and initials.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Maps to `w-7 h-7`, `w-8 h-8`, and `w-10 h-10`. |
| `variant` | `'adaptive' \| 'brand'` | `'adaptive'` | `adaptive` follows `--brand-primary` and `--brand-hover` across all 20 accent presets; `brand` locks to the signature cobalt/indigo/sky palette. |
| `decorative` | `boolean` | `true` | Uses `aria-hidden="true"` when paired with visible `jojoCRM` text; pass `false` for standalone icon usage. |
| `ariaLabel` | `string` | `'jojoCRM'` | Accessible label used when `decorative={false}`. |
| `className` | `string` | `''` | Additional utility classes (e.g., hover transitions). |

Each instance generates scoped SVG `<defs>` IDs with React `useId()`, so multiple logos can appear on the same page without gradient or clip-path collisions.

## Color Palette (`variant="brand"` & Static Assets)

- Cobalt primary: `#2563eb`
- Royal cobalt transition: `#3b82f6`
- Indigo fold: `#4f46e5`
- Deep indigo shadow: `#3730a3` / `#4338ca`
- Sky highlight: `#60a5fa` / `#6eb2fb`

## Transactional Emails

Platform emails in `jojoCRM/mainapp/service/email_service.py` (email verification, password reset, workspace invite, and public contact inquiry notification) are sent as RFC-2387 `multipart/alternative` messages containing a `text/plain` primary body and a `multipart/related` HTML card alternative with `#2563eb` action buttons and `jojocrm-logo.png` embedded inline as `Content-ID: <jojocrm-logo>`. Tenant-authored CRM, campaign, automation, and agent emails remain unchanged.
