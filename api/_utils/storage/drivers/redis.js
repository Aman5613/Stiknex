// Upstash Redis node driver (REST url + token). Used as a cache layer, so loss of a node is harmless.
export async function connect(secret) {
  const { Redis } = await import('@upstash/redis');
  const r = new Redis({ url: secret.url, token: secret.token, retry: false });
  return {
    kind: 'redis', redis: r,
    async ping() { return (await r.ping()) === 'PONG'; },
    async usage() {
      const items = await r.dbsize();
      let used = 0;
      try { const m = /used_memory:(\d+)/.exec(String(await r.info?.() || '')); if (m) used = Number(m[1]); } catch { /* INFO not available */ }
      return { usedBytes: used || items * 1024, items, exact: !!used };
    },
    async isEmpty() { return (await r.dbsize()) === 0; },
    async close() {},
  };
}
