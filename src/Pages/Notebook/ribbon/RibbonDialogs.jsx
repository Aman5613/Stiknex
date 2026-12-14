import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TABS } from "./ribbonDefs";
import { getState, setState, insertHTML, esc, selectedText, restoreSelection } from "./ribbonCore";
import { fmtCite, wordDiff, mergedHtml, activeRows, parseCsv } from "./ribbonDocTools";
import { aiRun, hasAiAccess } from "../../../services/aiService";
import { sendMail, verifyMail } from "../../../services/mailService";
import { htmlToPlainText } from "../notebookEditorUtils";

export const Modal = ({ title, onClose, children, wide, dark, dock, footer }) => createPortal(
  <div className={`nb-dlg-overlay ${dock ? "nb-dlg-dock" : ""}`} onMouseDown={(e) => { if (!dock && e.target === e.currentTarget) onClose?.(); }}>
    <div className={`nb-dlg ${dark ? "nb-dlg-dark" : ""} ${wide ? "nb-dlg-wide" : ""}`} role="dialog" aria-label={title}>
      <div className="nb-dlg-head"><span>{title}</span><button type="button" className="nb-dlg-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="nb-dlg-body">{children}</div>
      {footer && <div className="nb-dlg-foot">{footer}</div>}
    </div>
  </div>, document.body);

/** Generic form: ctx.form({title, fields, okLabel}) */
export function FormDialog({ spec, onDone, dark }) {
  const [v, setV] = useState(() => Object.fromEntries(spec.fields.map((f) => [f.key, f.default ?? (f.type === "checkbox" ? false : f.type === "select" ? f.options?.[0]?.[0] ?? "" : "")])));
  const first = useRef(null); useEffect(() => { first.current?.focus(); }, []);
  const set = (k, val) => setV((o) => ({ ...o, [k]: val }));
  const submit = (e) => { e?.preventDefault(); onDone(v); };
  return (
    <Modal title={spec.title} dark={dark} onClose={() => onDone(null)} footer={<><button type="button" className="nb-btn" onClick={() => onDone(null)}>Cancel</button><button type="submit" form="nb-form" className="nb-btn nb-btn-primary">{spec.okLabel || "OK"}</button></>}>
      <form id="nb-form" onSubmit={submit} className="nb-form">
        {spec.fields.map((f, i) => (
          <label key={f.key} className={f.type === "checkbox" ? "nb-row-check" : ""}>
            <span style={{ whiteSpace: "pre-line" }}>{f.label}</span>
            {f.type === "textarea" ? <textarea ref={i === 0 ? first : null} rows={6} value={v[f.key]} onChange={(e) => set(f.key, e.target.value)} />
              : f.type === "select" ? <select ref={i === 0 ? first : null} value={v[f.key]} onChange={(e) => set(f.key, e.target.value)}>{f.options.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</select>
                : f.type === "checkbox" ? <input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} />
                  : <input ref={i === 0 ? first : null} type={f.type || "text"} step={f.step} value={v[f.key]} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />}
          </label>
        ))}
      </form>
    </Modal>
  );
}

const stats = (ed) => {
  const t = ed.innerText || ""; const words = (t.trim().match(/\S+/g) || []).length;
  return { words, chars: t.replace(/\n/g, "").length, charsNoSpace: t.replace(/\s/g, "").length, paragraphs: ed.querySelectorAll("p,li,h1,h2,h3,h4,h5,h6,blockquote").length, lines: t.split("\n").filter((l) => l.trim()).length, sentences: (t.match(/[^.!?]+[.!?]+/g) || []).length, images: ed.querySelectorAll("img").length, tables: ed.querySelectorAll("table").length, minutes: Math.max(1, Math.round(words / 220)), pages: Math.max(1, Math.ceil(words / 500)) };
};

function Report({ title, lines, onClose, dark }) { return <Modal title={title} dark={dark} onClose={onClose}><ul className="nb-report">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul></Modal>; }

function WordCount({ ctx, onClose, dark }) {
  const ed = ctx.editor(); const s = stats(ed); const sel = window.getSelection().toString(); const sw = (sel.trim().match(/\S+/g) || []).length;
  const rows = [["Words", s.words], ["Characters (with spaces)", s.chars], ["Characters (no spaces)", s.charsNoSpace], ["Paragraphs", s.paragraphs], ["Lines", s.lines], ["Sentences", s.sentences], ["Pictures", s.images], ["Tables", s.tables], ["Estimated pages", s.pages], ["Reading time", `${s.minutes} min`], ...(sw ? [["Selected words", sw]] : [])];
  return <Modal title="Word Count" dark={dark} onClose={onClose}><table className="nb-stat">{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td><b>{b}</b></td></tr>)}</table></Modal>;
}

