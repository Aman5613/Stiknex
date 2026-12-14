# Stiknex clone-service

Copies a **public** website into a ZIP (HTML, CSS, JS, images, fonts, links rewritten to local files).
It runs as its own small service because JavaScript-rendered sites need a headless browser and a few minutes
of runtime, which Vercel Hobby cannot provide.

## What it will NOT do (by design, not configurable)
| Situation | What happens |
|---|---|
| Login / password / OTP / SSO / HTTP 401 | Job ends as `blocked` (`auth`) with a plain-language message. No login is attempted. |
| CAPTCHA, "Just a moment…", DataDome, PerimeterX, Incapsula, Akamai block pages | `blocked` (`captcha` / `bot-protection`). Nothing is solved or evaded. |
| DRM / EME video, HLS/DASH streams | Skipped and listed in the report. Nothing is decrypted. |
| `robots.txt` disallows the start page | `blocked` (`robots`). Disallowed sub-pages are not crawled. |
| localhost, private IPs, cloud metadata (169.254.169.254), odd ports/schemes | Refused (SSRF guard, enforced again at connect time, so DNS-rebinding and redirects can't bypass it). |

A copyright notice is shown to the user, must be acknowledged before a job starts, and is written into the ZIP.

## Modes
* `static` – plain HTTP fetch (fast, no browser needed).
* `render` – real Chromium (Playwright): runs the page's JavaScript, scrolls to load lazy images, saves the finished page + every file it loaded.
* `auto` (default) – static first; switches to `render` if the page looks like an empty JS shell.

Limits (defaults): 25 pages (max 100), depth 2 (max 4), 100 MB, 25 MB per file, 1500 files, 4 minutes, 2 jobs at once, 4 jobs/user/hour.
`robots.txt` is applied to pages that are crawled; files a browser needs to display an allowed page (CSS, images, fonts) are fetched like a browser would.

## Deploy (any Docker host: Fly.io, Railway, Render, a VPS, Cloud Run)
```bash
cd clone-service
docker build -t stiknex-clone .
docker run -p 8080:8080 -e CLONE_TOKEN_SECRET=<40+ random chars> stiknex-clone
```
Then in **Vercel → Environment Variables**: `CLONE_SERVICE_URL=https://<your-host>` and the same `CLONE_TOKEN_SECRET`, redeploy.
Health check: `GET /healthz` → `{ ok, render, configured }` (`render:false` means Chromium is missing: only `static` works).

Run without Docker: `npm install && npx playwright-core install chromium && CLONE_TOKEN_SECRET=... node src/server.js`.

## API (called by the browser directly with the 10-minute token from `/api/auth?action=clone-ticket`)
* `POST /v1/jobs` `{ url, mode?, maxPages?, maxDepth?, acknowledgeCopyright: true }` → `202 { id, status }`
* `GET /v1/jobs/:id` → `{ status: running|done|blocked|failed, progress, kind?, message?, report? }`
* `GET /v1/jobs/:id/zip` → the ZIP (only when `done`)

## Tests
`npm test` (24 tests: copy fidelity, protected-site refusal, robots, SSRF, auth, limits, full API flow).
The Chromium path (`render` mode) needs a browser and is not covered by `npm test`; try it on the deployed service with a JS-only page.
