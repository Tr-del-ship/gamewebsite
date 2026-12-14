# Baseplate-fighting-games

A lightweight, visual website builder and community hub for **Baseplate Fighting Games**, inspired by the ease of use of Google Sites while featuring an original gaming community identity. Regular visitors can browse published pages and nested dropdown menus, while authorized editors can log in via the browser to create pages, edit content inline, switch site-wide themes, and publish updates live.

## Tech Stack & 100% Card-Free Cloudflare Architecture
* **Frontend Hosting:** Cloudflare Pages (serves the `client/` directory)
* **Backend API:** Cloudflare Workers (`worker.js`)
* **Database:** Cloudflare Workers KV (free tier; binding name: `SITE_KV`)
* **Authentication & Access Control:** 100% credit-card-free. `edit.html` prompts for an editor password, stores it in `sessionStorage`, and sends it via the `Authorization: Bearer <password>` header. `worker.js` validates this against the `EDITOR_PASSWORD` environment secret before allowing any write/save/delete operations.
* **Image Handling:** Static logos, favicons, and banners live in `client/images/`. User-added page images use external `https://` URLs (no paid R2 storage bucket required).

## Exact Project File Structure

```text
Baseplate-fighting-games/
├── README.md              # Master project specification, schema, and behavior rules
├── package.json           # Shortcut npm scripts (dev, deploy) and Wrangler CLI setup
├── wrangler.toml          # Cloudflare Workers config and SITE_KV namespace binding
├── worker.js              # Backend API, CORS handler, auth check, and KV CRUD logic
├── .dev.vars              # Local secret EDITOR_PASSWORD for testing (ignored by Git)
├── .gitignore             # Excludes .dev.vars, .wrangler/, and node_modules/
└── client/                # Static frontend deployed to Cloudflare Pages
    ├── index.html         # Public page viewer for regular visitors
    ├── edit.html          # Password-protected visual 3-tab page builder
    ├── 404.html           # Friendly fallback page for invalid URLs
    ├── style.css          # Core responsive layout, editor sidebar, and block styling
    ├── themes.css         # Site-wide theme variables (Classic Baseplate, Dark Arena, Neon Lobby)
    ├── shared.js          # Auto-detects API URL (localhost vs live), auth helper, and utilities
    ├── navbar.js          # Renders top navigation bar, mobile drawer, and subpage dropdowns
    ├── blocks.js          # Shared templates/renderers for standard & game-specific blocks
    ├── viewer.js          # Fetches active page data from Worker and safely renders it
    ├── editor.js          # Handles inline editing, 3-tab sidebar, reordering, and publishing
    └── images/            # Folder for static site logos, icons, and default banners
```

*(Note: Ensure no leftover static page files like `about.html`, `projects.hmtl`, or `script.js` exist in the root folder—all content pages are stored dynamically in `SITE_KV`.)*

## Workers KV Data Schema
1. **`site_config` (JSON Object):** Stores global site settings updated via the Themes tab.
   ```json
   {
     "siteTitle": "Baseplate Fighting Games",
     "theme": "classic-baseplate",
     "accentColor": "#3b82f6",
     "fontPreset": "modern"
   }
   ```
2. **`pages_list` (JSON Array):** Stores navigation structure, supporting top-level pages and nested subpages (`parentSlug`).
   ```json
   [
     { "slug": "home", "title": "Home", "order": 0, "parentSlug": null, "hidden": false },
     { "slug": "weapons", "title": "Weapons", "order": 1, "parentSlug": null, "hidden": false },
     { "slug": "swords", "title": "Swords", "order": 0, "parentSlug": "weapons", "hidden": false }
   ]
   ```
3. **`page:<slug>` (JSON Object):** Stores individual page content blocks.
   ```json
   {
     "slug": "home",
     "title": "Home",
     "headerStyle": "banner",
     "updatedAt": "2026-12-14T00:00:00Z",
     "blocks": [
       { "id": "b1", "type": "heading", "content": "Welcome to Baseplate Fighting Games" },
       { "id": "b2", "type": "text", "content": "Explore weapons, gear walls, and baseplate arenas." },
       { "id": "b3", "type": "image", "content": "https://example.com", "caption": "Main Baseplate" },
       { "id": "b4", "type": "game-card", "title": "Linked Sword", "stats": "Damage: 25 | Speed: Fast", "content": "Classic starter melee weapon." },
       { "id": "b5", "type": "button", "content": "Browse Weapons", "url": "?page=weapons" },
       { "id": "b6", "type": "youtube", "url": "https://youtube.com" },
       { "id": "b7", "type": "divider" }
     ]
   }
   ```

## Backend API Endpoints (`worker.js`)
All responses must include CORS headers (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Authorization`).
1. `GET /api/init` — Public. Returns `{ siteConfig, pagesList }` in one request for fast initial page loads (provides sensible defaults if `SITE_KV` is empty).
2. `GET /api/page?slug=<slug>` — Public. Returns `page:<slug>` JSON (returns a starter Home page if `"home"` is not saved yet, or `404` for missing custom slugs).
3. `POST /api/login` — Verifies `Authorization` header against `env.EDITOR_PASSWORD`. Returns `{ "ok": true }` or `401 Unauthorized`.
4. `POST /api/save-page` — Requires valid `Authorization`. Saves `page:<slug>` and updates `pages_list` in `SITE_KV`.
5. `POST /api/save-site` — Requires valid `Authorization`. Updates `site_config` and/or full `pages_list` ordering/nesting in `SITE_KV`.
6. `POST /api/delete-page` — Requires valid `Authorization`. Deletes `page:<slug>` and removes it from `pages_list` (strictly blocks deleting `"home"`).

## UI & Editor Experience (`edit.html` + `editor.js`)
* **Original Gaming Aesthetic:** Styled specifically for a gaming wiki/hub rather than a visual clone of Google Sites, featuring switchable site-wide themes in `themes.css` (**Classic Baseplate**, **Dark Arena**, **Neon Lobby**).
* **Live Inline Editing:** Editors click directly on headings, text blocks, and game cards on the canvas to type in place. Hovering over any block reveals quick action buttons to move up, move down, duplicate, or delete, plus a top **Preview Mode** toggle before publishing.
* **Three-Tab Right Sidebar:**
  1. **Insert Tab:** One-click tiles for Headings, Text, Image Cards, Buttons, YouTube Embeds, Dividers, and custom **Game Item / Weapon Stat Cards**.
  2. **Pages Tab:** Add new pages, assign a parent page to create navbar dropdown menus, reorder pages, rename titles, or hide draft pages.
  3. **Themes Tab:** Switch between `Classic Baseplate`, `Dark Arena`, and `Neon Lobby`, pick a custom accent color, choose a header style (`banner`, `compact`, `title-only`), and save site-wide settings.

## Security & Implementation Rules
* **XSS Protection:** `viewer.js` and `blocks.js` must never render user-entered text via raw `innerHTML`; use `textContent` and safe DOM creation. Validate that image/button URLs begin with `http://`, `https://`, or `?page=`, and safely extract video IDs for YouTube embeds.
* **Slug Validation:** Sanitize all new page slugs to lowercase `a-z`, `0-9`, and `-` only.
* **Local vs. Production Switching (`shared.js`):** Automatically route API calls to `http://localhost:8787` when running on `localhost` / GitHub Codespaces, and use a configurable `WORKER_URL` constant when deployed live on Cloudflare Pages.
