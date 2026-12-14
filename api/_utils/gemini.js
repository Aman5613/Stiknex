// Gemini helper: text generation (optionally with an image) and embeddings. Key is sent in a header, never in the URL.
const MODELS = () => [
  process.env.GEMINI_MODEL,
  'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
].filter(Boolean);
const EMBED_MODELS = () => [process.env.GEMINI_EMBED_MODEL, 'gemini-embedding-001'].filter(Boolean);
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

function key() {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw Object.assign(new Error('GEMINI_API_KEY is not configured'), { status: 503 });
  return k;
}

async function post(url, body, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key() },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } finally { clearTimeout(t); }
}

/** generate({ system, prompt, image:{mimeType,data}, json, temperature, maxTokens }) -> string | object */
export async function generate({ system, prompt, image, json = false, temperature = 0.3, maxTokens = 2048, timeoutMs = 11000 }) {
  const parts = [{ text: prompt }];
  if (image?.data) parts.unshift({ inlineData: { mimeType: image.mimeType || 'image/png', data: image.data } });
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
  };
  let last = null;
  const deadline = Date.now() + timeoutMs + 2500;
  for (const m of MODELS()) {
    const left = deadline - Date.now();
    if (left < 1500) break;
    try {
      const res = await post(`${BASE}/models/${m}:generateContent`, body, Math.min(timeoutMs, left));
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        if (text) return json ? JSON.parse(text) : text;
        last = new Error('Empty AI response');
      } else if (res.status === 429) {
        last = Object.assign(new Error('AI is busy, try again shortly'), { status: 429 });
      } else {
        last = new Error(`Gemini ${res.status}`);
      }
    } catch (e) { last = e; }
  }
  throw last || new Error('AI unavailable');
}

/** embed(texts[], { dim, task }) -> number[][] */
export async function embed(texts, { dim, task = 'RETRIEVAL_DOCUMENT' } = {}) {
  let last = null;
  for (const m of EMBED_MODELS()) {
    try {
      const res = await post(`${BASE}/models/${m}:batchEmbedContents`, {
        requests: texts.map((t) => ({
          model: `models/${m}`,
          content: { parts: [{ text: String(t).slice(0, 8000) }] },
          taskType: task,
          ...(dim ? { outputDimensionality: dim } : {}),
        })),
      }, 12000);
      if (res.ok) {
        const data = await res.json();
        const out = (data.embeddings || []).map((e) => e.values);
        if (out.length === texts.length) return dim ? out.map(norm) : out;
      }
      last = new Error(`Embedding ${res.status}`);
    } catch (e) { last = e; }
  }
  throw last || new Error('Embedding unavailable');
}

// reduced-dimension Gemini embeddings must be re-normalised for cosine similarity
function norm(v) {
  let s = 0; for (const x of v) s += x * x;
  s = Math.sqrt(s) || 1;
  return v.map((x) => x / s);
}