function Properties({ ctx, onClose, dark }) {
  const ed = ctx.editor(); const s = stats(ed);
  return <Modal title="Document Info" dark={dark} onClose={onClose}><table className="nb-stat">{[["Title", ctx.hooks.getTitle?.() || "Untitled"], ["Words", s.words], ["Characters", s.chars], ["Paragraphs", s.paragraphs], ["Pictures", s.images], ["Tables", s.tables], ["Comments", ctx.hooks.commentsCount ?? 0], ["Tracked changes", ed.querySelectorAll("ins.nb-ins,del.nb-del").length], ["Language", ed.lang || "en"], ["Storage", "Saved on this device (and synced if paired)"]].map(([a, b]) => <tr key={a}><td>{a}</td><td><b>{b}</b></td></tr>)}</table></Modal>;
}

function AiDialog({ ctx, task: t0, onClose, dark }) {
  const [task, setTask] = useState(t0 || "summarize"); const [to, setTo] = useState("Hindi"); const [out, setOut] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const ed = ctx.editor(); const hasSel = useMemo(() => !!selectedText(ed).trim(), [ed]);
  const text = useMemo(() => (selectedText(ed).trim() || ed.innerText.trim()), [ed]);
  const run = async () => { setBusy(true); setErr(""); try { setOut(await aiRun(task, text, task === "translate" ? { to } : {})); } catch (e) { setErr(e.message || "AI failed"); } setBusy(false); };
  useEffect(() => { if (t0 && t0 !== "translate" && hasAiAccess()) run(); /* eslint-disable-next-line */ }, []);
  const replace = () => { restoreSelection(ed); document.execCommand("insertText", false, out); ctx.changed(); onClose(); };
  const below = () => { insertHTML(ctx, `<p>${esc(out).replace(/\n/g, "<br>")}</p>`); onClose(); };
  return (
    <Modal title="Stiknex AI" dark={dark} wide onClose={onClose} footer={out ? <><button className="nb-btn" onClick={() => navigator.clipboard.writeText(out)}>Copy</button><button className="nb-btn" onClick={below}>Insert below</button>{hasSel && <button className="nb-btn nb-btn-primary" onClick={replace}>Replace selection</button>}</> : null}>
      {!hasAiAccess() && <p className="nb-warn">Sign in (or pair this device) to use AI.</p>}
      <div className="nb-form"><label><span>Task (applies to {hasSel ? "your selection" : "the whole note"})</span><select value={task} onChange={(e) => setTask(e.target.value)}>{["summarize", "rewrite", "fix", "expand", "shorten", "title", "todos", "translate"].map((x) => <option key={x}>{x}</option>)}</select></label>
        {task === "translate" && <label><span>Translate to</span><input value={to} onChange={(e) => setTo(e.target.value)} /></label>}
        <button className="nb-btn nb-btn-primary" disabled={busy} onClick={run}>{busy ? "Working…" : "Run"}</button></div>
      {err && <p className="nb-warn">{err}</p>}{out && <pre className="nb-pre">{out}</pre>}
    </Modal>
  );
}

