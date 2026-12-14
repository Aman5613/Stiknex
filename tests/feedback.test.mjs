import assert from 'node:assert/strict';
import { mock } from 'node:test';
// pure validation paths (no DB needed): honeypot + too-short + bad email
const { default: h, __setMailer } = await import('../api/_utils/feedbackHandler.js');
const mk = () => { const r = { code: 0, json(o) { this.out = o; return this; }, status(c) { this.code = c; return this; } }; return r; };
let r = mk(); await h('feedback-send', { method: 'POST', headers: {}, body: { message: 'hi' } }, r); assert.equal(r.code, 400);
r = mk(); await h('feedback-send', { method: 'POST', headers: {}, body: { message: 'long enough message', email: 'bad' } }, r); assert.equal(r.code, 400);
r = mk(); await h('feedback-send', { method: 'POST', headers: {}, body: { message: 'long enough message', website: 'bot' } }, r); assert.equal(r.out.success, true);
r = mk(); await h('feedback-list', { method: 'GET', headers: {}, query: {} }, r); assert.equal(r.code, 401);
r = mk(); await h('feedback-send', { method: 'GET', headers: {} }, r); assert.equal(r.code, 405);
console.log('feedback tests ok');
process.exit(0);
