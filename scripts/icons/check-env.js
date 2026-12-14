/** Connectivity check for every service.  npm run check */
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { cache } from '../../api/_utils/icons/src/db/redis.js';
import { vec } from '../../api/_utils/icons/src/db/vector.js';

const row = (n, ok, extra = '') => console.log(`${ok ? 'OK  ' : 'FAIL'}  ${n.padEnd(22)} ${extra}`);
try { await initMongo(); row('MongoDB main', true, 'MONGODB_URI'); row('Icon nodes', true, `${await db.Icon.estimatedDocumentCount()} icons`); } catch (e) { row('MongoDB', false, e.message); }
try { await cache.set('sx:ping', 1, 10); row('Redis', true, cache.enabled ? 'upstash' : 'in-memory fallback'); } catch (e) { row('Redis', false, e.message); }
try { await vec.prime(); row('Vector', vec.on, vec.on ? (await vec.info()).length + ' node(s)' : 'no vector node added (Admin -> Storage)'); } catch (e) { row('Vector', false, e.message); }
process.exit(0);
