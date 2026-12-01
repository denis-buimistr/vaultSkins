'use client';

import { Client } from '@stomp/stompjs';
import { useEffect, useState } from 'react';
import type { LiveDrop } from './types';

/** Explicit env wins; on localhost:3000 talk to the API directly; elsewhere (shared tunnel) use same-origin /ws. */
function wsUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  const { protocol, host, port } = window.location;
  if (port === '3000') return 'ws://localhost:8080/ws';
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
}

/** Subscribes to the public STOMP drop feed; seeds with the latest drops from REST. */
export function useLiveDrops(limit = 24): LiveDrop[] {
  const [drops, setDrops] = useState<LiveDrop[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/live/recent')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: LiveDrop[]) => {
        if (!cancelled) setDrops((prev) => (prev.length ? prev : list.slice(0, limit)));
      })
      .catch(() => undefined);

    const client = new Client({
      brokerURL: wsUrl(),
      reconnectDelay: 4000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
    });
    client.onConnect = () => {
      client.subscribe('/topic/drops', (msg) => {
        const drop = JSON.parse(msg.body) as LiveDrop;
        setDrops((prev) => [drop, ...prev.filter((d) => d.id !== drop.id)].slice(0, limit));
      });
    };
    client.activate();
    return () => {
      cancelled = true;
      void client.deactivate();
    };
  }, [limit]);

  return drops;
}
