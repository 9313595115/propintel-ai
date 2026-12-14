/**
 * API client. Every call to the FastAPI backend goes through here.
 * The login token is attached automatically. Secrets never live in the frontend.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const TOKEN_KEY = "pi_token";

export class ApiError extends Error {
  /** For validation errors (422): plain-language message per field name, so forms can show it beside the field. */
  public fields: Record<string, string> = {};
  constructor(public status: number, message: string, fields?: Record<string, string>) {
    super(message);
    if (fields) this.fields = fields;
  }
}

function fieldsFrom(body: any): Record<string, string> {
  const d = body?.detail;
  if (!Array.isArray(d)) return {};
  return Object.fromEntries(d.filter((e: any) => Array.isArray(e?.loc))
    .map((e: any) => [String(e.loc[e.loc.length - 1]), friendlyFieldError(e)]));
}

export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

/** Turn a server validation error into plain language (e.g. no technical email-validator text). */
function friendlyFieldError(e: any): string {
  const field = Array.isArray(e?.loc) ? String(e.loc[e.loc.length - 1]) : "";
  if (field === "email") return "Please enter a valid email address.";
  return String(e?.msg || e).replace(/^Value error, /, "");
}

function messageFrom(body: any, status: number): string {
  const d = body?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map(friendlyFieldError).join(" · ");
  if (status >= 500) return "Something went wrong on the server. Please try again.";
  return `Request failed (${status}).`;
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method || (opts.body !== undefined || opts.form ? "POST" : "GET"),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  } catch {
    throw new ApiError(0, `Can't reach the PropIntel API at ${API_URL}. Is the backend running?`);
  }
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text();
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("pi:unauthorized"));
    throw new ApiError(res.status, messageFrom(body, res.status), fieldsFrom(body));
  }
  return body as T;
}

/** Download a protected file (e.g. PDF report) using the auth token. */
export async function download(path: string, filename: string) {
  const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError(res.status, "Download failed.");
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
