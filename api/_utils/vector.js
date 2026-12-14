// Upstash Vector over REST. Works with BOTH index kinds:
//  - index created WITH an Upstash embedding model  -> we send raw `data` and Upstash embeds it
//  - index created WITHOUT a model (plain vectors)   -> we embed with Gemini at the index dimension
import { embed } from './gemini.js';

const URL_ = () => (process.env.UPSTASH_VECTOR_REST_URL || '').replace(/\/+$/, '');
const TOKEN = () => process.env.UPSTASH_VECTOR_REST_TOKEN;
let infoCache = null;

export const vectorConfigured = () => !!(URL_() && TOKEN());

async function call(path, body, method = 'POST') {
  const res = await fetch(`${URL_()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN()}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`Vector ${res.status}: ${(await res.text().catch(() => '')).slice(0, 160)}`);
  return (await res.json()).result;
}

async function info() {
  if (infoCache) return infoCache;
  const r = await call('/info', undefined, 'GET');
  const dense = r?.denseIndex || {};
  infoCache = { dimension: dense.dimension || r?.dimension, builtIn: !!(dense.embeddingModel || r?.embeddingModel) };
  return infoCache;
}

const ns = (owner) => `/${encodeURIComponent(owner)}`; // one namespace per user / sync group => hard isolation

/** items: [{ id, text, meta }] */
export async function upsert(owner, items) {
  const i = await info();
  let payload;
  if (i.builtIn) {
    payload = items.map((x) => ({ id: x.id, data: x.text, metadata: x.meta }));
  } else {
    const vecs = await embed(items.map((x) => x.text), { dim: i.dimension });
    payload = items.map((x, k) => ({ id: x.id, vector: vecs[k], metadata: x.meta }));
  }
  return call(`/upsert${ns(owner)}`, payload);
}

export async function query(owner, text, topK = 8) {
  const i = await info();
  const q = i.builtIn
    ? { data: text, topK, includeMetadata: true }
    : { vector: (await embed([text], { dim: i.dimension, task: 'RETRIEVAL_QUERY' }))[0], topK, includeMetadata: true };
  return call(`/query${ns(owner)}`, q);
}

export const remove = (owner, ids) => call(`/delete${ns(owner)}`, ids);
export const resetNamespace = (owner) => call(`/reset${ns(owner)}`, undefined, 'POST');