function Wikipedia({ ctx, query, onClose, dark }) {
  const [q, setQ] = useState(query || ""); const [lang, setLang] = useState("en"); const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState(false); const [withImg, setWithImg] = useState(true);
  const reqId = useRef(0);
  const decode = (s) => { const d = document.createElement("textarea"); d.innerHTML = String(s || "").replace(/<[^>]+>/g, ""); return d.value; };
  const search = async (term = q, lg = lang) => {
    const t = term.trim(); if (!t) { setRes([]); setDone(false); return; }
    const id = ++reqId.current; setBusy(true); setErr("");
    try {
      const url = `https://${lg}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(t)}&gsrlimit=8&prop=extracts|pageimages&exintro=1&explaintext=1&exsentences=2&exlimit=max&piprop=thumbnail&pithumbsize=160&format=json&formatversion=2&origin=*`;
      const r = await fetch(url); if (!r.ok) throw new Error("http " + r.status);
      const j = await r.json(); if (id !== reqId.current) return;
      const pages = (j.query?.pages || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
      setRes(pages.map((p) => ({ title: p.title, extract: decode(p.extract), thumb: p.thumbnail?.source || "" }))); setDone(true);
    } catch (e) { if (id === reqId.current) { setErr(navigator.onLine === false ? "You are offline. Wikipedia needs internet." : "Could not reach Wikipedia. Try again in a moment."); setRes([]); } }
    if (id === reqId.current) setBusy(false);
  };
  useEffect(() => { if (query) search(query); /* eslint-disable-next-line */ }, []);
  useEffect(() => { const t = setTimeout(() => { if (q.trim().length > 1) search(q, lang); }, 450); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q, lang]);
  const add = async (r) => {
    setErr("");
    try {
      const resp = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(r.title.replace(/ /g, "_"))}`); if (!resp.ok) throw new Error("http");
      const j = await resp.json(); const link = j.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`;
      const img = withImg && j.thumbnail?.source ? `<img src="${esc(j.thumbnail.source)}" alt="${esc(j.title)}" style="float:right;max-width:140px;margin:0 0 6px 12px;border-radius:6px" />` : "";
      insertHTML(ctx, `<blockquote data-wiki="1">${img}<b>${esc(j.title)}</b>${j.description ? ` <i>(${esc(j.description)})</i>` : ""} — ${esc(j.extract || r.extract)} <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Wikipedia</a></blockquote><p><br></p>`);
      ctx.toast?.("Summary inserted."); onClose();
    } catch { setErr("Could not load that summary. Check your internet and try again."); }
  };
  return <Modal title="Wikipedia / Smart Lookup" dark={dark} wide onClose={onClose} footer={<span className="nb-help">Results appear as you type.</span>}>
    <form className="nb-inline" onSubmit={(e) => { e.preventDefault(); search(); }}><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Wikipedia…" /><select value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 90 }} aria-label="Language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="es">Español</option><option value="fr">Français</option><option value="de">Deutsch</option></select><button className="nb-btn nb-btn-primary" type="submit">{busy ? "…" : "Search"}</button></form>
    <label className="nb-row-check" style={{ marginBottom: 8 }}><input type="checkbox" checked={withImg} onChange={(e) => setWithImg(e.target.checked)} /> <span>Include picture</span></label>
    {err && <p className="nb-warn">{err}</p>}
    {done && !res.length && !busy && !err && <p className="nb-help">No article found for “{q}”.</p>}
    <ul className="nb-list" style={{ maxHeight: 340, overflow: "auto" }}>{res.map((r) => <li key={r.title} style={{ alignItems: "flex-start" }}>{r.thumb && <img src={r.thumb} alt="" width="48" height="48" style={{ objectFit: "cover", borderRadius: 6, flex: "none" }} />}<div style={{ flex: 1, minWidth: 0 }}><b>{r.title}</b><small>{r.extract}</small></div><button type="button" className="nb-btn" onClick={() => add(r)}>Insert</button></li>)}</ul>
  </Modal>;
}

function Recorder({ ctx, onClose, dark }) {
  const [rec, setRec] = useState(false); const [sec, setSec] = useState(0); const mr = useRef(null); const chunks = useRef([]); const stream = useRef(null);
  useEffect(() => { if (!rec) return undefined; const t = setInterval(() => setSec((s) => { if (s >= 59) { mr.current?.stop(); return s; } return s + 1; }), 1000); return () => clearInterval(t); }, [rec]);
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);
  const start = async () => { try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: true }); const r = new MediaRecorder(stream.current); mr.current = r; chunks.current = []; r.ondataavailable = (e) => chunks.current.push(e.data); r.onstop = () => { setRec(false); stream.current.getTracks().forEach((t) => t.stop()); const fr = new FileReader(); fr.onload = () => { insertHTML(ctx, `<p><audio controls src="${fr.result}"></audio></p>`); onClose(); }; fr.readAsDataURL(new Blob(chunks.current, { type: r.mimeType })); }; r.start(); setSec(0); setRec(true); } catch { ctx.toast("Microphone permission denied."); } };
  return <Modal title="Voice note (max 60 s)" dark={dark} onClose={onClose}><div style={{ textAlign: "center" }}><p style={{ fontSize: 32 }}>{rec ? "🔴" : "🎙️"} {sec}s</p>{!rec ? <button className="nb-btn nb-btn-primary" onClick={start}>Start recording</button> : <button className="nb-btn nb-btn-primary" onClick={() => mr.current?.stop()}>Stop & insert</button>}</div></Modal>;
}

function CrossRef({ ctx, onClose, dark }) {
  const ed = ctx.editor(); const items = [];
  ed.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h) => { if (!h.id) h.id = `nbh-${Math.random().toString(36).slice(2, 8)}`; items.push([h.id, `Heading: ${h.textContent.trim().slice(0, 50)}`]); });
  ed.querySelectorAll(".nb-bookmark").forEach((b) => items.push([b.id, `Bookmark: ${b.dataset.bookmark}`]));
  ed.querySelectorAll(".nb-caption").forEach((c) => items.push([c.id, `Caption: ${c.textContent.slice(0, 40)}`]));
  const [i, setI] = useState(0);
  return <Modal title="Cross-reference" dark={dark} onClose={onClose} footer={<button className="nb-btn nb-btn-primary" disabled={!items.length} onClick={() => { const [id, label] = items[i]; insertHTML(ctx, `<a href="#${id}" data-xref="1">${esc(label.replace(/^[^:]+: /, ""))}</a>`); onClose(); }}>Insert</button>}>{items.length ? <select size={8} className="nb-select-list" value={i} onChange={(e) => setI(+e.target.value)}>{items.map(([id, l], k) => <option key={id} value={k}>{l}</option>)}</select> : <p>No headings, bookmarks or captions yet.</p>}</Modal>;
}

