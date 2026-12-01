import 'server-only';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:8080';

/** Server-side fetch of public API data (no user cookies). Returns null on 404. */
export async function serverGet<T>(path: string, revalidateSeconds = 30): Promise<T | null> {
  try {
    const res = await fetch(`${API}/api${path}`, { next: { revalidate: revalidateSeconds } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    console.error('serverGet failed', path, e);
    return null;
  }
}
