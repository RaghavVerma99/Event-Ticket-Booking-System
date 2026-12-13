import type { ApiError } from "./types";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function parseJsonSafe(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function notifyUnauthorized(path: string) {
  if (
    path.startsWith("/api/auth/me") ||
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/register")
  ) {
    return;
  }
  setAuthToken(null);
  unauthorizedHandler?.();
}

async function handleError(res: Response, path: string): Promise<never> {
  const data = await parseJsonSafe(res);
  const err = data as ApiError | null;
  if (res.status === 401) notifyUnauthorized(path);
  throw new ApiRequestError(
    res.status,
    err?.error?.code ?? "UNKNOWN_ERROR",
    err?.error?.message ?? `Request failed (${res.status})`,
    err?.error?.details,
  );
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (res.status === 204) return undefined as T;

  if (!res.ok) {
    return handleError(res, path);
  }
  const data = await parseJsonSafe(res);
  return data as T;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export async function apiPage<T>(path: string): Promise<Page<T>> {
  const headers = new Headers();
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);
  const res = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: "include",
  });
  if (res.status === 204) return { items: [], total: 0, page: 1, limit: 0 };
  if (!res.ok) {
    return handleError(res, path);
  }
  const data = await parseJsonSafe(res);
  const items = Array.isArray(data) ? (data as T[]) : [];
  const totalHeader = res.headers.get("X-Total-Count");
  const pageHeader = res.headers.get("X-Page");
  const limitHeader = res.headers.get("X-Limit");
  return {
    items,
    total: totalHeader ? Number(totalHeader) : items.length,
    page: pageHeader ? Number(pageHeader) : 1,
    limit: limitHeader ? Number(limitHeader) : items.length,
  };
}
