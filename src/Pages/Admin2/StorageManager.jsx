import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Database, Plus, Trash2, RefreshCw, ShieldCheck, ArrowRightLeft, Lock, Unlock, History, X, CheckCircle2, AlertTriangle } from "lucide-react";

// Storage Manager: the app has ONE configured database (MONGODB_URI). Every other database (icons / fonts / css classes,
// vector indexes, caches) is added here. One database = one kind (mongo | vector | redis) and one purpose.
// Every change needs a fresh authenticator code; deleting also needs the database name typed.
const PURPOSES = { icons: "Icons", fonts: "Fonts", classes: "CSS Classes" };
const KINDS = { mongo: "MongoDB", vector: "Upstash Vector", redis: "Upstash Redis (cache)" };
const token = () => localStorage.getItem("stkx_admin_token") || sessionStorage.getItem("stkx_admin_token") || "";

async function api(action, body, method = "POST") {
  const r = await fetch(`/api/auth?action=${action}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` }, body: method === "GET" ? undefined : JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(j.message || `Request failed (${r.status})`);
  return j;
}

const Bar = ({ pct, tone }) => (
  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100}>
    <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${pct ?? 0}%` }} />
  </div>
);

function TotpField({ value, onChange }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">Authenticator code</span>
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" aria-label="Authenticator code"
        className="mt-1 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-3 py-2 tracking-[0.4em] font-mono" />
    </label>
  );
}

function Modal({ title, onClose, children }) {
  useEffect(() => { const h = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">{title}</h3><button onClick={onClose} aria-label="Close" className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

const inputCls = "mt-1 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-3 py-2";

function AddDialog({ onClose, onDone, initialPurpose }) {
  const [f, setF] = useState({ name: "", purpose: initialPurpose || "icons", kind: "mongo", uri: "", url: "", token: "", limitMB: 450, totp: "" });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null); const [test, setTest] = useState(null);
  const secret = f.kind === "mongo" ? { uri: f.uri.trim() } : { url: f.url.trim(), token: f.token.trim() };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const runTest = async () => { setBusy(true); setTest(null); try { const r = await api("storage-test", { kind: f.kind, purpose: f.purpose, secret }); setTest(r); } catch (e) { setTest({ ok: false, message: e.message }); } setBusy(false); };
  const submit = async () => { setBusy(true); setMsg(null); try { await api("storage-add", { name: f.name, purpose: f.purpose, kind: f.kind, secret, limitMB: Number(f.limitMB), totp: f.totp }); onDone(); } catch (e) { setMsg(e.message); setF((x) => ({ ...x, totp: "" })); } setBusy(false); };
  return (
    <Modal title="Add database" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label className="col-span-2"><span className="font-medium">Name (small letters, digits, -)</span><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} placeholder="icons-mongo-1" /></label>
        <label><span className="font-medium">What will it store?</span><select className={inputCls} value={f.purpose} onChange={set("purpose")}>{Object.entries(PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label><span className="font-medium">Type</span><select className={inputCls} value={f.kind} onChange={set("kind")}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {f.kind === "mongo" ? (
          <label className="col-span-2"><span className="font-medium">MongoDB connection string</span><input className={inputCls} value={f.uri} onChange={set("uri")} placeholder="mongodb+srv://user:pass@cluster.mongodb.net/dbname" autoComplete="off" /></label>
        ) : (<>
          <label className="col-span-2"><span className="font-medium">REST URL</span><input className={inputCls} value={f.url} onChange={set("url")} placeholder="https://xxxx.upstash.io" autoComplete="off" /></label>
          <label className="col-span-2"><span className="font-medium">REST token</span><input type="password" className={inputCls} value={f.token} onChange={set("token")} autoComplete="off" /></label>
        </>)}
        <label className="col-span-2"><span className="font-medium">Capacity limit (MB, 0 = unlimited)</span><input type="number" min="0" className={inputCls} value={f.limitMB} onChange={set("limitMB")} /><span className="text-xs text-slate-500">Free MongoDB Atlas = 512 MB. New data goes to the database with the most free room and stops at 92% of this limit.</span></label>
      </div>
      <p className="text-xs text-slate-500">One database holds only one type of data. A database already added cannot be added again. The connection string is stored encrypted and is never shown again.</p>
      {test && <div className={`text-sm flex items-start gap-2 rounded-xl p-3 ${test.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"}`}>{test.ok ? <CheckCircle2 size={16} className="mt-0.5" /> : <AlertTriangle size={16} className="mt-0.5" />}<span>{test.ok ? `Connected. ${test.usedMB} MB used, ${test.items} item(s)${test.empty ? ", empty" : ", already has data"}.` : test.message}</span></div>}
      <TotpField value={f.totp} onChange={(totp) => setF({ ...f, totp })} />
      {msg && <p className="text-sm text-red-600" role="alert">{msg}</p>}
      <div className="flex gap-2 justify-end">
        <button onClick={runTest} disabled={busy} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-sm">Test connection</button>
        <button onClick={submit} disabled={busy || f.totp.length !== 6 || !f.name} className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm disabled:opacity-50">Add database</button>
      </div>
    </Modal>
  );
}

