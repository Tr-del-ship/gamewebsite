function text(value) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function isAllowedUrl(value) {
  return /^(https?:\/\/|[?]page=)/i.test(value.trim());
}

function createSafeLink(value, label, className) {
  const url = text(value).trim();
  if (!isAllowedUrl(url)) return null;

  const link = document.createElement("a");
  link.className = className;
  link.href = url;
  link.textContent = label;
  if (/^https?:\/\//i.test(url)) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
}

function youtubeEmbedUrl(value) {
  let url;
  try {
    url = new URL(text(value).trim());
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let videoId = "";
  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0] || "";
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") videoId = url.searchParams.get("v") || "";
    else if (/^\/(embed|shorts)\/[^/]+/.test(url.pathname)) {
      videoId = url.pathname.split("/")[2] || "";
    }
  }

  return /^[a-zA-Z0-9_-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : null;
}

function createBlockCard() {
  const card = document.createElement("section");
  card.className = "block-card";
  return card;
}

export function renderBlock(block) {
  if (!block || typeof block !== "object") return null;

  switch (block.type) {
    case "heading": {
      const card = createBlockCard();
      const heading = document.createElement("h2");
      heading.className = "block-heading";
      heading.textContent = text(block.content);
      card.append(heading);
      return card;
    }
    case "text": {
      const card = createBlockCard();
      card.classList.add("block-text");
      const paragraph = document.createElement("p");
      paragraph.textContent = text(block.content);
      card.append(paragraph);
      return card;
    }
    case "image": {
      const url = text(block.content).trim();
      if (!/^https?:\/\//i.test(url)) return null;
      const card = document.createElement("figure");
      card.className = "block-card block-image";
      const image = document.createElement("img");
      image.src = url;
      image.alt = text(block.caption) || "Page image";
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      card.append(image);
      if (text(block.caption)) {
        const caption = document.createElement("figcaption");
        caption.textContent = text(block.caption);
        card.append(caption);
      }
      return card;
    }
    case "game-card": {
      const card = createBlockCard();
      card.classList.add("game-card");
      const heading = document.createElement("h2");
      heading.className = "game-card-title";
      heading.textContent = text(block.title);
      card.append(heading);
      if (text(block.stats)) {
        const stats = document.createElement("div");
        stats.className = "game-card-stats";
        stats.textContent = text(block.stats);
        card.append(stats);
      }
      if (text(block.content)) {
        const description = document.createElement("p");
        description.className = "game-card-description";
        description.textContent = text(block.content);
        card.append(description);
      }
      return card;
    }
    case "button": {
      const link = createSafeLink(block.url, text(block.content) || "Open link", "block-button");
      if (!link) return null;
      const card = createBlockCard();
      card.append(link);
      return card;
    }
    case "youtube": {
      const embedUrl = youtubeEmbedUrl(block.url);
      if (!embedUrl) return null;
      const card = createBlockCard();
      card.classList.add("block-video");
      const iframe = document.createElement("iframe");
      iframe.src = embedUrl;
      iframe.title = "YouTube video";
      iframe.loading = "lazy";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      card.append(iframe);
      return card;
    }
    case "divider": {
      const divider = document.createElement("hr");
      divider.className = "block-card block-divider";
      divider.setAttribute("aria-hidden", "true");
      return divider;
    }
    default:
      return null;
  }
}

export function renderBlocks(container, blocks) {
  if (!(container instanceof HTMLElement)) throw new TypeError("Page content container was not found.");
  const fragment = document.createDocumentFragment();
  for (const block of Array.isArray(blocks) ? blocks : []) {
    const element = renderBlock(block);
    if (element) fragment.append(element);
  }
  container.replaceChildren(fragment);
}