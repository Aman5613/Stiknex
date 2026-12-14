import React, { useCallback, useEffect, useState } from "react";

const token = () => localStorage.getItem("stkx_admin_token") || sessionStorage.getItem("stkx_admin_token") || "";
const call = async (action, body, method = "POST", qs = "") => {
  const r = await fetch(`/api/auth?action=${action}${qs}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` }, body: method === "GET" ? undefined : JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(j.message || "Request failed");
  return j;
};

export default function FeedbackInbox() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("new");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setItems((await call("feedback-list", null, "GET", filter === "all" ? "" : `&status=${filter}`)).items); setErr(""); } catch (e) { setErr(e.message); }
  }, [filter]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  const mark = async (id, status) => { await call("feedback-update", { id, status }).catch((e) => setErr(e.message)); load(); };
  const del = async (id) => { if (confirm("Delete this message?")) { await call("feedback-update", { id, delete: true }).catch((e) => setErr(e.message)); load(); } };
  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold mb-3">Feedback &amp; Help requests</h1>
      <div className="flex gap-2 mb-4">
        {["new", "seen", "resolved", "all"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1 rounded-full text-sm border capitalize ${filter === s ? "bg-indigo-600 text-white border-indigo-600" : "border-slate-300 dark:border-white/15"}`}>{s}</button>
        ))}
      </div>
      {err && <p className="text-rose-600 text-sm mb-2">{err}</p>}
      {!items.length && !err && <p className="text-sm opacity-70">Nothing here.</p>}
      <ul className="space-y-3">
        {items.map((m) => (
          <li key={m._id} className={`rounded-xl border p-3 ${m.kind === "urgent" && m.status === "new" ? "border-rose-400 bg-rose-50 dark:bg-rose-500/10" : "border-slate-200 dark:border-white/10"}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
              <span className="font-semibold uppercase">{m.kind}</span><span>{new Date(m.createdAt).toLocaleString()}</span>
              <span>{m.name || "anonymous"}</span>{m.email && <a className="underline" href={`mailto:${m.email}`}>{m.email}</a>}
              {m.mailed && <span>· mailed</span>}
            </div>
            {m.subject && <div className="font-medium mt-1">{m.subject}</div>}
            <p className="whitespace-pre-wrap text-sm mt-1">{m.message}</p>
            {m.page && <div className="text-xs opacity-60 mt-1 break-all">{m.page}</div>}
            <div className="flex gap-2 mt-2 text-sm">
              {m.status !== "seen" && <button onClick={() => mark(m._id, "seen")} className="underline">Mark seen</button>}
              {m.status !== "resolved" && <button onClick={() => mark(m._id, "resolved")} className="underline">Resolve</button>}
              <button onClick={() => del(m._id)} className="underline text-rose-600">Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