function Selection({ ctx, onClose, dark }) {
  const ed = ctx.editor(); const objs = [...ed.querySelectorAll("img,table,.nb-textbox,.nb-toc,.nb-group")];
  return <Modal title="Selection Pane" dark={dark} onClose={onClose}><ul className="nb-list">{objs.length ? objs.map((o, i) => <li key={i}><span>{o.tagName === "IMG" ? "🖼 Picture" : o.tagName === "TABLE" ? "▦ Table" : "▭ Object"} {i + 1}</span><span style={{ display: "flex", gap: 6 }}><button className="nb-btn" onClick={() => { o.scrollIntoView({ block: "center", behavior: "smooth" }); o.style.outline = "3px solid #4f5cff"; setTimeout(() => { o.style.outline = ""; }, 1500); }}>Show</button><button className="nb-btn" onClick={() => { o.style.display = o.style.display === "none" ? "" : "none"; ctx.changed(); }}>Hide/Show</button></span></li>) : <li>Nothing here yet.</li>}</ul></Modal>;
}

function NavPane({ ctx, onClose, dark }) {
  const [, tick] = useState(0); const [q, setQ] = useState("");
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const hs = [...ctx.editor().querySelectorAll("h1,h2,h3,h4,h5,h6")].filter((h) => h.textContent.toLowerCase().includes(q.toLowerCase()));
  return <div className={`nb-side ${dark ? "nb-dlg-dark" : ""}`}><div className="nb-dlg-head"><span>Navigation</span><button className="nb-dlg-x" onClick={onClose}>✕</button></div><input className="nb-side-q" placeholder="Search headings…" value={q} onChange={(e) => setQ(e.target.value)} /><div className="nb-side-list">{hs.length ? hs.map((h, i) => <button key={i} style={{ paddingLeft: 8 + (+h.tagName[1] - 1) * 14 }} onClick={() => h.scrollIntoView({ behavior: "smooth", block: "start" })}>{h.textContent.trim() || "(empty)"}</button>) : <p style={{ padding: 10, opacity: 0.7 }}>No headings. Use Home → Styles → Heading.</p>}</div></div>;
}

