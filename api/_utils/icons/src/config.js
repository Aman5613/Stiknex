import { publicSlug } from './lib/sets.js';
import 'dotenv/config';

const list = (v, d = []) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : d);
const port = Number(process.env.PORT || 8787);

export const config = {
  port,
  publicUrl: (process.env.ICONS_PUBLIC_URL || `http://localhost:${port}/icon-api`).replace(/\/$/, ''),
  contactEmail: process.env.ICONS_CONTACT_EMAIL || process.env.CONTACT_EMAIL || 'legal@example.com',
  cloudflare: { zoneId: process.env.CF_ZONE_ID || '', token: process.env.CF_API_TOKEN || '' },
  corsOrigin: process.env.ICONS_CORS_ORIGIN || '*',
  // Databases are NOT configured here any more: they are managed in Admin -> Storage (pool).
  vector: { sets: list(process.env.VECTOR_SETS, ['lucide', 'tabler', 'heroicons', 'heroicons-outline', 'heroicons-solid', 'simple-icons', 'logos']).map(publicSlug) },
  ingestSets: process.env.INGEST_SETS || 'lucide,tabler,heroicons,heroicons-outline,heroicons-solid,simple-icons,logos',
};

// Lower rank = shown first when there is no query / as tie-breaker.
export const SET_RANK = {
  line: 1,
  stroke: 2,
  brand: 3,
  logo: 4,
  clean: 5,
  'clean-outline': 6,
  'clean-solid': 7,
};
export const rankOf = (set) => SET_RANK[set] ?? 100;
export const SET_RE = /^[a-z0-9][a-z0-9-]*$/;
