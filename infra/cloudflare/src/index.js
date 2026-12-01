/**
 * Vault edge proxy on workers.dev.
 *
 * Gives the shared dev stack a stable public URL. Every request (HTTP and WebSocket) is forwarded to the
 * current origin — a Cloudflare quick tunnel to the developer's machine. `scripts/share.sh` updates the
 * ORIGIN secret whenever the tunnel URL changes, so the public URL never does.
 */

const OFFLINE_HTML = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vault — offline</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#071530;color:#f3f6fd;font-family:system-ui,sans-serif">
<div style="text-align:center;padding:24px">
<div style="width:72px;height:72px;margin:0 auto 20px;border:4px solid #c8ff3d;border-radius:50%;box-shadow:0 0 30px #c8ff3d66"></div>
<h1 style="margin:0 0 8px;font-size:22px">The dev server is offline</h1>
<p style="margin:0;color:#a3b4d8">The developer's machine is not sharing right now. Try again later.</p>
</div></body></html>`;

function offline(status = 503) {
  return new Response(OFFLINE_HTML, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const origin = env.ORIGIN;
    if (!origin) return offline();

    const incoming = new URL(request.url);
    const target = new URL(incoming.pathname + incoming.search, origin);

    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-Host', incoming.host);
    headers.set('X-Forwarded-Proto', 'https');

    const init = { method: request.method, headers, redirect: 'manual' };
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;

    try {
      // Upgrade requests are passed through as-is: fetch() returns the 101 response with the WebSocket attached.
      const response = await fetch(target.toString(), init);
      if (response.status === 530 || response.status === 1033) return offline();
      // Rewrite absolute redirects that point at the tunnel host back to the public host.
      const location = response.headers.get('location');
      if (location && location.startsWith(origin)) {
        const rewritten = new Response(response.body, response);
        rewritten.headers.set('location', `${incoming.origin}${location.slice(origin.length)}`);
        return rewritten;
      }
      return response;
    } catch {
      return offline(502);
    }
  },
};
