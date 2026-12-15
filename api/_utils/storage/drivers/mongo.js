// MongoDB node driver: one mongoose connection per node, usage from db.stats().
import dns from 'node:dns';
if (process.platform === 'win32') { try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch { /* ignore */ } }
export const MODELS_NOTE = 'collections are created lazily by the purpose adapters';

export async function connect(secret) {
  const { default: mongoose } = await import('mongoose');
  const conn = await mongoose.createConnection(secret.uri, { maxPoolSize: 8, serverSelectionTimeoutMS: 8000, socketTimeoutMS: 30000 }).asPromise();
  return {
    kind: 'mongo', conn, mongoose,
    async ping() { await conn.db.admin().command({ ping: 1 }); return true; },
    async usage() {
      const s = await conn.db.stats();
      // Atlas M0 counts uncompressed logical dataSize + indexSize toward the 512 MB quota (not compressed storageSize).
      return { usedBytes: Math.round(Math.max(s.dataSize || 0, s.storageSize || 0) + (s.indexSize || 0)), items: s.objects || 0, exact: true };
    },
    async isEmpty() { return (await conn.db.listCollections({}, { nameOnly: true }).toArray()).filter((c) => !c.name.startsWith('system.')).length === 0; },
    async close() { await conn.close().catch(() => {}); },
  };
}
