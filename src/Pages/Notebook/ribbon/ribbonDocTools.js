// Ribbon actions part 2: References, Mailings, Review.
import { getState, setState, restoreSelection, hasSelection, selectedText, insertHTML, esc, uid, selectedBlocks } from "./ribbonCore";

const A = {};
const heads = (ed) => [...ed.querySelectorAll("h1,h2,h3")].filter((h) => !h.closest(".nb-toc") && h.dataset.notoc !== "1" && h.textContent.trim());
const ensureId = (el, p = "nbh") => { if (!el.id) el.id = uid(p); return el.id; };

// ================= REFERENCES =================
export function buildToc(ed, levels) {
  const hs = heads(ed).filter((h) => +h.tagName[1] <= levels);
  if (!hs.length) return `<div class="nb-toc" data-toc="${levels}" contenteditable="false"><div class="nb-toc-title">Table of Contents</div><p style="color:#94a3b8">No headings yet. Use Home → Styles → Heading 1.</p></div>`;
  return `<div class="nb-toc" data-toc="${levels}" contenteditable="false"><div class="nb-toc-title">Table of Contents</div>${hs.map((h) => `<a href="#${ensureId(h)}" data-lv="${h.tagName[1]}" style="display:block;margin-left:${(+h.tagName[1] - 1) * 18}px">${esc(h.textContent.trim())}</a>`).join("")}</div>`;
}
A.toc = (ctx, k) => {
  const ed = ctx.editor(); ed.querySelectorAll(".nb-toc").forEach((n) => n.remove());
  if (k === "remove") return ctx.changed();
  if (k === "manual") return insertHTML(ctx, `<div class="nb-toc" contenteditable="true"><div class="nb-toc-title">Table of Contents</div><p>Chapter 1 …… 1</p><p>Chapter 2 …… 2</p></div><p><br></p>`);
  ed.insertAdjacentHTML("afterbegin", buildToc(ed, k === "auto2" ? 2 : 3)); ctx.changed();
};
A.updateToc = (ctx) => { const ed = ctx.editor(); const t = ed.querySelector(".nb-toc[data-toc]"); if (!t) return ctx.toast("No table of contents yet."); const lv = +t.dataset.toc; t.outerHTML = buildToc(ed, lv); ctx.changed(); ctx.toast("Table of contents updated."); };
A.at = (ctx, k) => { const ed = ctx.editor(); const b = selectedBlocks(ed)[0]; if (!b) return; if (k === "0") { b.dataset.notoc = "1"; return ctx.changed(); } document.execCommand("formatBlock", false, `h${k}`); delete selectedBlocks(ed)[0]?.dataset?.notoc; ctx.changed(); };

const renumberNotes = (ed) => {
  ["foot", "end"].forEach((kind) => {
    const sups = [...ed.querySelectorAll(`sup.nb-fn[data-kind="${kind}"]`)]; const box = ed.querySelector(`[data-nb-notes="${kind}"] ol`);
    sups.forEach((s, i) => { const a = s.querySelector("a"); if (a) a.textContent = String(i + 1); });
    if (box) { const items = [...box.children]; sups.forEach((s, i) => { const li = items.find((l) => l.dataset.fn === s.dataset.fn); if (li) box.appendChild(li); }); [...box.children].forEach((l) => { if (!sups.some((s) => s.dataset.fn === l.dataset.fn)) l.remove(); }); }
  });
};
const addNote = async (ctx, kind) => {
  const ed = ctx.editor(); const r = await ctx.form({ title: kind === "foot" ? "Footnote" : "Endnote", fields: [{ key: "t", label: "Note text", type: "textarea" }] }); if (!r?.t) return;
  const id = uid("fn"); insertHTML(ctx, `<sup class="nb-fn" data-kind="${kind}" data-fn="${id}" contenteditable="false"><a href="#note-${id}">0</a></sup>`);
  let box = ed.querySelector(`[data-nb-notes="${kind}"]`);
  if (!box) { ed.insertAdjacentHTML("beforeend", `<div class="nb-notes" data-nb-notes="${kind}"><div class="nb-notes-title">${kind === "foot" ? "Footnotes" : "Endnotes"}</div><ol></ol></div>`); box = ed.querySelector(`[data-nb-notes="${kind}"]`); }
  box.querySelector("ol").insertAdjacentHTML("beforeend", `<li id="note-${id}" data-fn="${id}">${esc(r.t)}</li>`); renumberNotes(ed); ctx.changed();
};
A.footnote = (ctx) => addNote(ctx, "foot"); A.endnote = (ctx) => addNote(ctx, "end");
A.fn = (ctx, k) => { const ed = ctx.editor(); const all = [...ed.querySelectorAll("sup.nb-fn")]; if (!all.length) return ctx.toast("No notes yet."); const s = window.getSelection(); const cur = s.rangeCount ? s.getRangeAt(0) : null; let idx = all.findIndex((n) => cur && (cur.comparePoint(n, 0) > 0 || false)); if (k === "next") { const nx = all.find((n) => cur && cur.comparePoint(n, 0) > 0) || all[0]; nx.scrollIntoView({ block: "center", behavior: "smooth" }); } else { const pv = [...all].reverse().find((n) => cur && cur.comparePoint(n, 0) < 0) || all[all.length - 1]; pv.scrollIntoView({ block: "center", behavior: "smooth" }); } void idx; };
A.showNotes = (ctx) => { const n = ctx.editor().querySelector("[data-nb-notes]"); n ? n.scrollIntoView({ behavior: "smooth", block: "center" }) : ctx.toast("No footnotes or endnotes yet."); };

