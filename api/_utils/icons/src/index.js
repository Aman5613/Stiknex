import { app, ready } from './app.js';
import { config } from './config.js';
import { startUsageFlush } from './lib/usage.js';
import { searchIcons } from './lib/search.js';

await ready();
startUsageFlush();
app.listen(config.port, () => {
  console.log(`Stiknex Icons API + CDN on ${config.publicUrl} (port ${config.port})`);
  warmUp();
});

// Pre-compute the first screens so the first visitor never waits: first page, every top category, common searches.
async function warmUp() {
  const t0 = Date.now();
  const jobs = [{ q: '', limit: 80 }, { q: '', limit: 80, page: 2 }, { q: '', limit: 80, type: 'brand' }, { q: '', limit: 80, type: 'color' }, { q: '', limit: 80, dim: '3d' }];
  for (const q of ['arrow', 'user', 'home', 'search', 'heart', 'star', 'mail', 'settings', 'github', 'google', 'apple', 'chart', 'cart', 'check', 'close', 'menu', 'phone', 'camera', 'cloud', 'lock']) jobs.push({ q, limit: 80 });
  for (const j of jobs) await searchIcons(j).catch(() => {});
  console.log(`warm-up done (${Date.now() - t0} ms)`);
}
