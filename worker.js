const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const DEFAULT_SITE_CONFIG = {
  siteTitle: "Baseplate Fighting Games",
  theme: "classic-baseplate",
  accentColor: "#3b82f6",
  fontPreset: "modern",
};

const DEFAULT_PAGES_LIST = [
  { slug: "home", title: "Home", order: 0, parentSlug: null, hidden: false },
];

const STARTER_HOME_PAGE = {
  slug: "home",
  title: "Home",
  headerStyle: "banner",
  updatedAt: "2026-12-14T00:00:00Z",
  blocks: [
    { id: "b1", type: "heading", content: "Welcome to Baseplate Fighting Games" },
    { id: "b2", type: "text", content: "Explore weapons, gear walls, and baseplate arenas." },
    { id: "b3", type: "image", content: "https://example.com", caption: "Main Baseplate" },
    { id: "b4", type: "game-card", title: "Linked Sword", stats: "Damage: 25 | Speed: Fast", content: "Classic starter melee weapon." },
    { id: "b5", type: "button", content: "Browse Weapons", url: "?page=weapons" },
    { id: "b6", type: "youtube", url: "https://youtube.com" },
    { id: "b7", type: "divider" },
  ],
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

function corsResponse(status = 204) {
  return new Response(null, { status, headers: CORS_HEADERS });
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isAuthorized(request, env) {
  if (!env?.EDITOR_PASSWORD) return false;
  const authorization = request.headers.get("Authorization") || "";
  return authorization === `Bearer ${env.EDITOR_PASSWORD}`;
}

function authFailure(request, env) {
  if (!env?.EDITOR_PASSWORD) {
    return jsonResponse({ error: "Editor authentication is not configured" }, 500);
  }
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  return null;
}

function sanitizeSlug(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function normalizePagesList(value) {
  if (!Array.isArray(value)) return clone(DEFAULT_PAGES_LIST);

  const seen = new Set();
  return value
    .filter((item) => item && typeof item === "object")
    .map((item, index) => {
      const slug = sanitizeSlug(item.slug);
      if (!slug || seen.has(slug)) return null;
      seen.add(slug);
      return {
        slug,
        title: typeof item.title === "string" && item.title.trim() ? item.title.trim() : slug,
        order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
        parentSlug: item.parentSlug ? sanitizeSlug(item.parentSlug) || null : null,
        hidden: Boolean(item.hidden),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new Error("Invalid JSON body");
  }
}

async function getSiteConfig(env) {
  if (!env?.SITE_KV) return clone(DEFAULT_SITE_CONFIG);
  try {
    const saved = await env.SITE_KV.get("site_config", "json");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      return clone(DEFAULT_SITE_CONFIG);
    }
    return { ...clone(DEFAULT_SITE_CONFIG), ...saved };
  } catch {
    return clone(DEFAULT_SITE_CONFIG);
  }
}

async function getPagesList(env) {
  if (!env?.SITE_KV) return clone(DEFAULT_PAGES_LIST);
  try {
    const saved = await env.SITE_KV.get("pages_list", "json");
    return normalizePagesList(saved);
  } catch {
    return clone(DEFAULT_PAGES_LIST);
  }
}

async function handleInit(env) {
  const [siteConfig, pagesList] = await Promise.all([
    getSiteConfig(env),
    getPagesList(env),
  ]);
  return jsonResponse({ siteConfig, pagesList });
}

async function handleGetPage(url, env) {
  const slug = sanitizeSlug(url.searchParams.get("slug") || "home");
  if (!slug) return jsonResponse({ error: "Slug is required" }, 400);
  if (!env?.SITE_KV) {
    if (slug === "home") return jsonResponse(clone(STARTER_HOME_PAGE));
    return jsonResponse({ error: "Page not found" }, 404);
  }

  let page;
  try {
    page = await env.SITE_KV.get(`page:${slug}`, "json");
  } catch (error) {
    return jsonResponse({ error: "Failed to read page", details: error.message }, 500);
  }

  if (!page) {
    if (slug === "home") return jsonResponse(clone(STARTER_HOME_PAGE));
    return jsonResponse({ error: "Page not found" }, 404);
  }

  return jsonResponse({
    ...page,
    slug: sanitizeSlug(page.slug || slug),
  });
}

async function handleLogin(request, env) {
  if (!env?.EDITOR_PASSWORD) {
    return jsonResponse({ error: "Editor authentication is not configured" }, 500);
  }
  return isAuthorized(request, env)
    ? jsonResponse({ ok: true })
    : jsonResponse({ error: "Unauthorized" }, 401);
}

async function handleSavePage(request, env) {
  const authError = authFailure(request, env);
  if (authError) return authError;
  if (!env?.SITE_KV) {
    return jsonResponse({ error: "SITE_KV binding is not configured" }, 500);
  }

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    return jsonResponse({ error: error.message }, 400);
  }

  const pageInput = body.page && typeof body.page === "object" ? body.page : body;
  const rawSlug = pageInput.slug || body.slug;
  const slug = sanitizeSlug(rawSlug);
  if (!slug) return jsonResponse({ error: "A valid page slug is required" }, 400);
  if (!Array.isArray(pageInput.blocks)) {
    return jsonResponse({ error: "blocks must be an array" }, 400);
  }

  const title =
    typeof pageInput.title === "string" && pageInput.title.trim()
      ? pageInput.title.trim()
      : typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : slug;

  const allowedHeaderStyles = new Set(["banner", "compact", "title-only"]);
  const headerStyle = allowedHeaderStyles.has(pageInput.headerStyle)
    ? pageInput.headerStyle
    : "banner";

  const page = {
    slug,
    title,
    headerStyle,
    updatedAt: new Date().toISOString(),
    blocks: pageInput.blocks,
  };

  let pagesList = await getPagesList(env);
  const existing = pagesList.find((item) => item.slug === slug);
  const metadata = body.pageMeta && typeof body.pageMeta === "object"
    ? body.pageMeta
    : body;
  const pageEntry = {
    slug,
    title,
    order: existing?.order ?? (Number.isFinite(Number(metadata.order)) ? Number(metadata.order) : pagesList.length),
    parentSlug: metadata.parentSlug ? sanitizeSlug(metadata.parentSlug) || null : (existing?.parentSlug ?? null),
    hidden: typeof metadata.hidden === "boolean" ? metadata.hidden : (existing?.hidden ?? false),
  };

  pagesList = existing
    ? pagesList.map((item) => item.slug === slug ? pageEntry : item)
    : [...pagesList, pageEntry];
  pagesList = normalizePagesList(pagesList);

  try {
    await env.SITE_KV.put(`page:${slug}`, JSON.stringify(page));
    await env.SITE_KV.put("pages_list", JSON.stringify(pagesList));
  } catch (error) {
    return jsonResponse({ error: "Failed to save page", details: error.message }, 500);
  }

  return jsonResponse({ ok: true, page, pagesList });
}

async function handleSaveSite(request, env) {
  const authError = authFailure(request, env);
  if (authError) return authError;
  if (!env?.SITE_KV) {
    return jsonResponse({ error: "SITE_KV binding is not configured" }, 500);
  }

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    return jsonResponse({ error: error.message }, 400);
  }

  const currentConfig = await getSiteConfig(env);
  const configInput = body.siteConfig && typeof body.siteConfig === "object"
    ? body.siteConfig
    : body;

  const siteConfig = { ...currentConfig };
  if (typeof configInput.siteTitle === "string") siteConfig.siteTitle = configInput.siteTitle;
  if (typeof configInput.theme === "string") siteConfig.theme = configInput.theme;
  if (typeof configInput.accentColor === "string") siteConfig.accentColor = configInput.accentColor;
  if (typeof configInput.fontPreset === "string") siteConfig.fontPreset = configInput.fontPreset;

  let pagesList = await getPagesList(env);
  if (Object.prototype.hasOwnProperty.call(body, "pagesList")) {
    pagesList = normalizePagesList(body.pagesList);
  }

  try {
    await env.SITE_KV.put("site_config", JSON.stringify(siteConfig));
    await env.SITE_KV.put("pages_list", JSON.stringify(pagesList));
  } catch (error) {
    return jsonResponse({ error: "Failed to save site", details: error.message }, 500);
  }

  return jsonResponse({ ok: true, siteConfig, pagesList });
}

async function handleDeletePage(request, url, env) {
  const authError = authFailure(request, env);
  if (authError) return authError;
  if (!env?.SITE_KV) {
    return jsonResponse({ error: "SITE_KV binding is not configured" }, 500);
  }

  let body = {};
  const contentType = request.headers.get("Content-Type") || "";
  if (contentType.includes("application/json")) {
    try {
      body = await readJson(request);
    } catch (error) {
      return jsonResponse({ error: error.message }, 400);
    }
  }
  const slug = sanitizeSlug(body.slug || url.searchParams.get("slug"));
  if (!slug) return jsonResponse({ error: "A valid page slug is required" }, 400);
  if (slug === "home") {
    return jsonResponse({ error: "The home page cannot be deleted" }, 400);
  }

  try {
    await env.SITE_KV.delete(`page:${slug}`);
  } catch (error) {
    return jsonResponse({ error: "Failed to delete page", details: error.message }, 500);
  }

  const pagesList = normalizePagesList(await getPagesList(env)).filter((item) => item.slug !== slug);
  try {
    await env.SITE_KV.put("pages_list", JSON.stringify(pagesList));
  } catch (error) {
    return jsonResponse({ error: "Failed to update page navigation", details: error.message }, 500);
  }

  return jsonResponse({ ok: true, slug, pagesList });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") return corsResponse();
    if (path === "/api/init" && request.method === "GET") return handleInit(env);
    if (path === "/api/page" && request.method === "GET") return handleGetPage(url, env);
    if (path === "/api/login" && request.method === "POST") return handleLogin(request, env);
    if (path === "/api/save-page" && request.method === "POST") return handleSavePage(request, env);
    if (path === "/api/save-site" && request.method === "POST") return handleSaveSite(request, env);
    if (path === "/api/delete-page" && request.method === "POST") return handleDeletePage(request, url, env);

    return jsonResponse({ error: "Not found" }, 404);
  },
};