export const fmtCite = (s, style, full = false) => {
  const au = s.author || "Unknown", yr = s.year || "n.d.", t = s.title || "Untitled", pub = s.publisher || "", url = s.url ? ` ${s.url}` : "";
  const last = (au.split(",")[0] || au).trim().split(" ").slice(-1)[0];
  if (!full) return style === "IEEE" ? `[${s._n || 1}]` : style === "MLA" ? `(${last})` : `(${last}, ${yr})`;
  if (style === "MLA") return `${au}. <i>${esc(t)}</i>. ${esc(pub)}${pub ? ", " : ""}${esc(yr)}.${esc(url)}`;
  if (style === "Chicago") return `${esc(au)}. <i>${esc(t)}</i>. ${esc(pub)}${pub ? ", " : ""}${esc(yr)}.${esc(url)}`;
  if (style === "Harvard") return `${esc(au)} (${esc(yr)}) <i>${esc(t)}</i>. ${esc(pub)}.${esc(url)}`;
  if (style === "IEEE") return `[${s._n || 1}] ${esc(au)}, "${esc(t)}," ${esc(pub)}, ${esc(yr)}.${esc(url)}`;
  return `${esc(au)} (${esc(yr)}). <i>${esc(t)}</i>. ${esc(pub)}.${esc(url)}`;
};
const SRC_FIELDS = [{ key: "author", label: "Author (Last, First)", type: "text" }, { key: "title", label: "Title", type: "text" }, { key: "year", label: "Year", type: "text" }, { key: "publisher", label: "Publisher / website", type: "text" }, { key: "url", label: "URL (optional)", type: "text" }];
A.cite = async (ctx, k) => {
  const st = getState();
  if (k === "new") { const r = await ctx.form({ title: "Add new source", fields: SRC_FIELDS }); if (!r?.title) return; const s = { id: uid("src"), ...r }; setState({ sources: [...st.sources, s] }); return insertHTML(ctx, `<span class="nb-cite" data-src="${s.id}">${esc(fmtCite({ ...s, _n: st.sources.length + 1 }, st.citeStyle))}</span>`); }
  if (!st.sources.length) return A.cite(ctx, "new");
  const r = await ctx.form({ title: "Insert citation", fields: [{ key: "i", label: "Source", type: "select", options: st.sources.map((s, i) => [String(i), `${s.author || "?"} — ${s.title}`]) }] }); if (!r) return;
  const s = st.sources[+r.i]; insertHTML(ctx, `<span class="nb-cite" data-src="${s.id}">${esc(fmtCite({ ...s, _n: +r.i + 1 }, st.citeStyle))}</span>`);
};
A.manageSources = (ctx) => ctx.openDialog("sources");
A.cs = (ctx, k) => { setState({ citeStyle: k }); ctx.toast(`Citation style: ${k}`); };
A.bib = (ctx, title) => { const st = getState(); if (!st.sources.length) return ctx.toast("Add sources first (Manage Sources)."); const list = [...st.sources].map((s, i) => ({ ...s, _n: i + 1 })); if (st.citeStyle !== "IEEE") list.sort((a, b) => (a.author || "").localeCompare(b.author || "")); insertHTML(ctx, `<div class="nb-bib"><h2>${esc(title)}</h2>${list.map((s) => `<p style="padding-left:2em;text-indent:-2em">${fmtCite(s, st.citeStyle, true)}</p>`).join("")}</div><p><br></p>`); };
const capNums = (ed) => { const cnt = {}; ed.querySelectorAll(".nb-caption").forEach((c) => { const l = c.dataset.label; cnt[l] = (cnt[l] || 0) + 1; const n = c.querySelector(".nb-capn"); if (n) n.textContent = String(cnt[l]); }); };
A.caption = async (ctx) => {
  const ed = ctx.editor(); if (!ed) return;
  const r0 = restoreSelection(ed); let target = null;
  if (r0) {
    const n = r0.commonAncestorContainer; const el = n.nodeType === 1 ? n : n.parentElement;
    target = el?.closest?.("table") || null;
    if (!target && r0.startContainer.nodeType === 1) { const c = r0.startContainer.childNodes[r0.startOffset]; if (c && c.nodeType === 1) target = c.tagName === "IMG" ? c : c.querySelector?.("img") || null; }
    if (!target) target = el?.closest?.("img, figure") || ed.querySelector("img.nb-selected, img[data-selected='1'], .nb-img-selected") || null;
  }
  const isTable = target?.tagName === "TABLE";
  const r = await ctx.form({ title: "Insert caption", fields: [{ key: "l", label: "Label", type: "select", options: [["Figure", "Figure"], ["Table", "Table"], ["Equation", "Equation"], ["Chart", "Chart"]], default: isTable ? "Table" : "Figure" }, { key: "pos", label: "Position", type: "select", options: [["below", "Below the item"], ["above", "Above the item"]], default: isTable ? "above" : "below" }, { key: "t", label: "Caption text", type: "text" }] });
  if (!r) return;
  const id = uid("cap");
  const html = `<p class="nb-caption" id="${id}" data-label="${esc(r.l)}" style="text-align:center;font-size:.9em;color:#64748b;margin:4px 0 10px"><b>${esc(r.l)} <span class="nb-capn">0</span></b>${r.t ? `: ${esc(r.t)}` : ""}</p>`;
  if (target && ed.contains(target)) {
    let blk = target; while (blk.parentElement && blk.parentElement !== ed && !/^(P|DIV|FIGURE|TABLE)$/.test(blk.tagName)) blk = blk.parentElement;
    if (blk.tagName === "DIV" && blk.parentElement !== ed && blk.querySelector("img,table") !== null && blk.parentElement.tagName !== "BODY") { /* keep */ }
    const tmp = document.createElement("div"); tmp.innerHTML = html; const node = tmp.firstChild;
    blk.parentNode.insertBefore(node, r.pos === "above" ? blk : blk.nextSibling);
    ctx.changed();
  } else insertHTML(ctx, html + "<p><br></p>");
  capNums(ed); ctx.changed(); ctx.toast?.(`${r.l} caption added.`);
};
A.tableOfFigures = async (ctx) => { const ed = ctx.editor(); const r = await ctx.form({ title: "Table of figures", fields: [{ key: "l", label: "Caption label", type: "select", options: [["Figure", "Figure"], ["Table", "Table"], ["Equation", "Equation"], ["Chart", "Chart"]] }] }); if (!r) return; const caps = [...ed.querySelectorAll(`.nb-caption[data-label="${r.l}"]`)]; if (!caps.length) return ctx.toast(`No ${r.l} captions found.`); insertHTML(ctx, `<div class="nb-tof" data-label="${r.l}" contenteditable="false"><div class="nb-toc-title">Table of ${r.l}s</div>${caps.map((c) => `<a href="#${c.id}" style="display:block">${esc(c.textContent)}</a>`).join("")}</div><p><br></p>`); };
A.updateFigures = (ctx) => { const ed = ctx.editor(); capNums(ed); ed.querySelectorAll(".nb-tof").forEach((t) => { const caps = [...ed.querySelectorAll(`.nb-caption[data-label="${t.dataset.label}"]`)]; t.innerHTML = `<div class="nb-toc-title">Table of ${t.dataset.label}s</div>${caps.map((c) => `<a href="#${c.id}" style="display:block">${esc(c.textContent)}</a>`).join("")}`; }); ctx.changed(); ctx.toast("Updated."); };
A.markEntry = async (ctx) => { const ed = ctx.editor(); const t = selectedText(ed).trim(); const r = await ctx.form({ title: "Mark index entry", fields: [{ key: "w", label: "Entry", type: "text", default: t }] }); if (!r?.w) return; const id = uid("ix"); insertHTML(ctx, `<span class="nb-idx" id="${id}" data-idx="${esc(r.w)}">${esc(t || r.w)}</span>`); };
const idxHtml = (ed) => { const m = {}; ed.querySelectorAll(".nb-idx").forEach((s) => { (m[s.dataset.idx] ||= []).push(s.id); }); const keys = Object.keys(m).sort((a, b) => a.localeCompare(b)); return `<div class="nb-index" contenteditable="false"><div class="nb-toc-title">Index</div>${keys.map((k) => `<div>${esc(k)} — ${m[k].map((id, i) => `<a href="#${id}">${i + 1}</a>`).join(", ")}</div>`).join("") || '<p style="color:#94a3b8">No entries marked.</p>'}</div>`; };
A.insertIndex = (ctx) => { ctx.editor().querySelectorAll(".nb-index").forEach((n) => n.remove()); insertHTML(ctx, idxHtml(ctx.editor()) + "<p><br></p>"); };
A.updateIndex = (ctx) => { const ed = ctx.editor(); const x = ed.querySelector(".nb-index"); if (!x) return ctx.toast("No index yet."); x.outerHTML = idxHtml(ed); ctx.changed(); };
A.markCitation = async (ctx) => { const t = selectedText(ctx.editor()).trim(); const r = await ctx.form({ title: "Mark legal citation", fields: [{ key: "w", label: "Citation", type: "text", default: t }, { key: "c", label: "Category", type: "select", options: [["Cases", "Cases"], ["Statutes", "Statutes"], ["Rules", "Rules"], ["Other", "Other"]] }] }); if (!r?.w) return; insertHTML(ctx, `<span class="nb-toa" id="${uid("toa")}" data-cat="${r.c}" data-w="${esc(r.w)}">${esc(t || r.w)}</span>`); };
A.insertToa = (ctx) => { const ed = ctx.editor(); const m = {}; ed.querySelectorAll(".nb-toa").forEach((s) => { (m[s.dataset.cat] ||= []).push(s); }); const cats = Object.keys(m); if (!cats.length) return ctx.toast("Mark citations first."); insertHTML(ctx, `<div class="nb-index" contenteditable="false"><div class="nb-toc-title">Table of Authorities</div>${cats.map((c) => `<b>${c}</b>${m[c].map((s) => `<div><a href="#${s.id}">${esc(s.dataset.w)}</a></div>`).join("")}`).join("")}</div><p><br></p>`); };

