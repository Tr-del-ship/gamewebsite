import { apiFetch, formatSlug } from "./shared.js";
import { renderNavbar } from "./navbar.js";
import { renderBlocks } from "./blocks.js";

const DEFAULT_SITE_CONFIG = {
  siteTitle: "Baseplate Fighting Games",
  theme: "classic-baseplate",
  accentColor: "#3b82f6",
  fontPreset: "modern",
};

const ALLOWED_THEMES = new Set(["classic-baseplate", "dark-arena", "neon-lobby"]);
const ALLOWED_FONTS = new Set(["modern", "classic", "arcade"]);

function showMessage(container, message, isError = false) {
  const notice = document.createElement("p");
  notice.className = `status-message${isError ? " status-message--error" : ""}`;
  notice.textContent = message;
  container.replaceChildren(notice);
}

function applySiteConfig(config) {
  const settings = {
    ...DEFAULT_SITE_CONFIG,
    ...(config || {}),
    siteTitle:
      typeof config?.siteTitle === "string" && config.siteTitle.trim()
        ? config.siteTitle.trim()
        : DEFAULT_SITE_CONFIG.siteTitle,
  };
  const theme = ALLOWED_THEMES.has(settings.theme) ? settings.theme : DEFAULT_SITE_CONFIG.theme;
  const font = ALLOWED_FONTS.has(settings.fontPreset) ? settings.fontPreset : DEFAULT_SITE_CONFIG.fontPreset;
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.remove(...[...ALLOWED_FONTS].map((name) => `font-${name}`));
  document.documentElement.classList.add(`font-${font}`);
  if (typeof settings.accentColor === "string" && CSS.supports("color", settings.accentColor)) {
    document.documentElement.style.setProperty("--accent-color", settings.accentColor);
  }
  document.title = settings.siteTitle
    ? `${settings.siteTitle} | Baseplate Fighting Games`
    : "Baseplate Fighting Games";
  return settings;
}

function currentPageSlug() {
  const requested = new URLSearchParams(window.location.search).get("page") || "home";
  return formatSlug(requested) || "home";
}

function showNotFound(container, slug) {
  const heading = document.createElement("h2");
  heading.textContent = "Page not found";
  const message = document.createElement("p");
  message.textContent = `There is no published page for "${slug}".`;
  const home = document.createElement("a");
  home.href = "?page=home";
  home.textContent = "Return to Home";
  const notice = document.createElement("section");
  notice.className = "status-message status-message--error";
  notice.append(heading, message, home);
  container.replaceChildren(notice);
}

async function loadViewer() {
  const navbar = document.getElementById("site-navbar");
  const pageHeader = document.getElementById("page-header");
  const pageTitle = document.getElementById("page-title");
  const pageContent = document.getElementById("page-content");
  if (!navbar || !pageHeader || !pageTitle || !pageContent) {
    throw new Error("The page viewer markup is incomplete.");
  }

  try {
    const initialData = await apiFetch("/api/init");
    const settings = applySiteConfig(initialData.siteConfig);
    const slug = currentPageSlug();
    renderNavbar(navbar, initialData.pagesList, settings.siteTitle, slug);

    let page;
    try {
      page = await apiFetch(`/api/page?slug=${encodeURIComponent(slug)}`);
    } catch (error) {
      if (error.status === 404) {
        pageHeader.hidden = true;
        showNotFound(pageContent, slug);
        return;
      }
      throw error;
    }

    pageTitle.textContent = typeof page.title === "string" ? page.title : settings.siteTitle;
    pageHeader.className = `page-header page-header--${["banner", "compact", "title-only"].includes(page.headerStyle) ? page.headerStyle : "banner"}`;
    document.title = `${pageTitle.textContent} | ${settings.siteTitle}`;
    renderBlocks(pageContent, page.blocks);
    if (!pageContent.childElementCount) {
      showMessage(pageContent, "This page does not have any content yet.");
    }
  } catch (error) {
    console.error("Unable to load the page:", error);
    showMessage(pageContent, `Unable to load this page. ${error.message}`, true);
    pageTitle.textContent = "Unable to load page";
  }
}

loadViewer();