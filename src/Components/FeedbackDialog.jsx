import React, { useEffect, useState } from "react";

// Help & Feedback. Two ways to reach the team:
//  1) Email  -> opens the user's mail app addressed to the owner (best for urgent things)
//  2) Direct -> stored in the database, shows up instantly in the admin dashboard and is e-mailed to the owner
const OWNER = "vishal.mall02@outlook.com";
const KINDS = [["feedback", "Feedback"], ["bug", "Bug / not working"], ["idea", "Idea"], ["urgent", "Urgent"]];

export default function FeedbackDialog() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ kind: "feedback", subject: "", message: "", name: "", email: "", website: "" });
  const [state, setState] = useState({ busy: false, msg: "", ok: false });
  useEffect(() => {
    const on = (e) => { setOpen(true); if (e?.detail?.kind) setF((x) => ({ ...x, kind: e.detail.kind })); };
    window.addEventListener("stiknex:feedback", on);
    return () => window.removeEventListener("stiknex:feedback", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  if (!open) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const mailto = () => {
    const s = encodeURIComponent(`[Stiknex ${f.kind}] ${f.subject || ""}`.trim());
    const b = encodeURIComponent(`${f.message}\n\n— ${f.name || ""} ${f.email || ""}\nPage: ${location.href}`);
    window.location.href = `mailto:${OWNER}?subject=${s}&body=${b}`;
  };
  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, msg: "", ok: false });
    try {
      const r = await fetch("/api/auth?action=feedback-send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, page: location.href }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.success === false) throw new Error(j.message || "Could not send. Please try the email option.");
      setState({ busy: false, ok: true, msg: "Thank you! Your message reached the team." });
      setF((x) => ({ ...x, subject: "", message: "" }));
    } catch (err) {
      setState({ busy: false, ok: false, msg: err.message });
    }
  };
  const inp = "w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 px-3 py-2 text-sm";
  return (
    <div data-feedback-open className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Help and feedback" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <form onSubmit={send} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-5 space-y-3 max-h-[92vh] overflow-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Help &amp; Feedback</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-xl leading-none px-2">×</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {KINDS.map(([k, l]) => (
            <button type="button" key={k} onClick={() => setF((x) => ({ ...x, kind: k }))} className={`px-3 py-1 rounded-full text-sm border ${f.kind === k ? "bg-indigo-600 text-white border-indigo-600" : "border-slate-300 dark:border-white/15"}`}>{l}</button>
          ))}
        </div>
        {f.kind === "urgent" && <p className="text-sm rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 p-2">Urgent? Use <b>Email now</b> (opens your mail app) or <b>Send to admin</b> — the admin dashboard is notified instantly.</p>}
        <input className={inp} placeholder="Subject (optional)" value={f.subject} onChange={set("subject")} maxLength={200} />
        <textarea className={inp} rows={5} placeholder="Tell us what happened or what you'd like…" value={f.message} onChange={set("message")} maxLength={5000} required />
        <div className="grid grid-cols-2 gap-2">
          <input className={inp} placeholder="Your name" value={f.name} onChange={set("name")} maxLength={120} />
          <input className={inp} type="email" placeholder="Your email (for reply)" value={f.email} onChange={set("email")} maxLength={254} />
        </div>
        <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} style={{ position: "absolute", left: "-9999px", height: 0, width: 0, opacity: 0 }} />
        {state.msg && <p role="status" className={`text-sm ${state.ok ? "text-emerald-600" : "text-rose-600"}`}>{state.msg}</p>}
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={mailto} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-sm">Email now</button>
          <button type="submit" disabled={state.busy || f.message.trim().length < 5} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm disabled:opacity-50">{state.busy ? "Sending…" : "Send to admin"}</button>
        </div>
      </form>
    </div>
  );
}
