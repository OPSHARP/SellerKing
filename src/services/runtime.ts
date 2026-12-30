/**
 * Detects pure static CDN hosting (e.g., GitHub Pages or file://) where PHP/Express /api/* endpoints are absent.
 */
export function isStaticOnlyHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith(".github.io") || window.location.protocol === "file:";
}

export async function safeJsonResponse<T>(res: Response): Promise<T | null> {
  if (!res.ok) return null;
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
