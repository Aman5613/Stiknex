// Guided tours (driver.js, lazy-loaded so it costs nothing until a tour starts).
// Steps whose element is not on screen are skipped, so a tour never breaks when the layout differs (phone, zen mode...).
const TOURS = {
  notepad: [
    { sel: ".nb-rtabs", title: "Ribbon tabs", text: "Just like Word: File, Home, Insert, Design, Layout, References, Mailings, Review, View and Help. Click a tab to see its tools." },
    { sel: ".nb-rbody", title: "Tools of the tab", text: "One row of tools for the selected tab — no scrolling. Hover any icon to see what it does." },
    { sel: "[contenteditable='true']", title: "Your page", text: "Type here. Paste text or images, use / for quick commands, and Ctrl+F opens the Find & Replace of the notepad." },
    { sel: ".nb-rtabs", title: "Need help?", text: "Open Help → Feedback anytime. For urgent issues use Email now, or Send to admin and the team is notified instantly." },
  ],
  whiteboard: [
    { sel: "canvas", title: "Canvas", text: "Draw, drop shapes and sticky notes. Scroll to pan, pinch or Ctrl+scroll to zoom." },
    { sel: "[data-tour='wb-title']", title: "Board name", text: "Rename your board here. It saves automatically on this device." },
    { sel: "[data-tour='wb-export']", title: "Export", text: "Download the board as a PNG image." },
  ],
  sticky: [
    { sel: "[data-tour='sticky-add']", title: "Add a note", text: "Type in the quick bar below, then press Add (or Enter). Use the + Add menu for checklists, documents and mind maps." },
    { sel: "[data-tour='sticky-list']", title: "Your notes", text: "Every note is saved on this device first and synced when you are online. Drag, pin, colour or open any note." },
    { sel: "[data-tour='sticky-search']", title: "Smart search", text: "Search titles, text, tasks, tags, links and even images. Press Ctrl+K for the command palette." },
  ],
};

export function tourSeen(id) { try { return localStorage.getItem(`stkx_tour_${id}`) === "1"; } catch { return false; } }
export function markTour(id) { try { localStorage.setItem(`stkx_tour_${id}`, "1"); } catch { /* ignore */ } }

export async function startTour(id, extra = []) {
  const steps = [...(TOURS[id] || []), ...extra]
    .map((s) => ({ el: s.sel ? document.querySelector(s.sel) : null, s }))
    .filter((x) => x.el)
    .map(({ el, s }) => ({ element: el, popover: { title: s.title, description: s.text } }));
  if (!steps.length) return false;
  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]);
  const d = driver({ showProgress: true, allowClose: true, overlayOpacity: 0.55, steps, onDestroyed: () => markTour(id) });
  d.drive();
  return true;
}

/** Start once, the first time a person opens a tool (after the page has rendered). */
export function autoTour(id, delay = 1200) {
  if (tourSeen(id)) return () => {};
  const t = setTimeout(() => { startTour(id); }, delay);
  return () => clearTimeout(t);
}