// ================= MAILINGS =================
const win = (ctx, html) => { const w = window.open("", "_blank"); if (!w) return ctx.toast("Allow pop-ups to print."); w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 500); };
A.envelopes = async (ctx) => { const r = await ctx.form({ title: "Envelope", fields: [{ key: "from", label: "Sender address", type: "textarea" }, { key: "to", label: "Recipient address", type: "textarea" }] }); if (!r) return; const e = (s) => esc(s).replace(/\n/g, "<br>"); win(ctx, `<style>@page{size:9.5in 4.125in;margin:.4in}body{font-family:Arial;margin:0}.f{font-size:12px;line-height:1.4}.t{position:absolute;left:3.6in;top:1.7in;font-size:16px;line-height:1.5}</style><div class="f">${e(r.from)}</div><div class="t">${e(r.to)}</div>`); };
A.labels = async (ctx) => { const r = await ctx.form({ title: "Labels", fields: [{ key: "a", label: "Label text (one label)", type: "textarea" }, { key: "n", label: "How many labels", type: "number", default: 30 }, { key: "c", label: "Columns", type: "number", default: 3 }] }); if (!r) return; const e = esc(r.a).replace(/\n/g, "<br>"); win(ctx, `<style>@page{margin:.5in}body{font-family:Arial;font-size:13px;margin:0}.g{display:grid;grid-template-columns:repeat(${+r.c || 3},1fr);gap:0}.l{border:1px dashed #ccc;padding:.18in .15in;height:1in;box-sizing:border-box;overflow:hidden}</style><div class="g">${Array.from({ length: Math.min(+r.n || 30, 200) }, () => `<div class="l">${e}</div>`).join("")}</div>`); };
A.mm = (ctx, k) => { setState({ merge: { mode: k } }); ctx.refresh(); ctx.toast(k === "normal" ? "Mail merge off." : `Mail merge: ${k}. Now Select Recipients.`); };
export function parseCsv(text) {
  const rows = []; let row = [], cur = "", q = false; const t = text.replace(/\r/g, "");
  const sepC = (t.split("\n")[0].match(/\t/g) || []).length ? "\t" : (t.split("\n")[0].match(/;/g) || []).length > (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === sepC) { row.push(cur); cur = ""; } else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
export const setRecipients = (ctx, text) => { const rows = parseCsv(text); if (rows.length < 2) return ctx.toast("Need a header row and at least one person."); const fields = rows[0].map((s) => s.trim()).filter(Boolean); const data = rows.slice(1).map((r) => Object.fromEntries(fields.map((f, i) => [f, (r[i] || "").trim()]))); setState({ merge: { fields, rows: data.slice(0, 500), index: 0 } }); ctx.refresh(); ctx.toast(`${Math.min(data.length, 500)} recipients loaded.`); };
A.rc = async (ctx, k) => {
  if (k === "clear") { setState({ merge: { fields: [], rows: [], index: 0, preview: false } }); ctx.refresh(); return; }
  if (k === "file") { const i = document.createElement("input"); i.type = "file"; i.accept = ".csv,.tsv,.txt"; i.onchange = async () => { const f = i.files?.[0]; if (f) setRecipients(ctx, await f.text()); }; i.click(); return; }
  const r = await ctx.form({ title: "Recipients (CSV)", okLabel: "Load", fields: [{ key: "t", label: "First line = field names, e.g.\nName,Email,City\nAsha,asha@example.com,Pune", type: "textarea", default: getState().merge.rows.length ? [getState().merge.fields.join(","), ...getState().merge.rows.map((r) => getState().merge.fields.map((f) => r[f]).join(","))].join("\n") : "Name,Email\n" }] }); if (r) setRecipients(ctx, r.t);
};
A.editRecipients = (ctx) => ctx.openDialog("recipients");
A.highlightFields = (ctx) => { const m = getState().merge; setState({ merge: { highlight: !m.highlight } }); ctx.refresh(); ctx.setToggle("highlightFields", !m.highlight); };
const fld = (n) => `<span class="nb-merge" data-field="${esc(n)}" contenteditable="false">«${esc(n)}»</span>`;
A.mf = (ctx, n) => insertHTML(ctx, fld(n) + "&nbsp;");
A.addressBlock = (ctx) => { const f = getState().merge.fields; const pick = (re, d) => f.find((x) => re.test(x)) || d; insertHTML(ctx, `<p>${fld(pick(/name/i, "Name"))}<br>${fld(pick(/addr|street/i, "Address"))}<br>${fld(pick(/city/i, "City"))}</p>`); };
A.greetingLine = (ctx) => { const f = getState().merge.fields; insertHTML(ctx, `<p>Dear ${fld(f.find((x) => /name/i.test(x)) || "Name")},</p>`); };
A.rule = async (ctx, k) => {
  if (k === "clear") { setState({ merge: { skipEmpty: "" } }); return ctx.toast("Rules cleared."); }
  const fields = getState().merge.fields; if (!fields.length) return ctx.toast("Load recipients first.");
  if (k === "skipEmpty") { const r = await ctx.form({ title: "Skip record if empty", fields: [{ key: "f", label: "Field", type: "select", options: fields.map((f) => [f, f]) }] }); if (r) { setState({ merge: { skipEmpty: r.f } }); ctx.toast(`Records with empty "${r.f}" will be skipped.`); } return; }
  const r = await ctx.form({ title: "IF … THEN", fields: [{ key: "f", label: "Field", type: "select", options: fields.map((f) => [f, f]) }, { key: "v", label: "equals (leave empty = has any value)", type: "text" }, { key: "t", label: "Text to show", type: "text" }] }); if (r) insertHTML(ctx, `<span class="nb-if">{{if ${r.f}${r.v ? ` = ${r.v}` : ""}}}${esc(r.t)}{{endif}}</span>`);
};
export const activeRows = () => { const m = getState().merge; return m.skipEmpty ? m.rows.filter((r) => (r[m.skipEmpty] || "").trim()) : m.rows; };
export function renderPreview(ed) {
  const m = getState().merge; const row = activeRows()[m.index];
  ed.querySelectorAll(".nb-merge").forEach((s) => { const f = s.dataset.field; s.textContent = m.preview && row ? (row[f] ?? "") : `«${f}»`; s.classList.toggle("nb-merge-on", !!(m.preview && row)); });
}
const prev = (ctx, patch) => { setState({ merge: patch }); renderPreview(ctx.editor()); ctx.refresh(); };
A.previewMerge = (ctx) => { const m = getState().merge; if (!m.rows.length) return ctx.toast("Load recipients first."); prev(ctx, { preview: !m.preview }); ctx.setToggle("previewMerge", !m.preview); };
const go = (ctx, i) => { const n = activeRows().length; if (!n) return ctx.toast("No recipients."); prev(ctx, { index: Math.max(0, Math.min(n - 1, i)), preview: true }); ctx.toast(`Record ${Math.max(0, Math.min(n - 1, i)) + 1} of ${n}`); };
A.mergeFirst = (ctx) => go(ctx, 0); A.mergeLast = (ctx) => go(ctx, 9999); A.mergePrev = (ctx) => go(ctx, getState().merge.index - 1); A.mergeNext = (ctx) => go(ctx, getState().merge.index + 1);
A.findRecipient = async (ctx) => { const r = await ctx.form({ title: "Find recipient", fields: [{ key: "q", label: "Name or email contains", type: "text" }] }); if (!r?.q) return; const i = activeRows().findIndex((row) => Object.values(row).some((v) => String(v).toLowerCase().includes(r.q.toLowerCase()))); i < 0 ? ctx.toast("Not found.") : go(ctx, i); };
A.checkErrors = (ctx) => {
  const ed = ctx.editor(); const m = getState().merge; const lines = [];
  const used = [...new Set([...ed.querySelectorAll(".nb-merge")].map((s) => s.dataset.field))];
  if (!m.rows.length) lines.push("⚠ No recipients loaded."); if (!used.length) lines.push("⚠ The note has no merge fields yet.");
  used.filter((f) => !m.fields.includes(f)).forEach((f) => lines.push(`✖ Field «${f}» is not a column of your recipient list.`));
  const emailF = m.fields.find((f) => /e-?mail/i.test(f)); if (!emailF) lines.push("ℹ No Email column found (only needed to send e-mail).");
  const seen = new Set(); m.rows.forEach((r, i) => { used.forEach((f) => { if (m.fields.includes(f) && !String(r[f] || "").trim()) lines.push(`⚠ Row ${i + 1}: «${f}» is empty.`); }); if (emailF) { const e = String(r[emailF] || "").trim().toLowerCase(); if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) lines.push(`✖ Row ${i + 1}: "${e}" is not a valid email.`); if (e && seen.has(e)) lines.push(`⚠ Row ${i + 1}: duplicate email ${e}.`); seen.add(e); } });
  if (!lines.length) lines.push("✔ No problems found. Ready to merge.");
  ctx.openDialog("report", { title: "Check for errors", lines });
};
export function mergedHtml(ed, row) {
  const c = ed.cloneNode(true); c.querySelectorAll("[data-nb-skip]").forEach((n) => n.remove());
  c.querySelectorAll(".nb-merge").forEach((s) => s.replaceWith(document.createTextNode(row?.[s.dataset.field] ?? "")));
  let h = c.innerHTML;
  h = h.replace(/\{\{if\s+([^=}]+?)\s*(?:=\s*([^}]*?))?\s*\}\}([\s\S]*?)\{\{endif\}\}/g, (m, f, v, t) => { const val = String(row?.[f.trim()] ?? "").trim(); return (v === undefined ? !!val : val.toLowerCase() === v.trim().toLowerCase()) ? t : ""; });
  return h;
}
A.fin = async (ctx, k) => {
  const ed = ctx.editor(); const rows = activeRows(); if (!rows.length) return ctx.toast("Load recipients first (Select Recipients).");
  if (k === "email") return ctx.openDialog("mergeSend");
  const parts = rows.map((r) => `<div class="nb-merged" style="break-after:page">${mergedHtml(ed, r)}</div>`);
  if (k === "print") { const w = window.open("", "_blank"); if (!w) return ctx.toast("Allow pop-ups."); w.document.write(`<style>.nb-merged{padding:24px}img{max-width:100%}</style>${parts.join("")}`); w.document.close(); setTimeout(() => w.print(), 500); return; }
  if (k === "download") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`<!doctype html><meta charset="utf-8">${parts.join("")}`], { type: "text/html" })); a.download = "merged.html"; a.click(); return; }
  const ok = await ctx.form({ title: "Edit individual documents", okLabel: "Create", fields: [{ key: "x", label: `This adds ${rows.length} merged copies (one per recipient, each on a new page) at the END of this note. Continue?`, type: "checkbox", default: true }] }); if (!ok?.x) return;
  ed.insertAdjacentHTML("beforeend", parts.map((p) => `<div class="nb-page-break" contenteditable="false"><span>Merged document</span></div>${p}`).join("")); ctx.changed();
};

