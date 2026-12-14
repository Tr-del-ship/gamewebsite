function createLink(page, currentSlug) {
  const link = document.createElement("a");
  link.className = "nav-link";
  link.href = `?page=${encodeURIComponent(page.slug)}`;
  link.textContent = page.title;
  if (page.slug === currentSlug) link.setAttribute("aria-current", "page");
  return link;
}

function createPageList(pages, currentSlug, level = 0) {
  const list = document.createElement("ul");
  list.className = level === 0 ? "nav-links" : "nav-children";

  for (const page of pages) {
    const item = document.createElement("li");
    item.className = "nav-item";
    const children = orderPages(page.children || []);

    if (children.length === 0) {
      item.append(createLink(page, currentSlug));
    } else {
      item.classList.add("has-children");
      item.append(createLink(page, currentSlug));
      const toggle = document.createElement("button");
      toggle.className = "nav-dropdown-toggle";
      toggle.type = "button";
      toggle.setAttribute("aria-label", `Show pages under ${page.title}`);
      toggle.setAttribute("aria-expanded", "false");

      const chevron = document.createElement("span");
      chevron.className = "nav-chevron";
      chevron.setAttribute("aria-hidden", "true");
      toggle.append(chevron);
      item.append(toggle, createPageList(children, currentSlug, level + 1));
    }

    list.append(item);
  }
  return list;
}

function orderPages(pages) {
  return [...pages].sort((a, b) => {
    const orderDifference = (Number(a.order) || 0) - (Number(b.order) || 0);
    return orderDifference || String(a.title).localeCompare(String(b.title));
  });
}

export function renderNavbar(container, pagesList, siteTitle, currentSlug) {
  if (!(container instanceof HTMLElement)) throw new TypeError("Navbar container was not found.");

  const visiblePages = (Array.isArray(pagesList) ? pagesList : [])
    .filter((page) => page && typeof page.slug === "string" && !page.hidden)
    .map((page) => ({ ...page, children: [] }));
  const pagesBySlug = new Map(visiblePages.map((page) => [page.slug, page]));
  const topLevelPages = [];

  for (const page of visiblePages) {
    const parent = page.parentSlug ? pagesBySlug.get(page.parentSlug) : null;
    if (parent) parent.children.push(page);
    else topLevelPages.push(page);
  }

  const nav = document.createElement("nav");
  nav.className = "site-nav";
  nav.setAttribute("aria-label", "Main navigation");

  const brand = document.createElement("a");
  brand.className = "site-brand";
  brand.href = "?page=home";
  brand.textContent = typeof siteTitle === "string" && siteTitle.trim() ? siteTitle : "Home";
  nav.append(brand);

  const menuToggle = document.createElement("button");
  menuToggle.className = "nav-toggle";
  menuToggle.type = "button";
  menuToggle.setAttribute("aria-label", "Toggle navigation menu");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-controls", "primary-navigation");
  const icon = document.createElement("span");
  icon.className = "nav-toggle-icon";
  icon.setAttribute("aria-hidden", "true");
  menuToggle.append(icon);
  nav.append(menuToggle);

  const links = createPageList(orderPages(topLevelPages), currentSlug);
  links.id = "primary-navigation";

  for (const list of links.querySelectorAll(".nav-children")) {
    const parentItem = list.parentElement;
    const toggle = parentItem?.querySelector(":scope > .nav-dropdown-toggle");
    if (toggle) {
      const childHasCurrent = list.querySelector('[aria-current="page"]');
      if (childHasCurrent) parentItem.classList.add("is-current-parent");
    }
  }

  nav.append(links);
  container.replaceChildren(nav);

  menuToggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-menu-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.addEventListener("click", (event) => {
    const toggle = event.target.closest(".nav-dropdown-toggle");
    if (!toggle) return;
    const item = toggle.closest(".nav-item");
    const isOpen = item.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen) {
      for (const descendant of item.querySelectorAll(".nav-item.is-open")) {
        descendant.classList.remove("is-open");
        descendant.querySelector(":scope > .nav-dropdown-toggle")?.setAttribute("aria-expanded", "false");
      }
    }
  });

  nav.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      for (const item of nav.querySelectorAll(".nav-item.is-open")) {
        item.classList.remove("is-open");
        item.querySelector(":scope > .nav-dropdown-toggle")?.setAttribute("aria-expanded", "false");
      }
      nav.classList.remove("is-menu-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.focus();
    }
  });
}