#!/usr/bin/env node
/**
 * Single-origin dev proxy used for sharing the local stack through a tunnel.
 *   /ws            → API WebSocket (localhost:8080)
 *   everything else → Next.js dev server (localhost:3000), incl. HMR WebSocket
 * No dependencies: plain node:http + node:net.
 */
import http from 'node:http';
import net from 'node:net';

const PORT = Number(process.env.PROXY_PORT ?? 8088);
const WEB = { host: '127.0.0.1', port: 3000 };
const API = { host: '127.0.0.1', port: 8080 };
const target = (url = '/') => (url === '/ws' || url.startsWith('/ws?') || url.startsWith('/ws/') ? API : WEB);

const server = http.createServer((req, res) => {
  const t = target(req.url);
  const upstream = http.request(
    { ...t, path: req.url, method: req.method, headers: { ...req.headers, 'x-forwarded-host': req.headers.host } },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('Upstream not available');
  });
  req.pipe(upstream);
});

// Raw TCP pass-through for WebSocket upgrades.
server.on('upgrade', (req, socket, head) => {
  const t = target(req.url);
  const up = net.connect(t.port, t.host, () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head?.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  const close = () => {
    up.destroy();
    socket.destroy();
  };
  up.on('error', close);
  socket.on('error', close);
});

server.listen(PORT, () => console.log(`dev-proxy listening on http://localhost:${PORT} (web :3000, api /ws :8080)`));