function ActionDialog({ node, mode, onClose, onDone }) {
  const [totp, setTotp] = useState(""); const [confirmName, setConfirmName] = useState(""); const [limit, setLimit] = useState(node.limitMB); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const titles = { limit: `Change capacity of ${node.name}`, drain: `Move data out of ${node.name}`, delete: `Remove ${node.name}` };
  const run = async () => {
    setBusy(true); setMsg(null);
    try {
      if (mode === "limit") await api("storage-update", { id: node.id, limitMB: Number(limit), totp });
      if (mode === "readonly") await api("storage-update", { id: node.id, readOnly: !node.readOnly, totp });
      if (mode === "drain") await api("storage-drain", { id: node.id, totp });
      if (mode === "delete") await api("storage-delete", { id: node.id, confirmName, totp });
      onDone();
    } catch (e) { setMsg(e.message); setTotp(""); }
    setBusy(false);
  };
  return (
    <Modal title={mode === "readonly" ? (node.readOnly ? `Allow writes to ${node.name}` : `Make ${node.name} read-only`) : titles[mode]} onClose={onClose}>
      {mode === "limit" && <label className="block text-sm"><span className="font-medium">Capacity limit (MB, 0 = unlimited)</span><input type="number" min="0" className={inputCls} value={limit} onChange={(e) => setLimit(e.target.value)} /><span className="text-xs text-slate-500">Raise it after upgrading the database plan, or lower it to keep a safety margin. Used now: {node.usedMB} MB.</span></label>}
      {mode === "drain" && <p className="text-sm">All {PURPOSES[node.purpose]} data on this database is copied to your other {KINDS[node.kind]} databases for {PURPOSES[node.purpose]}, then removed from this one. New writes stop immediately. You need enough free room elsewhere.</p>}
      {mode === "delete" && <>
        <p className="text-sm">This only removes <b>{node.name}</b> from Stiknex. It is refused while the database still holds data (use “Move data out” first). The remote database itself is never touched.</p>
        <label className="block text-sm"><span className="font-medium">Type the database name <code className="px-1 rounded bg-slate-100 dark:bg-white/10">{node.name}</code> to confirm</span><input className={inputCls} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" /></label>
      </>}
      {mode === "readonly" && <p className="text-sm">{node.readOnly ? "New data may be written here again." : "No new data is written here. Existing data keeps being served."}</p>}
      <TotpField value={totp} onChange={setTotp} />
      {msg && <p className="text-sm text-red-600" role="alert">{msg}</p>}
      <div className="flex justify-end gap-2"><button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-sm">Cancel</button>
        <button onClick={run} disabled={busy || totp.length !== 6 || (mode === "delete" && confirmName !== node.name)} className={`px-4 py-2 rounded-xl text-white text-sm disabled:opacity-50 ${mode === "delete" ? "bg-red-600" : "bg-violet-600"}`}>{busy ? "Working…" : "Confirm"}</button></div>
    </Modal>
  );
}

