// Upstash Vector node driver (REST url + token).
export async function connect(secret) {
  const { Index } = await import('@upstash/vector');
  const index = new Index({ url: secret.url, token: secret.token });
  return {
    kind: 'vector', index,
    async ping() { await index.info(); return true; },
    async usage() { const i = await index.info(); return { usedBytes: Number(i.indexSize || 0), items: Number(i.vectorCount || 0) + Number(i.pendingVectorCount || 0), exact: true, dimension: i.dimension }; },
    async isEmpty() { const i = await index.info(); return !Number(i.vectorCount || 0); },
    async close() {},
  };
}