function Mirror({ ctx, onClose, dark }) {
  const [html, setHtml] = useState(""); useEffect(() => { const f = () => setHtml(ctx.editor().innerHTML); f(); const t = setInterval(f, 800); return () => clearInterval(t); }, [ctx]);
  return <div className={`nb-mirror ${dark ? "nb-dlg-dark" : ""}`}><div className="nb-dlg-head"><span>Split view (read-only copy)</span><button className="nb-dlg-x" onClick={onClose}>✕</button></div><div className="nb-mirror-body" dangerouslySetInnerHTML={{ __html: html.replace(/contenteditable="[^"]*"/g, "") }} /></div>;
}

function Macros({ onClose, dark, ctx }) {
  const [list, setList] = useState(getState().macros);
  return <Modal title="Macros" dark={dark} onClose={onClose}><ul className="nb-list">{list.length ? list.map((m, i) => <li key={i}><span>{m.name} · {m.steps.length} steps</span><span style={{ display: "flex", gap: 6 }}><button className="nb-btn" onClick={() => { m.steps.forEach((s) => ctx.run(s.id, s.arg, true)); onClose(); }}>Run</button><button className="nb-btn" onClick={() => { const n = list.filter((_, k) => k !== i); setState({ macros: n }); setList(n); }}>Delete</button></span></li>) : <li>No macros. Use View → Macros → Record macro.</li>}</ul></Modal>;
}

function Sources({ onClose, dark, ctx }) {
  const [list, setList] = useState(getState().sources); const st = getState();
  const edit = async (s) => { const r = await ctx.form({ title: s ? "Edit source" : "Add source", fields: [["author", "Author (Last, First)"], ["title", "Title"], ["year", "Year"], ["publisher", "Publisher / website"], ["url", "URL"]].map(([k, l]) => ({ key: k, label: l, type: "text", default: s?.[k] || "" })) }); if (!r?.title) return; const n = s ? list.map((x) => (x.id === s.id ? { ...x, ...r } : x)) : [...list, { id: `src-${Date.now()}`, ...r }]; setState({ sources: n }); setList(n); };
  return <Modal title={`Sources (${st.citeStyle})`} dark={dark} wide onClose={onClose} footer={<button className="nb-btn nb-btn-primary" onClick={() => edit(null)}>+ New source</button>}><ul className="nb-list">{list.length ? list.map((s, i) => <li key={s.id}><span dangerouslySetInnerHTML={{ __html: fmtCite({ ...s, _n: i + 1 }, st.citeStyle, true) }} /><span style={{ display: "flex", gap: 6 }}><button className="nb-btn" onClick={() => edit(s)}>Edit</button><button className="nb-btn" onClick={() => { const n = list.filter((x) => x.id !== s.id); setState({ sources: n }); setList(n); }}>Delete</button></span></li>) : <li>No sources yet.</li>}</ul></Modal>;
}

function Recipients({ onClose, dark, ctx }) {
  const m = getState().merge; const [fields, setFields] = useState(m.fields.length ? m.fields : ["Name", "Email"]); const [rows, setRows] = useState(m.rows.length ? m.rows : [{}]);
  const save = () => { setState({ merge: { fields, rows: rows.filter((r) => Object.values(r).some((v) => String(v || "").trim())), index: 0 } }); ctx.refresh(); onClose(); };
  return <Modal title="Edit recipient list" dark={dark} wide onClose={onClose} footer={<><button className="nb-btn" onClick={async () => { const r = await ctx.form({ title: "New column", fields: [{ key: "n", label: "Field name", type: "text" }] }); if (r?.n && !fields.includes(r.n.trim())) setFields([...fields, r.n.trim()]); }}>+ Column</button><button className="nb-btn" onClick={() => setRows([...rows, {}])}>+ Row</button><button className="nb-btn nb-btn-primary" onClick={save}>Save</button></>}>
    <div className="nb-grid-wrap"><table className="nb-grid"><thead><tr>{fields.map((f) => <th key={f}>{f}</th>)}<th /></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{fields.map((f) => <td key={f}><input value={r[f] || ""} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, [f]: e.target.value } : x)))} /></td>)}<td><button className="nb-btn" onClick={() => setRows(rows.filter((_, k) => k !== i))}>✕</button></td></tr>)}</tbody></table></div>
    <button className="nb-btn" style={{ marginTop: 8 }} onClick={async () => { const r = await ctx.form({ title: "Paste CSV", fields: [{ key: "t", label: "First line = field names", type: "textarea" }] }); if (r?.t) { const p = parseCsv(r.t); if (p.length > 1) { const f = p[0].map((s) => s.trim()).filter(Boolean); setFields(f); setRows(p.slice(1).map((x) => Object.fromEntries(f.map((k, i) => [k, (x[i] || "").trim()])))); } } }}>Import CSV text…</button>
  </Modal>;
}