export default function StorageManager() {
  const [data, setData] = useState(null); const [err, setErr] = useState(null); const [dlg, setDlg] = useState(null); const [audit, setAudit] = useState(null); const [loading, setLoading] = useState(false);
  const load = useCallback(async (refresh) => { setLoading(true); try { setData(await api(refresh ? "storage-refresh" : "storage-overview", {}, refresh ? "POST" : "GET")); setErr(null); } catch (e) { setErr(e.message); } setLoading(false); }, []);
  useEffect(() => { load(false); }, [load]);
  const byPurpose = useMemo(() => Object.keys(PURPOSES).map((p) => ({ p, nodes: (data?.nodes || []).filter((n) => n.purpose === p), sum: data?.purposes?.[p] })), [data]);
  const done = () => { setDlg(null); load(false); };
  return (
    <main className="relative z-10 space-y-6">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><Database size={22} /> Storage</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">The app is configured with one database (MONGODB_URI). Add the others here — each stores one type of data, and you can add as many as you need.</p></div>
        <div className="flex gap-2">
          <button onClick={() => load(true)} disabled={loading} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-sm flex items-center gap-2"><RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh usage</button>
          <button onClick={async () => setAudit((await api("storage-audit", {}, "GET")).items)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-sm flex items-center gap-2"><History size={14} /> History</button>
          <button onClick={() => setDlg({ type: "add" })} className="px-3 py-2 rounded-xl bg-violet-600 text-white text-sm flex items-center gap-2"><Plus size={14} /> Add database</button>
        </div>
      </div>
      <p className="text-xs flex items-center gap-2 text-slate-500"><ShieldCheck size={14} /> Adding, changing, moving or removing a database needs your authenticator code.</p>
      {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
      {!data && !err && <p className="text-sm text-slate-500">Loading…</p>}
      {byPurpose.map(({ p, nodes, sum }) => (
        <section key={p} className="rounded-2xl bg-white/60 dark:bg-white/5 border border-white/40 dark:border-white/10 shadow p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-semibold">{PURPOSES[p]}</h2>
            <span className="text-xs text-slate-500">{sum ? `${nodes.length} database(s) · ${sum.usedMB} MB used${sum.unlimited ? "" : ` of ${sum.limitMB} MB`}` : ""}</span>
          </div>
          {sum && !sum.hasMongo && <p className="text-sm rounded-xl p-3 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">No writable MongoDB yet — {PURPOSES[p]} cannot be stored. <button className="underline" onClick={() => setDlg({ type: "add", purpose: p })}>Add one</button>.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {nodes.map((n) => {
              const tone = n.percent == null ? "bg-slate-400" : n.percent > 90 ? "bg-red-500" : n.percent > 70 ? "bg-amber-500" : "bg-emerald-500";
              return (
                <div key={n.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2"><div><div className="font-medium">{n.name}</div><div className="text-xs text-slate-500">{KINDS[n.kind]} · {n.hint}</div></div>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${n.status === "active" && !n.readOnly ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{n.status === "draining" ? "moving out" : n.readOnly ? "read-only" : n.status}</span></div>
                  <Bar pct={n.percent} tone={tone} />
                  <div className="text-xs text-slate-500 flex justify-between"><span>{n.usedMB} MB · {n.items.toLocaleString()} items</span><span>{n.limitMB ? `${n.percent}% of ${n.limitMB} MB` : "no limit"}</span></div>
                  <div className="flex flex-wrap gap-2 pt-1 text-xs">
                    <button onClick={() => setDlg({ type: "limit", node: n })} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-white/15">Capacity</button>
                    <button onClick={() => setDlg({ type: "readonly", node: n })} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-white/15 flex items-center gap-1">{n.readOnly ? <Unlock size={12} /> : <Lock size={12} />}{n.readOnly ? "Allow writes" : "Read-only"}</button>
                    {n.kind !== "redis" && <button onClick={() => setDlg({ type: "drain", node: n })} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-white/15 flex items-center gap-1"><ArrowRightLeft size={12} /> Move data out</button>}
                    <button onClick={() => setDlg({ type: "delete", node: n })} className="px-2.5 py-1 rounded-lg border border-red-300 text-red-600 flex items-center gap-1"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              );
            })}
            {!nodes.length && <p className="text-sm text-slate-500">Nothing added for {PURPOSES[p]} yet.</p>}
          </div>
        </section>
      ))}
      {dlg?.type === "add" && <AddDialog initialPurpose={dlg.purpose} onClose={() => setDlg(null)} onDone={done} />}
      {dlg && dlg.type !== "add" && <ActionDialog node={dlg.node} mode={dlg.type} onClose={() => setDlg(null)} onDone={done} />}
      {audit && <Modal title="Recent changes" onClose={() => setAudit(null)}><ul className="text-sm space-y-2 max-h-80 overflow-auto">{audit.length ? audit.map((a, i) => <li key={i} className="flex justify-between gap-3"><span>{a.ok ? "✓" : "✗"} {a.action.replace("storage-", "")} <b>{a.node}</b> <span className="text-slate-500">{a.note}</span></span><span className="text-xs text-slate-500 whitespace-nowrap">{new Date(a.at).toLocaleString()}</span></li>) : <li>No changes yet.</li>}</ul></Modal>}
    </main>
  );
}
