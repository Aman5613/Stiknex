import React, { useState, useRef, useEffect } from "react";
import { autoTour, startTour } from "../../utils/tour";
import { useAppContext } from "../../context/AppContext";
import { Excalidraw, exportToBlob, reconcileElements, CaptureUpdateAction } from "@excalidraw/excalidraw";
import { emitWhiteboardLive, emitWhiteboardCursor } from "../../services/socketService";
import { blobFromDataUrl, hasAiAccess } from "../../services/aiService";
import { diffChangedElements, markKnown, throttleLatest, colorFor } from "../../services/liveMerge";
import "@excalidraw/excalidraw/index.css";
import swal from "sweetalert";

export default function WhiteboardEditor({ whiteboard, onClose, onUpdate }) {
  useEffect(() => autoTour("whiteboard"), []);
  const { darkMode, toggleDarkMode } = useAppContext();
  const [title, setTitle] = useState(whiteboard.title || "Untitled Drawing");
  const [excalidrawAPI, setExcalidrawAPI] = useState(null);

  // Throttle saves to avoid performance issues while drawing
  const saveTimeout = useRef(null);
  const isLocalChange = useRef(false);

  // ---- Phase 4: live collaboration (element-level merge + live cursors) -------------------------------
  const knownRef = useRef(new Map()); // element id -> "version:nonce" that peers already have
  const sentFilesRef = useRef(new Set());
  const cursorsRef = useRef(new Map()); // deviceId -> { collab, seen }
  const wbId = whiteboard.clientId || whiteboard.id;

  // Accumulate (never drop) changed elements/files between flushes; latest version of an element wins.
  const bufRef = useRef({ els: new Map(), files: null, id: null });
  const flushLive = useRef(
    throttleLatest(() => {
      const b = bufRef.current;
      if (!b.els.size && !b.files) return;
      const elements = Array.from(b.els.values());
      const files = b.files;
      const id = b.id;
      bufRef.current = { els: new Map(), files: null, id };
      emitWhiteboardLive({ wbId: id, elements, files });
    }, 30)
  ).current;
  const sendLive = (id, changed, files) => {
    const b = bufRef.current;
    b.id = id;
    for (const el of changed) b.els.set(el.id, el);
    if (files) b.files = { ...(b.files || {}), ...files };
    flushLive();
  };

  const sendCursor = useRef(
    throttleLatest((id, pointer, button, name) => {
      if (typeof document !== "undefined" && document.hidden) return; // save Ably message quota
      emitWhiteboardCursor({ wbId: id, pointer, button, name });
    }, 60)
  ).current;

  // Remote deltas: merged with Excalidraw's own reconciler (higher version wins per element, ties by nonce),
  // never replacing the whole scene, so two people drawing at once both keep their strokes.
  React.useEffect(() => {
    if (!excalidrawAPI) return undefined;
    const onLive = (e) => {
      const d = e.detail;
      if (!d || d.wbId !== wbId) return;
      try {
        if (d.files && typeof d.files === "object") {
          const incoming = Object.values(d.files).filter((f) => f && f.id && f.dataURL);
          if (incoming.length) excalidrawAPI.addFiles(incoming);
        }
        if (d.fileRefs && typeof d.fileRefs === "object") {
          // big images travel via Vercel Blob: download once, convert to a dataURL Excalidraw understands
          Object.values(d.fileRefs).forEach((ref) => {
            if (!ref?.id || !ref.url || !/^https:\/\//.test(ref.url)) return;
            fetch(ref.url).then((r) => r.blob()).then((b) => new Promise((ok) => {
              const fr = new FileReader();
              fr.onload = () => ok(fr.result);
              fr.readAsDataURL(b);
            })).then((dataURL) => {
              excalidrawAPI.addFiles([{ id: ref.id, mimeType: ref.mimeType || "image/png", dataURL, created: ref.created || Date.now() }]);
            }).catch(() => {});
          });
        }
        const remote = Array.isArray(d.elements) ? d.elements.filter((el) => el && el.type) : [];
        if (!remote.length) return;
        const local = excalidrawAPI.getSceneElementsIncludingDeleted();
        const merged = reconcileElements(local, remote, excalidrawAPI.getAppState());
        markKnown(remote, knownRef.current); // do not echo what we just received
        excalidrawAPI.updateScene({ elements: merged, captureUpdate: CaptureUpdateAction.NEVER });
      } catch (err) {
        console.warn("Could not merge live whiteboard update:", err);
      }
    };
    const onCursor = (e) => {
      const d = e.detail;
      if (!d || d.wbId !== wbId || !d.pointer) return;
      const key = d.deviceId + (d.tabId || "");
      cursorsRef.current.set(key, {
        seen: Date.now(),
        collab: {
          pointer: { x: d.pointer.x, y: d.pointer.y, tool: d.pointer.tool || "pointer" },
          button: d.button || "up",
          username: d.name || d.deviceName || "Collaborator",
          color: colorFor(key),
          id: key,
        },
      });
      const map = new Map();
      cursorsRef.current.forEach((v, k) => map.set(k, v.collab));
      excalidrawAPI.updateScene({ collaborators: map });
    };
    // drop cursors that went quiet (device left / tab closed)
    const sweep = setInterval(() => {
      let changed = false;
      const now = Date.now();
      cursorsRef.current.forEach((v, k) => {
        if (now - v.seen > 6000) { cursorsRef.current.delete(k); changed = true; }
      });
      if (changed) {
        const map = new Map();
        cursorsRef.current.forEach((v, k) => map.set(k, v.collab));
        try { excalidrawAPI.updateScene({ collaborators: map }); } catch { /* editor closing */ }
      }
    }, 2000);
    window.addEventListener("stiknex_wb_live", onLive);
    window.addEventListener("stiknex_wb_cursor", onCursor);
    return () => {
      clearInterval(sweep);
      window.removeEventListener("stiknex_wb_live", onLive);
      window.removeEventListener("stiknex_wb_cursor", onCursor);
    };
  }, [excalidrawAPI, wbId]);

  // The saved (REST / full-scene) copy of the board arriving later is MERGED too, never blindly replaced.
  React.useEffect(() => {
    if (!excalidrawAPI || !Array.isArray(whiteboard?.elements)) return;
    if (isLocalChange.current) return;
    try {
      const remote = whiteboard.elements.filter((el) => el && el.type);
      const local = excalidrawAPI.getSceneElementsIncludingDeleted();
      const merged = reconcileElements(local, remote, excalidrawAPI.getAppState());
      const same = merged.length === local.length && merged.every((el, i) => el === local[i] || (el.id === local[i].id && el.version === local[i].version && el.versionNonce === local[i].versionNonce));
      if (!same) {
        markKnown(remote, knownRef.current);
        excalidrawAPI.updateScene({ elements: merged, captureUpdate: CaptureUpdateAction.NEVER });
      }
    } catch (e) {
      console.warn("Could not sync saved whiteboard scene:", e);
    }
  }, [whiteboard?.elements, excalidrawAPI]);

  const handleChange = (elements, appState, files) => {
    // 1) instant: broadcast only the elements that changed (a stroke in progress streams point by point)
    const changed = diffChangedElements(elements, knownRef.current);
    let newFiles = null;
    if (files) {
      for (const f of Object.values(files)) {
        if (f?.id && f.dataURL && !sentFilesRef.current.has(f.id) && f.dataURL.length < 35000) {
          sentFilesRef.current.add(f.id);
          (newFiles ||= {})[f.id] = f;
        }
      }
    }
    if (files && hasAiAccess()) {
      for (const f of Object.values(files)) {
        if (f?.id && f.dataURL && f.dataURL.length >= 35000 && f.dataURL.length < 4_200_000 && !sentFilesRef.current.has(f.id)) {
          sentFilesRef.current.add(f.id);
          blobFromDataUrl(f.dataURL, "whiteboard")
            .then((url) => emitWhiteboardLive({ wbId, elements: [], fileRefs: { [f.id]: { id: f.id, url, mimeType: f.mimeType, created: f.created } } }))
            .catch(() => sentFilesRef.current.delete(f.id));
        }
      }
    }
    if (changed.length || newFiles) sendLive(wbId, changed, newFiles);

    // 2) durable: debounced save of the whole scene (local DB + cloud), as before
    isLocalChange.current = true;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    pendingRef.current = () => onUpdate(whiteboard.id, { elements, appState, files });
    saveTimeout.current = setTimeout(() => {
      saveTimeout.current = null;
      pendingRef.current = null;
      onUpdate(whiteboard.id, { elements, appState, files });
      setTimeout(() => {
        isLocalChange.current = false;
      }, 400);
    }, 400);
  };

  // Never lose the last stroke: a save still waiting in the 400ms debounce is written when the editor closes.
  const pendingRef = useRef(null);
  useEffect(() => () => {
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
      saveTimeout.current = null;
      if (pendingRef.current) pendingRef.current();
    }
  }, []);

  const handlePointerUpdate = (payload) => {
    if (!payload?.pointer) return;
    sendCursor(wbId, payload.pointer, payload.button, undefined);
  };

  const handleTitleChange = (e) => {
    setTitle(e.target.value);
    onUpdate(whiteboard.id, { title: e.target.value });
  };

  const handleExportPng = async () => {
    if (!excalidrawAPI) return;
    const elements = excalidrawAPI.getSceneElements();
    if (!elements || !elements.length) {
      swal("Canvas Empty", "Please draw something before exporting.", "info");
      return;
    }

    try {
      const blob = await exportToBlob({
        elements,
        mimeType: "image/png",
        appState: { ...excalidrawAPI.getAppState(), exportBackground: true },
        files: excalidrawAPI.getFiles(),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      swal("Export Failed", "Could not export as PNG", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gray-50 dark:bg-slate-900 transition-colors duration-300">
      {/* Editor Topbar */}
      <div className="h-16 border-b border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-between px-4 sm:px-6 shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            aria-label="Back to boards"
            title="Back to boards"
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <i className="fa-solid fa-arrow-left"></i>
          </button>
          <input
            type="text"
            data-tour="wb-title"
            aria-label="Board name"
            value={title}
            onChange={handleTitleChange}
            placeholder="Drawing Title"
            className="text-xl font-bold bg-transparent border-none outline-none text-slate-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-500 rounded px-2 py-1 transition-all w-48 sm:w-64"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => startTour("whiteboard")}
            aria-label="Show training"
            className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            title="Show training"
          >
            <i className="fa-solid fa-circle-question"></i>
          </button>
          <button
            onClick={toggleDarkMode}
            className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            title="Toggle Dark Mode"
          >
            {darkMode ? <i className="fa-solid fa-sun"></i> : <i className="fa-solid fa-moon"></i>}
          </button>
          <button
            onClick={handleExportPng}
            data-tour="wb-export"
            title="Export as PNG image"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400 dark:hover:bg-indigo-900/50 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <i className="fa-solid fa-download"></i> <span className="hidden sm:inline">Export PNG</span>
          </button>
        </div>
      </div>

      {/* Excalidraw Canvas */}
      <div className="relative w-full min-h-0 flex-1">
        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          initialData={{
            elements: Array.isArray(whiteboard.elements) ? whiteboard.elements.filter(el => el && el.type) : [],
            appState: (typeof whiteboard.appState === 'object' && whiteboard.appState !== null) ? { ...whiteboard.appState, collaborators: new Map() } : {},
            files: (typeof whiteboard.files === "object" && whiteboard.files !== null) ? whiteboard.files : {},
          }}
          onChange={handleChange}
          onPointerUpdate={handlePointerUpdate}
          theme={darkMode ? "dark" : "light"}
          UIOptions={{
            canvasActions: { loadScene: false, export: false, saveAsImage: false },
          }}
        />
      </div>
    </div>
  );
}