const MAIL_KEY = "stiknex_mail_user";
function MailBox({ ctx, merge, onClose, dark }) {
  const [user, setUser] = useState(() => { try { return localStorage.getItem(MAIL_KEY) || ""; } catch { return ""; } });
  const [pass, setPass] = useState(""); const [fromName, setFromName] = useState(""); const [subject, setSubject] = useState(ctx.hooks.getTitle?.() || "");
  const [to, setTo] = useState(""); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState(""); const [res, setRes] = useState(null);
  const m = getState().merge; const emailField = m.fields.find((f) => /e-?mail/i.test(f)); const [ef, setEf] = useState(emailField || "");
  const rows = merge ? activeRows() : [];
  const buildHtml = () => { const c = ctx.editor().cloneNode(true); c.querySelectorAll("[data-nb-skip]").forEach((n) => n.remove()); c.querySelectorAll(".nb-merge").forEach((s) => s.replaceWith(document.createTextNode(`{{${s.dataset.field}}}`))); let blob = 0; c.querySelectorAll("img").forEach((i) => { if (!/^(https?:|data:image)/.test(i.getAttribute("src") || "")) { i.remove(); blob++; } }); return { html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${c.innerHTML}</div>`, blob }; };
  const needs = () => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) return "Enter your full Gmail address."; if (!pass.trim()) return "Enter your Google App Password."; return ""; };
  const smtp = () => ({ user: user.trim(), pass: pass.replace(/\s+/g, ""), service: "gmail" });
  const verify = async () => { const e = needs(); if (e) return setMsg(e); setBusy("verify"); setMsg(""); try { await verifyMail(smtp()); setMsg("✔ Gmail login works."); try { localStorage.setItem(MAIL_KEY, user.trim()); } catch { /* ignore */ } } catch (er) { setMsg(`✖ ${er.message}`); } setBusy(""); };
  const send = async () => {
    const e = needs(); if (e) return setMsg(e); if (!subject.trim()) return setMsg("Add a subject.");
    const { html, blob } = buildHtml(); let recipients;
    if (merge) { if (!ef) return setMsg("Choose which field holds the e-mail address."); recipients = rows.map((r) => ({ email: r[ef], fields: r })); } else { recipients = to.split(/[,;\s]+/).filter(Boolean).map((email) => ({ email, fields: {} })); }
    if (!recipients.length) return setMsg("Add at least one recipient.");
    if (/\{\{if /.test(html)) return setMsg("IF…THEN rules work for print/download only. Remove them to e-mail.");
    setBusy("send"); setMsg(""); setRes(null);
    try { const r = await sendMail({ smtp: smtp(), fromName, subject, html, recipients, mergeMode: merge }); setRes(r); setMsg(`Sent ${r.sent}, failed ${r.failed}${r.skipped ? `, skipped ${r.skipped}` : ""}.${blob ? ` ${blob} local picture(s) were left out.` : ""}`); try { localStorage.setItem(MAIL_KEY, user.trim()); } catch { /* ignore */ } } catch (er) { setMsg(`✖ ${er.message}`); setRes(er.data || null); }
    setBusy("");
  };
  return (
    <Modal title={merge ? `Send merged e-mails (${rows.length})` : "Send this note by e-mail"} dark={dark} wide onClose={onClose} footer={<><button className="nb-btn" disabled={!!busy} onClick={verify}>{busy === "verify" ? "Checking…" : "Test login"}</button><button className="nb-btn nb-btn-primary" disabled={!!busy} onClick={send}>{busy === "send" ? "Sending…" : "Send"}</button></>}>
      {!hasAiAccess() && <p className="nb-warn">Sign in (or pair this device) first. This protects the mail server from abuse.</p>}
      <div className="nb-form">
        <label><span>Your Gmail address</span><input type="email" autoComplete="email" value={user} onChange={(e) => setUser(e.target.value)} placeholder="you@gmail.com" /></label>
        <label><span>Google App Password (16 letters)</span><input type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="xxxx xxxx xxxx xxxx" /></label>
        <small className="nb-help">Normal Gmail passwords do not work. Turn on 2-Step Verification, then create an “App password” at myaccount.google.com → Security → App passwords. The password is used once for sending and is never saved by Stiknex.</small>
        <label><span>Sender name (optional)</span><input value={fromName} onChange={(e) => setFromName(e.target.value)} /></label>
        <label><span>Subject{merge ? " (you can use {{Name}})" : ""}</span><input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        {merge ? <label><span>E-mail field</span><select value={ef} onChange={(e) => setEf(e.target.value)}><option value="">— choose —</option>{m.fields.map((f) => <option key={f}>{f}</option>)}</select></label> : <label><span>To (comma separated, max 100)</span><textarea rows={2} value={to} onChange={(e) => setTo(e.target.value)} /></label>}
      </div>
      {msg && <p className={msg.startsWith("✖") ? "nb-warn" : "nb-ok"}>{msg}</p>}
      {res?.results && <ul className="nb-report" style={{ maxHeight: 140, overflow: "auto" }}>{res.results.filter((r) => !r.ok).slice(0, 30).map((r, i) => <li key={i}>✖ {r.email}: {r.error || (r.skipped ? "skipped" : "failed")}</li>)}</ul>}
    </Modal>
  );
}

function Thesaurus({ ctx, word, onClose, dark }) {
  const [q, setQ] = useState(word || ""); const [syn, setSyn] = useState([]); const [rel, setRel] = useState([]); const [busy, setBusy] = useState(false);
  const go = async (w = q) => { if (!w.trim()) return; setBusy(true); try { const [a, b] = await Promise.all([fetch(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(w)}&max=30`).then((r) => r.json()), fetch(`https://api.datamuse.com/words?ml=${encodeURIComponent(w)}&max=30`).then((r) => r.json())]); setSyn(a.map((x) => x.word)); setRel(b.map((x) => x.word).filter((x) => !a.some((y) => y.word === x))); } catch { setSyn([]); } setBusy(false); };
  useEffect(() => { if (word) go(word); /* eslint-disable-next-line */ }, []);
  const use = (w) => { restoreSelection(ctx.editor()); document.execCommand("insertText", false, w); ctx.changed(); onClose(); };
  const chips = (l) => <div className="nb-chips">{l.map((w) => <button key={w} className="nb-chip" onClick={() => use(w)}>{w}</button>)}</div>;
  return <Modal title="Thesaurus" dark={dark} wide onClose={onClose}><form className="nb-inline" onSubmit={(e) => { e.preventDefault(); go(); }}><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Word…" /><button className="nb-btn nb-btn-primary">{busy ? "…" : "Look up"}</button></form>{syn.length > 0 && <><h4>Synonyms</h4>{chips(syn)}</>}{rel.length > 0 && <><h4>Related</h4>{chips(rel)}</>}<small className="nb-help">Click a word to replace the selected text. Powered by Datamuse.</small></Modal>;
}

