// Client for the Notepad mail merge (api/_utils/mailHandler.js via /api/auth?action=mail-send|mail-verify).
// The SMTP password / Google App Password is only ever held in memory and sent in the request body.
// It is never written to localStorage; callers may remember the Gmail ADDRESS only.

const API = "/api/auth";

function readCreds() {
  let token = null;
  let identity = null;
  try { token = localStorage.getItem("stiknex_token"); } catch { /* private mode */ }
  try { identity = JSON.parse(localStorage.getItem("stiknex_sync_identity") || "null"); } catch { /* ignore */ }
  return { token, identity };
}

export function hasMailAccess() {
  const { token, identity } = readCreds();
  return !!(token || (identity?.syncGroupId && identity?.deviceToken));
}

async function post(action, body = {}, timeoutMs = 35000) {
  const { token, identity } = readCreds();
  const payload = { ...body };
  if (identity?.syncGroupId && identity?.deviceToken) {
    payload.syncGroupId = identity.syncGroupId;
    payload.deviceId = identity.deviceId;
    payload.deviceToken = identity.deviceToken;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}?action=${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data.code;
      err.data = data; // may hold partial results (sent/failed/results)
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("Sending took too long. Check which emails went out and try again for the rest.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Check the mail credentials without sending anything.
 * @param {{user:string, pass:string, service?:'gmail'|'outlook'|'yahoo'|'custom', host?:string, port?:number, secure?:boolean}} smtp
 * @returns {Promise<{success:true, verified:true}>} rejects with Error (.code 'smtp_auth' | 'smtp_connect' ...)
 */
export function verifyMail(smtp) {
  return post("mail-verify", { smtp });
}

/**
 * Send a (merged) mail to up to 100 recipients.
 * @param {{smtp:object, fromName?:string, subject:string, html:string, text?:string,
 *          recipients:{email:string, fields?:Record<string,string>}[], mergeMode?:boolean,
 *          cc?:string[]|string, bcc?:string[]|string, replyTo?:string}} payload
 * @returns {Promise<{success:true, sent:number, failed:number, skipped:number,
 *          results:{email:string, ok:boolean, error?:string, skipped?:boolean}[], warnings:string[]}>}
 */
export function sendMail(payload) {
  return post("mail-send", payload);
}
