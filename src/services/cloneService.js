// Client for the website-copy tool. Talks to /api/auth (ticket) and then directly to the clone service.
// No UI is attached here: call startClone() from wherever the tool page lives.
//
//   const job = await startClone('https://example.com', { mode: 'auto', onProgress: console.log });
//   if (job.status === 'done') job.download();         // saves the ZIP
//   if (job.status === 'blocked') alert(job.message);  // login / CAPTCHA / bot protection / robots
import { apiPost } from './aiService';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function cloneStatus() {
  const r = await fetch('/api/auth?action=clone-status');
  return r.json();
}

export async function startClone(url, { mode = 'auto', maxPages = 25, maxDepth = 2, onProgress, signal } = {}) {
  let ticket;
  try { ticket = await apiPost('clone-ticket', {}, 15000); } catch (e) { return { status: 'failed', message: e.message || 'Could not start the copy.' }; }
  const H = { Authorization: `Bearer ${ticket.token}`, 'Content-Type': 'application/json' };
  const base = ticket.serviceUrl;

  const s = await fetch(`${base}/v1/jobs`, { method: 'POST', headers: H, signal, body: JSON.stringify({ url, mode, maxPages, maxDepth, acknowledgeCopyright: true }) });
  const first = await s.json().catch(() => ({}));
  if (!s.ok) return { status: 'failed', message: first.error || 'The copy server refused the request.', notice: ticket.notice };

  let job = first;
  const deadline = Date.now() + 6 * 60 * 1000;
  while (job.status === 'running' && Date.now() < deadline) {
    await sleep(1200);
    const p = await fetch(`${base}/v1/jobs/${first.id}`, { headers: H, signal });
    if (!p.ok) return { status: 'failed', message: 'Lost contact with the copy server.' };
    job = await p.json();
    onProgress?.(job.progress, job);
  }
  if (job.status === 'running') return { status: 'failed', message: 'The copy took too long. Try fewer pages.' };
  job.notice = job.notice || ticket.notice;
  if (job.status === 'done') {
    job.download = async () => {
      const z = await fetch(`${base}/v1/jobs/${first.id}/zip`, { headers: H });
      if (!z.ok) throw new Error('Download failed');
      const blob = await z.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${new URL(url).hostname}-copy.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    };
  }
  return job;
}