function Compare({ ctx, onClose, dark }) {
  const [other, setOther] = useState(""); const [out, setOut] = useState(null);
  const run = () => { const cur = htmlToPlainText(ctx.editor().innerHTML); setOut(wordDiff(cur, other)); };
  const html = out ? out.map((p) => (p.t === "i" ? `<ins class="nb-ins">${esc(p.v)}</ins>` : p.t === "d" ? `<del class="nb-del">${esc(p.v)}</del>` : esc(p.v))).join("").replace(/\n/g, "<br>") : "";
  return <Modal title="Compare" dark={dark} wide onClose={onClose} footer={out ? <button className="nb-btn nb-btn-primary" onClick={() => { insertHTML(ctx, `<div class="nb-compare">${html}</div>`); onClose(); }}>Insert comparison into note</button> : null}><div className="nb-form"><label><span>Paste the OTHER version of the text (green = added in it, red = removed from this note)</span><textarea rows={6} value={other} onChange={(e) => setOther(e.target.value)} /></label><button className="nb-btn nb-btn-primary" onClick={run}>Compare</button></div>{out && <div className="nb-diff" dangerouslySetInnerHTML={{ __html: html }} />}</Modal>;
}

function Changes({ ctx, onClose, dark }) {
  const list = [...ctx.editor().querySelectorAll("ins.nb-ins,del.nb-del")];
  return <Modal title={`Tracked changes (${list.length})`} dark={dark} onClose={onClose}><ul className="nb-list">{list.length ? list.map((c, i) => <li key={i}><span><b>{c.tagName === "INS" ? "Added" : "Deleted"}:</b> {c.textContent.slice(0, 60)}</span><button className="nb-btn" onClick={() => { c.scrollIntoView({ block: "center", behavior: "smooth" }); }}>Go</button></li>) : <li>No tracked changes.</li>}</ul></Modal>;
}

