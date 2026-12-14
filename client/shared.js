const LOCAL_WORKER_URL = "http://localhost:8787";

function getLocalWorkerUrl(locationLike) {
  const { hostname, protocol } = locationLike;
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    return LOCAL_WORKER_URL;
  }

  const codespacesMatch = hostname.match(/-(\d+)(\.app)?\.github\.dev$/i);
  if (codespacesMatch) {
    const suffix = codespacesMatch[2] || "";
    return `${protocol}//${hostname.replace(/-\d+(\.app)?\.github\.dev$/i, `-8787${suffix}.github.dev`)}`;
  }

  return null;
}

const globalWorkerUrl = typeof globalThis.WORKER_URL === "string" ? globalThis.WORKER_URL.trim() : "";
const metaWorkerUrl = document.querySelector('meta[name="worker-url"]')?.content.trim() || "";

export const WORKER_URL = (globalWorkerUrl || metaWorkerUrl).replace(/\/+$/, "");
export const API_BASE_URL =
  getLocalWorkerUrl(window.location) || WORKER_URL || window.location.origin;

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function bearerAuthHeaders(token, headers = {}) {
  const result = new Headers(headers);
  if (token) result.set("Authorization", `Bearer ${token}`);
  return result;
}

export function formatSlug(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export async function apiFetch(path, options = {}) {
  const { token, headers, body, ...fetchOptions } = options;
  const requestHeaders = bearerAuthHeaders(token, headers);
  let requestBody = body;

  if (body !== undefined && body !== null && typeof body !== "string" && !(body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(new URL(path, `${API_BASE_URL}/`), {
    ...fetchOptions,
    headers: requestHeaders,
    body: requestBody,
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError(`The API returned an invalid response (${response.status}).`, response.status);
  }

  if (!response.ok) {
    const message = typeof result?.error === "string" ? result.error : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, result?.details);
  }
  return result;
}