// ================= REVIEW =================
A.sp = (ctx, k) => { const ed = ctx.editor(); if (k === "ai") return ctx.openDialog("ai", { task: "fix" }); ed.spellcheck = k === "on"; ed.blur(); ed.focus(); ctx.toast(`Spell-check underline ${k}.`); };
A.thesaurus = (ctx) => ctx.openDialog("thesaurus", { word: selectedText(ctx.editor()).trim().split(/\s+/)[0] || "" });
A.wordCount = (ctx) => ctx.openDialog("wordcount");
let utter = null;
A.ra = (ctx, k) => {
  const ss = window.speechSynthesis; if (!ss) return ctx.toast("Your browser cannot read aloud.");
  if (k === "pause") return ss.pause(); if (k === "stop") { ss.cancel(); return; }
  if (["slow", "normal", "fast"].includes(k)) { ctx.state.rate = { slow: 0.75, normal: 1, fast: 1.4 }[k]; return ctx.toast(`Speed: ${k}`); }
  if (ss.paused) return ss.resume();
  ss.cancel(); const t = hasSelection(ctx.editor()) ? window.getSelection().toString() : ctx.editor().innerText; utter = new SpeechSynthesisUtterance(t.slice(0, 30000)); utter.rate = ctx.state.rate || 1; utter.lang = ctx.editor().lang || "en"; ss.speak(utter);
};
A.accessibility = (ctx) => {
  const ed = ctx.editor(); const L = [];
  ed.querySelectorAll("img").forEach((i, n) => { if (!(i.getAttribute("alt") || "").trim()) L.push(`⚠ Picture ${n + 1} has no alt text (screen readers cannot describe it).`); });
  let last = 0; ed.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h) => { const l = +h.tagName[1]; if (last && l > last + 1) L.push(`⚠ Heading "${h.textContent.trim().slice(0, 30)}" skips from level ${last} to ${l}.`); last = l; });
  ed.querySelectorAll("table").forEach((t, i) => { if (!t.querySelector("th")) L.push(`⚠ Table ${i + 1} has no header row.`); });
  ed.querySelectorAll("a").forEach((a) => { if (/^(click here|here|link)$/i.test(a.textContent.trim())) L.push(`⚠ Link text "${a.textContent.trim()}" is not descriptive.`); });
  const lum = (c) => { const m = c.match(/\d+/g); if (!m) return 1; const [r, g, b] = m.map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let low = 0; ed.querySelectorAll("span[style*='color']").forEach((s) => { const cs = getComputedStyle(s); const a = lum(cs.color), b = lum(getComputedStyle(ed).backgroundColor === "rgba(0, 0, 0, 0)" ? "rgb(255,255,255)" : getComputedStyle(ed).backgroundColor); const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < 3 && s.textContent.trim()) low++; }); if (low) L.push(`⚠ ${low} piece(s) of coloured text may have low contrast.`);
  if (!L.length) L.push("✔ No accessibility problems found."); ctx.openDialog("report", { title: "Accessibility check", lines: L });
};
A.translate2 = (ctx) => ctx.hooks.onOpenTranslate?.();
A.lang = (ctx, k) => { const ed = ctx.editor(); ed.lang = k; ed.setAttribute("dir", ["ar", "ur"].includes(k) ? "rtl" : "ltr"); ed.blur(); ed.focus(); ctx.toast(`Proofing language: ${k}`); };
A.newComment = (ctx) => { if (!hasSelection(ctx.editor())) ctx.toast("Select the text you want to comment on first."); ctx.hooks.onOpenComments?.(); };
A.showComments = (ctx) => (ctx.hooks.onToggleComments || ctx.hooks.onOpenComments)?.();
// ---- track changes ----
let tracking = false; let tHandler = null;
const meta = (ctx) => { const by = esc(ctx?.hooks?.getUserName?.() || "You"); return `data-by="${by}" data-t="${Date.now()}" title="${by} · ${new Date().toLocaleString()}"`; };
export function setTracking(ctx, on) {
  const ed = ctx.editor(); tracking = on; if (!ed) return; ed.setAttribute("data-nb-track", on ? "1" : "0");
  if (tHandler) { ed.removeEventListener("beforeinput", tHandler); tHandler = null; }
  if (!on) return;
  tHandler = (e) => {
    const s = window.getSelection(); if (!s.rangeCount) return; const inIns = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest("ins.nb-ins");
    if (e.inputType === "insertText" && e.data) { if (inIns(s.anchorNode)) return; e.preventDefault(); document.execCommand("insertHTML", false, `<ins class="nb-ins" ${meta(ctx)}>${esc(e.data)}</ins>`); ctx.changed(); return; }
    if (e.inputType === "deleteContentBackward" || e.inputType === "deleteContentForward") {
      if (inIns(s.anchorNode) && s.isCollapsed === false) return;
      e.preventDefault(); if (s.isCollapsed) s.modify("extend", e.inputType.endsWith("Backward") ? "backward" : "forward", "character");
      const r = s.getRangeAt(0); if (r.collapsed) return;
      const ins = inIns(r.startContainer); if (ins && ins === inIns(r.endContainer)) { r.deleteContents(); return ctx.changed(); }
      const frag = r.extractContents(); frag.querySelectorAll?.("ins.nb-ins").forEach((i) => i.remove());
      const del = document.createElement("del"); del.className = "nb-del"; { const by = ctx.hooks?.getUserName?.() || "You"; del.setAttribute("data-by", by); del.setAttribute("data-t", String(Date.now())); del.title = `${by} · ${new Date().toLocaleString()}`; } del.appendChild(frag); r.insertNode(del);
      const nr = document.createRange(); e.inputType.endsWith("Backward") ? nr.setStartBefore(del) : nr.setStartAfter(del); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); ctx.changed();
    }
  };
  ed.addEventListener("beforeinput", tHandler);
}
A.trackChanges = (ctx) => { setTracking(ctx, !tracking); ctx.setToggle("trackChanges", tracking); ctx.toast(tracking ? "Track Changes is ON. Edits are recorded." : "Track Changes is off."); };
A.mk = (ctx, k) => { ctx.editor().parentElement.parentElement.setAttribute("data-nb-markup", k); };
A.reviewPane = (ctx) => ctx.openDialog("changes");
const changes = (ed) => [...ed.querySelectorAll("ins.nb-ins,del.nb-del")];
const unwrap = (n) => { while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n); n.remove(); };
const cur = (ed) => { const s = window.getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); return n?.closest?.("ins.nb-ins,del.nb-del") || changes(ed)[0]; };
A.acc = (ctx, k) => { const ed = ctx.editor(); (k === "all" ? changes(ed) : [cur(ed)].filter(Boolean)).forEach((c) => (c.tagName === "INS" ? unwrap(c) : c.remove())); ctx.changed(); };
A.rej = (ctx, k) => { const ed = ctx.editor(); (k === "all" ? changes(ed) : [cur(ed)].filter(Boolean)).forEach((c) => (c.tagName === "INS" ? c.remove() : unwrap(c))); ctx.changed(); };
const hop = (ctx, d) => { const ed = ctx.editor(); const list = changes(ed); if (!list.length) return ctx.toast("No tracked changes."); const c = cur(ed); const i = Math.max(0, list.indexOf(c)); const t = list[(i + d + list.length) % list.length]; t.scrollIntoView({ block: "center", behavior: "smooth" }); const r = document.createRange(); r.selectNodeContents(t); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); };
A.nextChange = (ctx) => hop(ctx, 1); A.prevChange = (ctx) => hop(ctx, -1);
A.compare = (ctx) => ctx.openDialog("compare");
export function wordDiff(a, b) {
  const x = a.split(/(\s+)/).filter((t) => t !== ""), y = b.split(/(\s+)/).filter((t) => t !== "");
  if (x.length * y.length > 4e6) return [{ t: "d", v: a }, { t: "i", v: b }];
  const n = x.length, m = y.length; const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0; const push = (t, v) => { const l = out[out.length - 1]; if (l && l.t === t) l.v += v; else out.push({ t, v }); };
  while (i < n && j < m) { if (x[i] === y[j]) { push("e", x[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) push("d", x[i++]); else push("i", y[j++]); }
  while (i < n) push("d", x[i++]); while (j < m) push("i", y[j++]); return out;
}
A.restrict = async (ctx) => {
  const ed = ctx.editor(); const locked = ed.getAttribute("contenteditable") === "false" && ed.dataset.nbLocked === "1";
  const st = getState();
  if (locked) { if (st.lockHash) { const r = await ctx.form({ title: "Stop protection", fields: [{ key: "p", label: "Password", type: "password" }] }); if (!r || (await sha(r.p)) !== st.lockHash) return ctx.toast("Wrong password."); } ed.setAttribute("contenteditable", "true"); delete ed.dataset.nbLocked; ctx.setToggle("restrict", false); return ctx.toast("Editing allowed."); }
  const r = await ctx.form({ title: "Restrict editing", fields: [{ key: "p", label: "Password (optional)", type: "password" }] }); if (!r) return;
  setState({ lockHash: r.p ? await sha(r.p) : "" }); ed.setAttribute("contenteditable", "false"); ed.dataset.nbLocked = "1"; ctx.setToggle("restrict", true); ctx.toast("Note is now read-only (this session).");
};
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`stiknex:${s}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
A.inkStart = (ctx) => ctx.hooks.onTogglePen?.();
A.inkHide = (ctx) => { const c = ctx.area().querySelector("canvas"); if (!c) return ctx.toast("No ink on this page."); const hide = c.style.visibility !== "hidden"; c.style.visibility = hide ? "hidden" : ""; ctx.setToggle("inkHide", hide); };

export const DOC_ACTIONS = A;