const SHORTCUTS = [["Ctrl + B / I / U", "Bold / Italic / Underline"], ["Ctrl + K", "Insert link"], ["Ctrl + F", "Find"], ["Ctrl + H", "Find and replace"], ["Ctrl + Z / Y", "Undo / Redo"], ["Ctrl + Shift + V", "Paste as plain text"], ["Tab / Shift + Tab", "Indent / outdent, next cell in tables"], ["Ctrl + Enter", "Run code"], ["Alt + Shift + F", "Format code"], ["Alt + letter", "Toolbar shortcut (shown when you press Alt)"], ["-  or  1.  then Space", "Starts a bullet / numbered list"], ["[]  then Space", "Starts a to-do list"]];
function Help({ tab: t0, onClose, dark, ctx }) {
  const [tab, setTab] = useState(t0 || "guide"); const [q, setQ] = useState("");
  const match = (i) => !q || `${i.label} ${i.desc}`.toLowerCase().includes(q.toLowerCase());
  return (
    <Modal title="Stiknex Notepad — Help" dark={dark} wide onClose={onClose}>
      <div className="nb-tabs">{[["guide", "Every icon explained"], ["tour", "Quick start & shortcuts"], ["about", "About"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "guide" && <><input className="nb-side-q" placeholder="Search a tool… (e.g. table, margin, mail)" value={q} onChange={(e) => setQ(e.target.value)} />
        {TABS.map((t) => { const groups = t.groups.map((g) => ({ ...g, items: g.items.filter(match) })).filter((g) => g.items.length); if (!groups.length) return null; return <section key={t.id}><h3 className="nb-help-tab">{t.label} tab</h3>{groups.map((g) => <div key={g.label}><h4>{g.label}</h4><ul className="nb-help-list">{g.items.map((i) => <li key={i.id}><i className={i.icon} /><div><b>{i.label}</b><span>{i.desc}{i.menu ? " Has a drop-down with more choices." : ""}</span></div></li>)}</ul></div>)}</section>; })}
        <section><h3 className="nb-help-tab">Main toolbar (always visible)</h3><ul className="nb-help-list">{[["fa-solid fa-bold", "Bold, Italic, Underline, Strikethrough", "Basic text styling."], ["fa-solid fa-superscript", "Superscript / Subscript", "Small raised or lowered text, e.g. x² or H₂O."], ["fa-solid fa-align-left", "Alignment", "Left, center, right or justify the paragraph."], ["fa-solid fa-font", "Text color & Highlight", "Colour the text or give it a marker background. Arrow = more colours."], ["fa-solid fa-list-check", "To-Do", "A checklist you can tick."], ["fa-solid fa-pen", "Pen / Eraser", "Draw or erase on the page."], ["fa-regular fa-image", "Picture & link", "Insert a picture or a web link."], ["fa-regular fa-comment-dots", "Comments", "Add notes on text without changing it."], ["fa-solid fa-code", "Run / Format code", "Run HTML-CSS-JS or neatly indent code."]].filter((r) => !q || r.join(" ").toLowerCase().includes(q.toLowerCase())).map(([ic, a, b]) => <li key={a}><i className={ic} /><div><b>{a}</b><span>{b}</span></div></li>)}</ul></section></>}
      {tab === "tour" && <><h3 className="nb-help-tab">Quick start</h3><ol className="nb-steps"><li>Click a tab name (Home, Insert, Layout…) under the toolbar to open that ribbon. Click the tab again to hide it.</li><li>Hover any icon for a tooltip that says what it does. Icons with a small ▾ open a drop-down.</li><li>Select text first, then use Home tools. For pictures and boxes, click the object first, then use Layout → Arrange.</li><li>Use Mailings to merge a list of people into letters or e-mails. Use File → Email this note to send one e-mail.</li><li>Everything saves automatically on this device and syncs to paired devices.</li></ol><h3 className="nb-help-tab">Keyboard shortcuts</h3><table className="nb-stat">{SHORTCUTS.map(([a, b]) => <tr key={a}><td><kbd>{a}</kbd></td><td>{b}</td></tr>)}</table><button className="nb-btn" style={{ marginTop: 10 }} onClick={() => { onClose(); ctx.hooks.onOpenShortcuts?.(); }}>Open full shortcut list</button></>}
      {tab === "about" && <div className="nb-about"><h3>About Stiknex Notepad</h3><p>Stiknex Notepad is a free online note editor that works in your browser, offline, on laptop and phone. It combines the simplicity of a paper notebook with the power of a word processor: pick a paper style, write, then use the ribbon for tables, charts, equations, headers and footers, table of contents, footnotes, citations, track changes and print-ready page layout.</p><h4>What makes it different</h4><ul><li><b>Local-first:</b> your notes live on your device first, so the notepad opens instantly and keeps working without internet.</li><li><b>Real-time sync:</b> pair your phone and laptop with a QR code and edits show up on the other device within a fraction of a second.</li><li><b>Word-style tools:</b> the ribbon follows the layout you already know from desktop word processors, so there is nothing new to learn.</li><li><b>Mail merge &amp; e-mail:</b> write one letter, load a list of people, and send personalised e-mails from your own Gmail address.</li><li><b>Code-friendly:</b> switch to the code editor, run HTML/CSS/JS and format code.</li><li><b>Private by design:</b> notes can be end-to-end encrypted before they sync, and your Gmail App Password is never stored.</li><li><b>Export anywhere:</b> download as Word, PDF, HTML, Markdown or text.</li></ul><h4>Good to know</h4><ul><li>Page size, margins, columns, headers, footers and watermarks apply when you print or export.</li><li>Track Changes records typing and deleting; use Review → Accept / Reject to finish.</li><li>Equations use LaTeX notation, e.g. <code>\frac{"{a}{b}"}</code>.</li></ul><p style={{ opacity: 0.7 }}>Made by the Stiknex team. Questions or ideas? Use Help → Feedback.</p></div>}
    </Modal>
  );
}

export function Dialogs({ dialog, ctx, onClose, dark }) {
  if (!dialog) return null; const p = dialog.props || {}; const c = { ctx, onClose, dark };
  switch (dialog.name) {
    case "report": return <Report {...p} {...c} />; case "wordcount": return <WordCount {...c} />; case "properties": return <Properties {...c} />;
    case "ai": return <AiDialog {...c} task={p.task} />; case "wikipedia": return <Wikipedia {...c} query={p.query} />; case "recorder": return <Recorder {...c} />;
    case "crossref": return <CrossRef {...c} />; case "selection": return <Selection {...c} />; case "nav": return <NavPane {...c} />; case "mirror": return <Mirror {...c} />;
    case "macros": return <Macros {...c} />; case "sources": return <Sources {...c} />; case "recipients": return <Recipients {...c} />;
    case "mergeSend": return <MailBox {...c} merge />; case "compose": return <MailBox {...c} merge={false} />;
    case "thesaurus": return <Thesaurus {...c} word={p.word} />; case "compare": return <Compare {...c} />; case "changes": return <Changes {...c} />; case "help": return <Help {...c} tab={p.tab} />;
    default: return null;
  }
}
