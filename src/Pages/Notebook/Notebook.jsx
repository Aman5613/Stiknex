import { uploadImageToCloud } from '../../utils/imageUpload';
import { useEffect, useMemo, useRef, useState, useCallback, lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import swal from "sweetalert";
import gsap from "gsap";
import NotebookTopbar from "./NotebookTopbar";
import NotebookBottomDock from "./NotebookBottomDock";
import { useNotebookTools } from "./useNotebookTools";
import NotebookSettingsPanel from "./NotebookSettingsPanel";
import VirtualKeyboard from "./VirtualKeyboard";
import RichTextToolbar from "./RichTextToolbar";
import RibbonPanel from "./ribbon/RibbonPanel";
import FeedbackDialog from "../../Components/FeedbackDialog";
import { paperStyleCss } from "./paperStyles";
import GlobalTooltip from "./ribbon/GlobalTooltip";
import { findRanges, paintHighlights, clearHighlights, revealRange, replaceOne, replaceAll as replaceAllMatches } from "./ribbon/findEngine";
import NotebookContextMenu from "./NotebookContextMenu";
import ImageResizeOverlay from "./ImageResizeOverlay";
import NotebookDrawingCanvas from "./NotebookDrawingCanvas";
import ShapeDrawOverlay from "./ShapeDrawOverlay";
import PageBreaksOverlay from "./PageBreaksOverlay";
import PenControlsBar from "./PenControlsBar";
import PageSEO from "../../Component/SEO/PageSEO";
import WorkspaceSeoSection from "../../Component/SEO/WorkspaceSeoSection";
import { NOTEPAD_SEO_CONTENT } from "../../data/workspaceSeoContent";
import Style from "./Notebook.module.css";
import {
  isExecutableCode,
  extractCleanCodeFromContent,
  runCodeInNewTab,
  broadcastLiveCodeUpdate,
} from "./notebookCodeRunner";
import { useAppContext } from "../../context/AppContext";
import { emitRealtimeNotebookChange } from "../../services/socketService";
import { queueIndex } from "../../services/aiService";
import { sanitizeNoteHtml } from "./sanitizeNoteHtml";
import { useSyncedNote } from "../../hooks/useSyncedNote";
const loadMonaco = () => import("./MonacoCodeEditor");
const MonacoCodeEditor = lazy(loadMonaco);
import NotebookSyncModal from "./NotebookSyncModal";
import TranslationModal from "./TranslationModal";
import CommentSidePanel from "./CommentSidePanel";
import ImageUrlModal from "./ImageUrlModal";
import KeyboardShortcutsModal from "./KeyboardShortcutsModal";
import {
  getSyncIdentity,
  joinPairingSession,
  pushToCloud,
  pullFromCloud,
  recordDeletedNotebookId,
  formatLocalCollisionTitle,
} from "./notebookSyncManager";
import {
  processImageFile,
  plainTextToHtml,
  htmlToPlainText,
  insertImageAtCursor,
  convertSelectionToTodo,
  convertSelectionToNormalText,
  clearFormattingFromSelection,
  createTodoItem,
  placeCursorInTodo,
  applyHighlightColor,
  isSelectionHighlighted,
  toggleTodoSelection,
  toggleListSelection,
} from "./notebookEditorUtils";
import {
  saveImageToDb,
  getImageFromDb,
  deleteImageFromDb,
  saveExtendedNote,
  getExtendedNote,
  deleteExtendedNote,
  saveNotebookComments,
  getNotebookComments,
  deleteNotebookComments,
  saveDrawingToDb,
  getDrawingFromDb,
  deleteDrawingFromDb,
} from "./notebookStorage";
import {
  handleRichClipboardPaste,
  handleTableKeyNavigation,
  insertTableRow,
  deleteTableRow,
  insertTableColumn,
  deleteTableColumn,
  deleteTable,
  insertCodeAsText,
  replaceEditorWithCode,
} from "./notebookClipboard";
import { formatCode } from "./notebookCodeFormatter";
import { NOTEBOOK_FONTS, lazyLoadFont } from "./notebookFonts";

const TEXT_KEY = "notebookContent";
const TITLE_KEY = "notebookTitle";
const SETTINGS_KEY = "notebookSettings";
const NOTEBOOKS_KEY = "stiknexNotebooks";
const ACTIVE_NOTEBOOK_KEY = "stiknexActiveNotebookId";
const DEFAULT_NOTEBOOK_TITLE = "Untitled";

const genId = () =>
  `nb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const nextNotebookTitle = (existing) =>
  existing.length === 0
    ? DEFAULT_NOTEBOOK_TITLE
    : `${DEFAULT_NOTEBOOK_TITLE} ${existing.length + 1}`;

const notebookMetadata = (notebooks) =>
  notebooks.map((notebook) => ({ ...notebook, content: "" }));

// Loads the notebook list, migrating older single-notebook storage
const loadNotebooks = () => {
  try {
    const raw = localStorage.getItem(NOTEBOOKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* fall through to migration */
  }

  const legacyText = localStorage.getItem(TEXT_KEY) || "";
  const legacyTitle = localStorage.getItem(TITLE_KEY);

  const migrated = [
    {
      id: genId(),
      title:
        !legacyTitle || legacyTitle === "Untitled Notebook"
          ? DEFAULT_NOTEBOOK_TITLE
          : legacyTitle,
      content: legacyText,
      updatedAt: Date.now(),
    },
  ];

  try {
    localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(migrated)));
  } catch (error) {
    console.error("Could not save migrated notebook metadata:", error);
  }
  return migrated;
};

const resolveActiveNotebook = (requestedId = null) => {
  const list = loadNotebooks();
  const savedActiveId = localStorage.getItem(ACTIVE_NOTEBOOK_KEY);
  const active =
    list.find((nb) => nb.id === requestedId) ||
    list.find((nb) => nb.id === savedActiveId) ||
    list[0];
  if (active && !active.content) {
    try {
      const cached = localStorage.getItem(`nb_content_${active.id}`);
      if (cached) active.content = cached;
    } catch {}
  }
  return { list, active };
};

const FONT_FAMILIES = {
  poppins: "'Poppins', sans-serif",
  inter: "'Inter', sans-serif",
  roboto: "'Roboto', sans-serif",
  nunito: "'Nunito', sans-serif",
  caveat: "'Caveat', cursive",
  kalam: "'Kalam', cursive",
  patrick: "'Patrick Hand', cursive",
  oswald: "'Oswald', sans-serif",
  merriweather: "'Merriweather', serif",
  playfair: "'Playfair Display', serif",
  fira: "'Fira Code', monospace",
  comic: "'Comic Sans MS', cursive, sans-serif",
};

const FONT_SIZES = { small: 15, medium: 19, large: 23, xlarge: 28 };
const WRITING_WIDTHS = {
  narrow: "min(860px, 90vw)",
  medium: "min(1240px, 93vw)",
  wide: "min(1720px, 96vw)",
};
const LINE_HEIGHTS = { compact: 1.5, comfortable: 1.85, spacious: 2.25 };

const DEFAULT_SETTINGS = {
  fontFamily: "inter",
  fontSize: "medium",
  writingWidth: "medium",
  lineHeight: "comfortable",
  wordWrap: true,
  paperType: "dotted",
  autoSave: true,
  showStats: true,
  autoHideNavbar: false,
};

const loadSettings = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    // Auto-migrate legacy default 'caveat' to 'inter'
    if (parsed.fontFamily === "caveat") {
      parsed.fontFamily = "inter";
      try {
        localStorage.setItem(
          SETTINGS_KEY,
          JSON.stringify({ ...DEFAULT_SETTINGS, ...parsed }),
        );
      } catch {}
    }
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const countWords = (text) => {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
};

const Notebook = () => {
  // Shared audio, timer, snapshots and unicode tools
  const location = useLocation();
  const { darkMode, toggleDarkMode, user, token } = useAppContext();

  const [notebooks, setNotebooks] = useState(
    () => resolveActiveNotebook(location.state?.quickSearchNotebookId).list,
  );
  const [activeNotebookId, setActiveNotebookId] = useState(
    () => resolveActiveNotebook(location.state?.quickSearchNotebookId).active.id,
  );
  const [text, setText] = useState(
    () => resolveActiveNotebook(location.state?.quickSearchNotebookId).active.content || "",
  );
  const [title, setTitle] = useState(
    () => resolveActiveNotebook(location.state?.quickSearchNotebookId).active.title || DEFAULT_NOTEBOOK_TITLE,
  );
  const [settings, setSettings] = useState(loadSettings);
  const [isZenMode, setIsZenMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saveState, setSaveState] = useState("saved");
  const [virtualKeyboardOpen, setVirtualKeyboardOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [altKeyActive, setAltKeyActive] = useState(false);
  const [syncStatus, setSyncStatus] = useState(() => (getSyncIdentity() ? "synced" : "idle"));

  // Phase 3: remote Yjs content is ALWAYS applied (no more "ignore while focused / while in Monaco").
  // Local edits are written to the CRDT synchronously, so the merged string we receive already contains them.
  const handleYjsRemoteContent = useCallback((remote) => {
    if (typeof remote !== "string") return;
    if (editorModeRef.current === "monaco") {
      // Monaco shows plain code. Only accept remote text that is code; never flip the local mode.
      if (remote && isExecutableCode(remote)) setText(remote);
      return;
    }
    const el = editorRef.current;
    if (!el || el.innerHTML === remote) return;
    // Save caret as a text offset, swap content, restore caret (so typing is never interrupted).
    let startOff = null;
    let endOff = null;
    const sel = window.getSelection?.();
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      const r = sel.getRangeAt(0);
      const pre = r.cloneRange();
      pre.selectNodeContents(el);
      pre.setEnd(r.startContainer, r.startOffset);
      startOff = pre.toString().length;
      endOff = startOff + r.toString().length;
    }
    const safe = sanitizeNoteHtml(remote);
    el.innerHTML = safe;
    setText(safe);
    if (startOff !== null) {
      const locate = (off) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let n;
        let left = off;
        while ((n = walker.nextNode())) {
          if (left <= n.nodeValue.length) return [n, left];
          left -= n.nodeValue.length;
        }
        return [el, el.childNodes.length];
      };
      try {
        const [sn, so] = locate(startOff);
        const [en, eo] = locate(endOff);
        const nr = document.createRange();
        nr.setStart(sn, so);
        nr.setEnd(en, eo);
        sel.removeAllRanges();
        sel.addRange(nr);
      } catch { /* caret restore is best-effort */ }
    }
  }, []);

  const { syncStatus: yjsWsStatus, applyLocalText: applyYjsLocalText } = useSyncedNote(
    activeNotebookId,
    user?._id || user?.id,
    token,
    text,
    handleYjsRemoteContent
  );

  const effectiveSyncStatus = (user?._id || user?.id) && token ? yjsWsStatus : syncStatus;
  const cloudSyncTimeoutRef = useRef(null);
  const lastUserEditTimestampRef = useRef(0);

  // Read mode, Book layout, Comments & Translation modals
  const [readMode, setReadMode] = useState(false);
  const [bookLayout, setBookLayout] = useState(false);
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [activeCommentId, setActiveCommentId] = useState(null);
  const [translationModalOpen, setTranslationModalOpen] = useState(false);
  const [selectedTextForTranslate, setSelectedTextForTranslate] = useState("");
  const [imageUrlModalOpen, setImageUrlModalOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [codeExecutable, setCodeExecutable] = useState(false);
  const [isCodePreserved, setIsCodePreserved] = useState(false);
  const [editorMode, setEditorMode] = useState("richtext"); // "richtext" | "monaco"
  const isMonacoActive = editorMode === "monaco";
  // Phase 3: once Monaco has been shown, keep it mounted (hidden) so switching modes never remounts/flashes.
  const [monacoMounted, setMonacoMounted] = useState(false);
  useEffect(() => { if (isMonacoActive) setMonacoMounted(true); }, [isMonacoActive]);
  useEffect(() => { let off = () => {}; import("../../utils/tour").then((m) => { off = m.autoTour("notepad", 1800); }); return () => off(); }, []);
  // Preload the Monaco chunk while the browser is idle so the first switch has no lazy-load blank.
  useEffect(() => {
    const run = () => { loadMonaco().catch(() => {}); };
    if (typeof window.requestIdleCallback === "function") { const id = window.requestIdleCallback(run, { timeout: 4000 }); return () => window.cancelIdleCallback?.(id); }
    const t = setTimeout(run, 1500); return () => clearTimeout(t);
  }, []);
  const editorModeRef = useRef(editorMode);
  const manualRichTextLockRef = useRef(false);
  useEffect(() => {
    editorModeRef.current = editorMode;
  }, [editorMode]);

  // Context menu state
  const [contextMenu, setContextMenu] = useState({
    open: false,
    x: 0,
    y: 0,
  });

  // Selected image for resizing and controls
  const [selectedImage, setSelectedImage] = useState(null);

  // Search state
  const [searchOpen, setSearchOpen] = useState(
    () => Boolean(location.state?.quickSearchNotebookId),
  );
  const [searchQuery, setSearchQuery] = useState(
    () => location.state?.quickSearchQuery || "",
  );
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);

  // Stats
  const [charCount, setCharCount] = useState(0);
  const [wordCount, setWordCount] = useState(0);

  // Pen / Drawing Canvas state
  const [isPenMode, setIsPenMode] = useState(false);
  const [pendingShape, setPendingShape] = useState(null);
  const [penTool, setPenTool] = useState("pen");
  const [penColor, setPenColor] = useState("#111827");
  const [penWidth, setPenWidth] = useState(3);
  const drawingCanvasRef = useRef(null);

  const editorRef = useRef(null);
  const plainPasteRef = useRef(false);
  const paperAreaRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const isInitialLoadRef = useRef(true);
  const statsPillRef = useRef(null);
  const statsContentRef = useRef(null);
  const livePreviewDebounceRef = useRef(null);

  // Stale-closure immune refs
  const notebooksRef = useRef(notebooks);
  useEffect(() => {
    notebooksRef.current = notebooks;
  }, [notebooks]);

  const activeNotebookIdRef = useRef(activeNotebookId);
  useEffect(() => {
    activeNotebookIdRef.current = activeNotebookId;
  }, [activeNotebookId]);

  const titleRef = useRef(title);
  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  const scheduleCloudSync = useCallback((immediate = false) => {
    if (!getSyncIdentity()) return;
    setSyncStatus("syncing");
    clearTimeout(cloudSyncTimeoutRef.current);
    // Write-behind cache: debounce cloud push by 1.2 seconds of user typing silence
    // Instant local save (< 1ms) already happened in IndexedDB & LocalStorage
    const delay = immediate ? 50 : 1200;
    cloudSyncTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await pushToCloud();
        if (result?.success) {
          setSyncStatus("synced");
        } else if (result?.reason === "Offline") {
          setSyncStatus("offline");
        } else {
          console.error("Notebook cloud sync failed:", result?.error || result?.reason);
          setSyncStatus("idle");
        }
      } catch (error) {
        console.error("Notebook cloud sync failed:", error);
        setSyncStatus("idle");
      }
    }, delay);
  }, []);

  // Keep large editor content in IndexedDB and only notebook metadata in localStorage.
  // Initialized early right after refs to guarantee zero TDZ (Temporal Dead Zone) ReferenceErrors
  const persistContent = useCallback(
    async (htmlToSave) => {
      try {
        const currentActiveId = activeNotebookIdRef.current;
        let updatedSnapshot = [];

        setNotebooks((prev) => {
          const updated = prev.map((notebook) =>
            notebook.id === currentActiveId
              ? { ...notebook, content: htmlToSave, updatedAt: Date.now() }
              : notebook,
          );
          updatedSnapshot = updated;
          notebooksRef.current = updated;

          // 1. Save only lightweight metadata to localStorage (safely caught so QuotaExceeded never fails save)
          try {
            localStorage.removeItem(TEXT_KEY);
            localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(updated)));
          } catch (lsErr) {
            console.warn("localStorage quota reached, note safely stored in IndexedDB:", lsErr);
          }
          return updated;
        });

        // Instant save feedback to user (< 5ms)
        setSaveState("saved");
        // Phase 5: keep the semantic-search index fresh (debounced + batched, only for signed-in / consenting users)
        queueIndex({ id: `notebook:${currentActiveId}`, title: titleRef.current, html: htmlToSave, kind: "notebook" });

        // 2. High-capacity content persistence to IndexedDB and fast localStorage cache
        try {
          localStorage.setItem(`nb_content_${currentActiveId}`, htmlToSave);
        } catch {}

        saveExtendedNote(currentActiveId, htmlToSave).catch((idbErr) => {
          console.warn("IndexedDB background save error:", idbErr);
        });

        // Broadcast real-time change to all user's connected devices via Socket.io
        try {
          emitRealtimeNotebookChange({
            notebook: { id: currentActiveId, title: titleRef.current, content: htmlToSave, updatedAt: Date.now() },
            notebooks: updatedSnapshot.length > 0 ? updatedSnapshot : notebooksRef.current,
            comments,
          });
        } catch {}

        scheduleCloudSync();
      } catch (err) {
        console.warn("Notebook save caught non-fatal warning:", err);
        setSaveState("saved");
      }
    },
    [scheduleCloudSync, comments],
  );

  // Pure content detection to strictly prevent scrolling when notepad is empty
  const isNotepadEmpty = useMemo(() => {
    if (!text) return true;
    if (isExecutableCode(text) || /<(?:!DOCTYPE|html|head|body|script|style)\b/i.test(text)) {
      return false;
    }
    const stripped = text
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/\u200B/g, "")
      .trim();
    const hasMedia = /<img|<table|<iframe|<svg|<audio|<video/i.test(text);
    return stripped.length === 0 && !hasMedia;
  }, [text]);

  // Lock scrollTop to 0 whenever notepad is empty so no phantom scrolling can occur
  useEffect(() => {
    if (isNotepadEmpty && paperAreaRef.current) {
      paperAreaRef.current.scrollTop = 0;
    }
  }, [isNotepadEmpty]);

  // Extract clean code snippet for Monaco before callbacks that depend on it.
  // Keeping this memo before handleRunCode prevents TDZ/initialization crashes.
  const monacoCode = useMemo(() => {
    if (!text) return "";
    if (!isExecutableCode(text)) return "";
    if (isMonacoActive && !/&lt;|&gt;/i.test(text)) {
      return text;
    }
    return extractCleanCodeFromContent(text);
  }, [text, isMonacoActive]);

  // Compile & execute HTML, CSS, or JS in a dedicated preview tab
  const handleRunCode = useCallback(
    (explicitCode = null) => {
      let sourceCode = typeof explicitCode === "string" ? explicitCode : "";
      if (!sourceCode) {
        if (isMonacoActive) {
          sourceCode = monacoCode || text || "";
        } else {
          const selection = window.getSelection()?.toString()?.trim();
          // Only use selection if user intentionally highlighted a meaningful code snippet
          if (selection && selection.length > 10 && isExecutableCode(selection)) {
            sourceCode = selection;
          } else {
            sourceCode = editorRef.current?.innerText || text || "";
          }
        }
      }

      // Clean non-breaking spaces (\u00A0), zero-width characters and normalize line endings
      sourceCode = (sourceCode || "")
        .replace(/\u00A0/g, " ")
        .replace(/\u200B/g, "")
        .replace(/\r\n/g, "\n")
        .trim();

      if (!sourceCode) {
        swal({
          title: "No Code to Run",
          text: "Please write or paste HTML, CSS or JavaScript code in the editor.",
          icon: "info",
          timer: 1800,
          buttons: false,
        });
        return;
      }
      runCodeInNewTab(sourceCode, title || "Notebook Code");
    },
    [title, text, isMonacoActive, monacoCode]
  );

  const handleStatsMouseEnter = useCallback(() => {
    if (!statsPillRef.current || !statsContentRef.current) return;
    gsap.killTweensOf([statsPillRef.current, statsContentRef.current]);
    const targetWidth = statsContentRef.current.scrollWidth + 44;
    gsap.to(statsPillRef.current, {
      width: Math.max(320, targetWidth),
      duration: 0.35,
      ease: "power2.out",
    });
    gsap.to(statsContentRef.current, {
      opacity: 1,
      x: 0,
      duration: 0.25,
      delay: 0.05,
      ease: "power2.out",
    });
  }, []);

  const handleStatsMouseLeave = useCallback(() => {
    if (!statsPillRef.current || !statsContentRef.current) return;
    gsap.killTweensOf([statsPillRef.current, statsContentRef.current]);
    gsap.to(statsContentRef.current, {
      opacity: 0,
      x: 8,
      duration: 0.15,
      ease: "power2.in",
    });
    gsap.to(statsPillRef.current, {
      width: 38,
      duration: 0.3,
      ease: "power2.inOut",
    });
  }, []);

  useEffect(() => {
    if (statsPillRef.current && statsContentRef.current) {
      gsap.set(statsPillRef.current, { width: 38 });
      gsap.set(statsContentRef.current, { opacity: 0, x: 8 });
    }
  }, []);
  const notebookTools = useNotebookTools({ text, setText, editorRef, title });

  // Undo / Redo history state
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const isHistoryNavigatingRef = useRef(false);
  const historyDebounceRef = useRef(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const handleStrokeEnd = useCallback(() => {
    if (!drawingCanvasRef.current) return;
    try {
      const dataUrl = drawingCanvasRef.current.toDataURL();
      saveDrawingToDb(activeNotebookId, dataUrl).then((saved) => {
        if (saved) scheduleCloudSync();
      }).catch((error) => {
        console.warn("Could not save notebook drawing:", error);
      });
    } catch (error) {
      console.error("Could not read notebook drawing:", error);
      setSaveState("error");
    }
  }, [activeNotebookId, scheduleCloudSync]);

  const handleClearDrawing = useCallback(() => {
    if (!drawingCanvasRef.current) return;
    const canvas = drawingCanvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    deleteDrawingFromDb(activeNotebookId).catch(() => {});
    scheduleCloudSync();
  }, [activeNotebookId, scheduleCloudSync]);

  const checkIsCodePresent = useCallback(() => {
    if (!editorRef.current) return false;
    const plain = editorRef.current.innerText || "";
    return isExecutableCode(plain);
  }, []);

  // Helper to update text statistics from innerText
  const updateStats = useCallback(() => {
    if (!editorRef.current) return;
    const plain = editorRef.current.innerText || "";
    const clean = plain.replace(/\u200B/g, "").trim();
    setCharCount(clean.length);
    setWordCount(countWords(clean));
    editorRef.current.setAttribute("data-empty", clean === "" ? "true" : "false");

    // Do not let rich-text DOM stats override Monaco mode while Monaco is active
    if (editorModeRef.current === "monaco") return;

    // Dynamic visibility for Run, Format and Code Editor options
    const isCode = isExecutableCode(clean);
    setCodeExecutable(isCode);

    // If user explicitly clicked "Paper Notes", stay in Notepad until they click "Stiknex Editor"
    if (manualRichTextLockRef.current) {
      setIsCodePreserved(isCode);
      return;
    }

    // Phase 3: NO automatic mode switch while typing (that was the Notepad -> Code Editor "glitch").
    // When genuine code is detected, codeExecutable=true already reveals the "Stiknex Editor" option;
    // the user switches on purpose. Pasting code (paste handler) and opening a code note still open Monaco.
    setIsCodePreserved(isCode);
  }, []);

  const handleMonacoChange = useCallback(
    (newCode) => {
      lastUserEditTimestampRef.current = Date.now();
      setText(newCode);
      const executable = isExecutableCode(newCode);
      setCodeExecutable(executable);
      setIsCodePreserved(Boolean(executable && newCode && newCode.trim()));

      // Real-time live code preview synchronization to open Run Tab
      clearTimeout(livePreviewDebounceRef.current);
      livePreviewDebounceRef.current = setTimeout(() => {
        broadcastLiveCodeUpdate(newCode, titleRef.current || "Notebook Code");
      }, 250);

      // Write to the CRDT synchronously (minimal diff) so remote merges never drop the last keystrokes.
      applyYjsLocalText(newCode);

      // Debounced stats update & persistence (400ms)
      if (!settings.autoSave) {
        setSaveState("off");
        return;
      }
      setSaveState("saving");
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        persistContent(newCode);
        setCharCount(newCode.length);
        setWordCount(countWords(newCode));
        setCodeExecutable(isExecutableCode(newCode));
      }, 400);
    },
    [persistContent, settings.autoSave]
  );

  const handleSwitchToRichText = useCallback(() => {
    // Smoothly scroll/slide Monaco Editor UP out of view without unmounting or erasing code
    manualRichTextLockRef.current = true;
    const currentCode = text || monacoCode || "";
    if (editorRef.current) {
      if (currentCode) {
        editorRef.current.innerText = currentCode;
        editorRef.current.setAttribute("data-empty", currentCode.trim() === "" ? "true" : "false");
      } else {
        editorRef.current.innerHTML = "<p><br></p>";
        editorRef.current.setAttribute("data-empty", "true");
      }
    }
    setIsCodePreserved(Boolean(codeExecutable && currentCode.trim()));
    setEditorMode("richtext");
  }, [codeExecutable, monacoCode, text]);

  const handleToggleMonacoMode = useCallback(() => {
    // Smoothly toggle between full-page Code Editor and Paper Notes with full content sync
    if (editorModeRef.current === "monaco") {
      manualRichTextLockRef.current = true;
      const currentCode = text || monacoCode || "";
      if (editorRef.current) {
        if (currentCode) {
          editorRef.current.innerText = currentCode;
          editorRef.current.setAttribute("data-empty", currentCode.trim() === "" ? "true" : "false");
        } else {
          editorRef.current.innerHTML = "<p><br></p>";
          editorRef.current.setAttribute("data-empty", "true");
        }
      }
      setIsCodePreserved(Boolean(codeExecutable && currentCode.trim()));
      setEditorMode("richtext");
    } else {
      manualRichTextLockRef.current = false;
      if (editorRef.current) {
        const decoded = extractCleanCodeFromContent(editorRef.current.innerHTML || "");
        setText(decoded);
        setCodeExecutable(isExecutableCode(decoded));
      }
      setEditorMode("monaco");
    }
  }, [codeExecutable, monacoCode, text]);

  // Push new snapshot to history
  const pushHistorySnapshot = useCallback((html) => {
    if (isHistoryNavigatingRef.current) return;
    if (!html) return;

    const history = historyRef.current;
    const currentIndex = historyIndexRef.current;

    // Skip identical consecutive snapshots
    if (currentIndex >= 0 && history[currentIndex] === html) {
      return;
    }

    const nextHistory = history.slice(0, currentIndex + 1);
    nextHistory.push(html);

    if (nextHistory.length > 60) {
      nextHistory.shift();
    }

    historyRef.current = nextHistory;
    historyIndexRef.current = nextHistory.length - 1;

    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(false);
  }, []);

  // Undo action
  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current -= 1;
    const prevHtml = historyRef.current[historyIndexRef.current];

    if (editorRef.current && prevHtml !== undefined) {
      editorRef.current.innerHTML = sanitizeNoteHtml(prevHtml);
      setText(prevHtml);
      updateStats();
      persistContent(prevHtml);
    }

    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 40);
  }, [persistContent, updateStats]);

  // Redo action
  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current += 1;
    const nextHtml = historyRef.current[historyIndexRef.current];

    if (editorRef.current && nextHtml !== undefined) {
      editorRef.current.innerHTML = sanitizeNoteHtml(nextHtml);
      setText(nextHtml);
      updateStats();
      persistContent(nextHtml);
    }

    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 40);
  }, [persistContent, updateStats]);

  // Synchronize localStorage list & title
  useEffect(() => {
    try {
      localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(notebooks)));
    } catch (error) {
      console.error("Could not save notebook list metadata:", error);
    }
    window.dispatchEvent(new Event("stiknex_notebooks_updated"));
  }, [notebooks]);

  useEffect(() => {
    localStorage.setItem(ACTIVE_NOTEBOOK_KEY, activeNotebookId);
  }, [activeNotebookId]);

  useEffect(() => {
    localStorage.setItem(TITLE_KEY, title);
  }, [title]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error("Could not save notebook settings locally:", error);
    }
  }, [settings]);

  const updateTitle = (newTitle) => {
    autoTitleRef.current = false;
    setTitle(newTitle);
    titleRef.current = newTitle;
    try {
      localStorage.setItem(TITLE_KEY, newTitle);
    } catch {}
    setNotebooks((prev) => {
      const updated = prev.map((nb) =>
        nb.id === activeNotebookIdRef.current ? { ...nb, title: newTitle } : nb,
      );
      notebooksRef.current = updated;
      try {
        localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(updated)));
      } catch {}
      return updated;
    });
    scheduleCloudSync();
  };

  // Trigger content change: updates stats, updates text state, records history, debounces autosave
  const autoTitleRef = useRef(true);
  const handleContentChange = useCallback((isImmediate = false) => {
    lastUserEditTimestampRef.current = Date.now();
    if (!editorRef.current) return;
    if ((editorRef.current.innerText || "").trim() === "" && !editorRef.current.querySelector("img,table,svg,.nb-textbox") && editorRef.current.querySelector("ol,ul")) {
      editorRef.current.innerHTML = "<p><br></p>";
      const p = editorRef.current.firstChild;
      if (p) {
        const sel = window.getSelection();
        const r = document.createRange();
        r.setStart(p, 0);
        r.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(r);
      }
    }
    updateStats();
    const currentHtml = editorRef.current.innerHTML;
    setText(currentHtml);

    // Auto-derive notebook heading from first non-empty line if user hasn't manually renamed it
    const curTitle = titleRef.current || "";
    if (autoTitleRef.current || !curTitle || curTitle === DEFAULT_NOTEBOOK_TITLE || /^Untitled( \d+)?$/.test(curTitle) || /^Stiknex Notebook( \d+)?$/.test(curTitle)) {
      const firstLine = (editorRef.current.innerText || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0 && l !== "\u200B");
      const nextHeading = firstLine ? firstLine.slice(0, 80) : DEFAULT_NOTEBOOK_TITLE;
      if (nextHeading !== curTitle) {
        autoTitleRef.current = true;
        titleRef.current = nextHeading;
        setTitle(nextHeading);
        try { localStorage.setItem(TITLE_KEY, nextHeading); } catch {}
        setNotebooks((prev) => {
          const updated = prev.map((n) => (n.id === activeNotebookIdRef.current ? { ...n, title: nextHeading, updatedAt: new Date().toISOString() } : n));
          notebooksRef.current = updated;
          try { localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(updated))); } catch {}
          return updated;
        });
      }
    }

    // Instant CRDT sync (< 0.02s) to connected mobile/laptop via Yjs
    applyYjsLocalText(currentHtml);

    // Push into history stack
    if (isImmediate) {
      clearTimeout(historyDebounceRef.current);
      pushHistorySnapshot(currentHtml);
    } else {
      clearTimeout(historyDebounceRef.current);
      historyDebounceRef.current = setTimeout(() => {
        pushHistorySnapshot(currentHtml);
      }, 350);
    }

    if (!settings.autoSave) {
      setSaveState("off");
      return;
    }

    setSaveState("saving");
    clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      persistContent(currentHtml);
    }, 400);

  }, [settings.autoSave, persistContent, updateStats, pushHistorySnapshot]);

  // Format code in editor (Alt+Shift+F or context menu)
  const handleFormatCode = useCallback(() => {
    if (!editorRef.current) return;
    const sel = window.getSelection();
    const selText = sel?.toString()?.trim();

    if (sel && !sel.isCollapsed && selText && selText.length > 5 && isExecutableCode(selText)) {
      const formattedSnippet = formatCode(selText);
      insertCodeAsText(editorRef.current, formattedSnippet);
      handleContentChange(true);
      swal({
        title: "Code Formatted!",
        text: "Selected code formatted with clean indentation.",
        icon: "success",
        timer: 1200,
        buttons: false,
      });
    } else {
      const fullText = editorRef.current.innerText || "";
      if (!isExecutableCode(fullText) && !editorRef.current.querySelector("style, script")) {
        return;
      }
      const formatted = formatCode(fullText);
      replaceEditorWithCode(editorRef.current, formatted);
      handleContentChange(true);
      swal({
        title: "Code Formatted!",
        text: "Code formatted with clean indentation (Alt+Shift+F).",
        icon: "success",
        timer: 1200,
        buttons: false,
      });
    }
  }, [handleContentChange]);

  // Load saved comments for active note
  useEffect(() => {
    let cancelled = false;
    const loadComments = async () => {
      try {
        const indexedDbComments = await getNotebookComments(activeNotebookId);
        if (cancelled) return;
        if (indexedDbComments) {
          setComments(indexedDbComments);
          return;
        }
      } catch (error) {
        console.warn("Could not read notebook comments from IndexedDB:", error);
      }

      try {
        const raw = localStorage.getItem(`nb_comments_${activeNotebookId}`);
        if (!cancelled) setComments(raw ? JSON.parse(raw) : []);
      } catch (error) {
        console.error("Could not read notebook comments:", error);
        if (!cancelled) setComments([]);
      }
    };
    loadComments();
    return () => {
      cancelled = true;
    };
  }, [activeNotebookId]);

  const saveComments = useCallback((newComments) => {
    setComments(newComments);
    try {
      localStorage.setItem(`nb_comments_${activeNotebookId}`, JSON.stringify(newComments));
    } catch (error) {
      console.error("Could not save notebook comments locally:", error);
    }
    saveNotebookComments(activeNotebookId, newComments).then((saved) => {
      if (saved) scheduleCloudSync();
    }).catch((error) => {
      console.warn("Could not save notebook comments to IndexedDB:", error);
    });
  }, [activeNotebookId, scheduleCloudSync]);

  // Handle Translate button click
  const handleOpenTranslate = useCallback(() => {
    const sel = window.getSelection();
    let text = "";
    if (sel && !sel.isCollapsed && editorRef.current && editorRef.current.contains(sel.anchorNode)) {
      text = sel.toString().trim();
    }
    setSelectedTextForTranslate(text);
    setTranslationModalOpen(true);
  }, []);

  // Replace selected text with translation
  const handleReplaceTranslation = useCallback((translated) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    try {
      document.execCommand("insertText", false, translated);
    } catch {
      editor.innerHTML += `<p>${translated}</p>`;
    }
    handleContentChange(true);
  }, [handleContentChange]);

  // Insert translation below
  const handleInsertTranslationBelow = useCallback((translated) => {
    const editor = editorRef.current;
    if (!editor) return;
    const p = document.createElement("p");
    p.textContent = translated;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.collapse(false);
      range.insertNode(p);
    } else {
      editor.appendChild(p);
    }
    handleContentChange(true);
  }, [handleContentChange]);

  const commentAuthor = useMemo(() => {
    const n = user?.name || user?.username || user?.fullName || (user?.email ? String(user.email).split("@")[0] : "");
    return { name: n || "You", id: user?._id || user?.id || "local" };
  }, [user]);
  const newCommentId = () => "cmt_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // Selection captured when the panel is opened (textarea focus clears the live selection)
  const pendingSelRef = useRef(null);
  const [pendingQuote, setPendingQuote] = useState("");
  const captureCommentSelection = useCallback(() => {
    const ed = editorRef.current; const sel = window.getSelection();
    if (ed && sel && sel.rangeCount && !sel.isCollapsed && ed.contains(sel.anchorNode)) {
      pendingSelRef.current = sel.getRangeAt(0).cloneRange(); setPendingQuote(sel.toString().trim());
    } else { pendingSelRef.current = null; setPendingQuote(""); }
  }, []);
  const openCommentsWithSelection = useCallback(() => {
    captureCommentSelection(); setCommentPanelOpen(true);
  }, [captureCommentSelection]);

  // Add Comment on selected text from context menu or toolbar
  const handleAddCommentFromSelection = useCallback((savedRange, selectedText) => {
    // Do not create an empty comment: remember the selection and let the user type the text in the panel.
    if (savedRange && selectedText) { try { pendingSelRef.current = savedRange.cloneRange(); } catch { pendingSelRef.current = null; } setPendingQuote(String(selectedText).trim()); }
    setCommentPanelOpen(true);
  }, []);

  // Add Comment on selected text
  const handleAddComment = useCallback((textBody) => {
    const editor = editorRef.current;
    if (!editor) return;
    const commentId = newCommentId();
    let quote = "";
    const range = pendingSelRef.current;
    if (range && editor.contains(range.commonAncestorContainer) && !range.collapsed) {
      quote = range.toString().trim();
      try {
        const mark = document.createElement("mark");
        mark.className = "nb-comment-anchor";
        mark.setAttribute("data-comment-id", commentId);
        mark.appendChild(range.extractContents());
        range.insertNode(mark);
        handleContentChange(true);
      } catch { /* selection spans complex nodes: keep comment unanchored */ }
    }
    pendingSelRef.current = null; setPendingQuote("");
    const newComment = {
      id: commentId, quote, text: textBody,
      author: commentAuthor.name, authorId: commentAuthor.id, replies: [],
      createdAt: new Date().toISOString(), resolved: false,
    };
    saveComments([...comments, newComment]);
    setActiveCommentId(commentId);
  }, [comments, saveComments, handleContentChange, commentAuthor]);

  const handleReplyComment = useCallback((commentId, text) => {
    saveComments(comments.map((c) => c.id === commentId ? { ...c, replies: [...(c.replies || []), { id: newCommentId(), text, author: commentAuthor.name, authorId: commentAuthor.id, createdAt: new Date().toISOString() }] } : c));
  }, [comments, saveComments, commentAuthor]);

  const handleEditComment = useCallback((commentId, text) => {
    saveComments(comments.map((c) => c.id === commentId ? { ...c, text, editedAt: new Date().toISOString() } : c));
  }, [comments, saveComments]);

  const handleJumpToComment = useCallback((commentId) => {
    setActiveCommentId(commentId);
    const ed = editorRef.current; const mark = ed?.querySelector(`mark[data-comment-id="${commentId}"]`);
    if (!mark) return;
    ed.querySelectorAll(".nb-active-comment").forEach((m) => m.classList.remove("nb-active-comment"));
    mark.classList.add("nb-active-comment");
    mark.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => mark.classList.remove("nb-active-comment"), 2200);
  }, []);

  // Delete comment & unwrap mark anchor
  const handleDeleteComment = useCallback((commentId) => {
    const editor = editorRef.current;
    if (editor) {
      const mark = editor.querySelector(`mark[data-comment-id="${commentId}"]`);
      if (mark) {
        const textNode = document.createTextNode(mark.textContent || "");
        mark.parentNode && mark.parentNode.replaceChild(textNode, mark);
        handleContentChange(true);
      }
    }
    saveComments(comments.filter((c) => c.id !== commentId));
  }, [comments, saveComments, handleContentChange]);

  // Toggle resolve comment
  const handleToggleResolveComment = useCallback((commentId) => {
    saveComments(
      comments.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c))
    );
  }, [comments, saveComments]);

  // Click on comment anchor in paper opens side panel
  const handleCommentAnchorClick = useCallback((commentId) => {
    setActiveCommentId(commentId);
    setCommentPanelOpen(true);
  }, []);

  // Insert image from URL
  const handleInsertImageFromUrl = useCallback(({ url, alt, alignment, width }) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const img = document.createElement("img");
    img.src = url;
    img.alt = alt || "Notebook Image";
    img.className = `nb-resizable-image align-${alignment || "center"}`;
    img.style.maxWidth = "100%";
    img.style.height = "auto";
    img.style.display = "block";
    img.style.margin = "12px auto";
    if (width) {
      img.style.width = width;
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const p = document.createElement("p");
      p.appendChild(img);
      range.insertNode(p);
    } else {
      const p = document.createElement("p");
      p.appendChild(img);
      editor.appendChild(p);
    }

    handleContentChange(true);
  }, [handleContentChange]);

  // Load active note on initial render or when active notebook changes
  useEffect(() => {
    let cancelled = false;

    async function loadContent() {
      // 1. Try IndexedDB first
      let rawContent = null;
      try {
        rawContent = await getExtendedNote(activeNotebookId);
      } catch (error) {
        console.warn("Could not read notebook content from IndexedDB:", error);
      }

      // 2. Fast cache: check direct localStorage item
      if (!rawContent) {
        try {
          rawContent = localStorage.getItem(`nb_content_${activeNotebookId}`);
        } catch {}
      }

      // 3. Fallback to localStorage notebook record
      if (!rawContent) {
        const found = notebooksRef.current.find((nb) => nb.id === activeNotebookId);
        rawContent = found ? found.content : "";
      }

      if (cancelled) return;

      // Convert legacy plain text to safe HTML
      const html = plainTextToHtml(rawContent || "");

      if (editorRef.current) {
        editorRef.current.innerHTML = sanitizeNoteHtml(html);

        // Rehydrate valid images and immediately purge broken / empty image placeholders
        let purgedBroken = false;
        const imgs = editorRef.current.querySelectorAll("img");
        for (const img of Array.from(imgs)) {
          const rawSrc = (img.getAttribute("src") || "").trim();
          const imgId = img.getAttribute("data-img-id");

          const isInvalidSrc =
            !rawSrc ||
            rawSrc === window.location.href ||
            rawSrc.endsWith('""') ||
            rawSrc === "#" ||
            rawSrc === "null" ||
            rawSrc === "undefined" ||
            rawSrc.startsWith("blob:") ||
            rawSrc.includes("unsplash.com");

          if (isInvalidSrc) {
            if (imgId) {
              const data = await getImageFromDb(imgId);
              if (data && !cancelled) {
                img.src = data;
              } else {
                img.remove();
                purgedBroken = true;
              }
            } else {
              img.remove();
              purgedBroken = true;
            }
          } else if (img.complete && img.naturalWidth === 0 && !imgId) {
            img.remove();
            purgedBroken = true;
          } else {
            // Attach permanent removal handlers if image fails to load
            img.addEventListener(
              "error",
              () => {
                img.remove();
                handleContentChange();
              },
              { once: true },
            );
            img.addEventListener(
              "load",
              () => {
                if (img.naturalWidth === 0) {
                  img.remove();
                  handleContentChange();
                }
              },
              { once: true },
            );
          }
        }

        const cleanHtml = editorRef.current.innerHTML;
        setText(cleanHtml);
        setSelectedImage(null);
        isInitialLoadRef.current = false;

        // Initialize Undo/Redo history with the clean HTML
        historyRef.current = [cleanHtml];
        historyIndexRef.current = 0;
        setCanUndo(false);
        setCanRedo(false);

        if (purgedBroken) {
          // Immediately save clean content so broken images never return!
          try {
            saveExtendedNote(activeNotebookId, cleanHtml);
            localStorage.setItem(`nb_content_${activeNotebookId}`, cleanHtml);
          } catch (e) {
            console.warn("Could not persist purged images:", e);
          }
        }

        const isCode = isExecutableCode(rawContent || cleanHtml);
        setCodeExecutable(isCode);
        setEditorMode("richtext");
        if (!isCode) setIsCodePreserved(false);
        updateStats();
      } else {
        const isCode = isExecutableCode(rawContent || html);
        setCodeExecutable(isCode);
        setEditorMode("richtext");
        if (!isCode) setIsCodePreserved(false);
        setText(html);
        setSelectedImage(null);
        isInitialLoadRef.current = false;
        historyRef.current = [html];
        historyIndexRef.current = 0;
        setCanUndo(false);
        setCanRedo(false);
      }

      // Rehydrate drawings from IndexedDB
      try {
        const drawingData = await getDrawingFromDb(activeNotebookId);
        if (drawingCanvasRef.current && !cancelled) {
          const canvas = drawingCanvasRef.current;
          if (drawingData) {
            if (canvas.loadFromDataURL) {
              canvas.loadFromDataURL(drawingData);
            } else {
              const img = new Image();
              img.onload = () => {
                if (!cancelled) {
                  const ctx = canvas.getContext("2d");
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  ctx.drawImage(img, 0, 0);
                }
              };
              img.src = drawingData;
            }
          } else {
            if (canvas.clear) {
              canvas.clear();
            } else {
              const ctx = canvas.getContext("2d");
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
        }
      } catch (err) {
        console.warn("Could not load drawing:", err);
      }
    }

    loadContent();

    return () => {
      cancelled = true;
      clearTimeout(saveTimeoutRef.current);
    };
  }, [activeNotebookId]);

  // Handle QR Pairing deep link on Device B (e.g. /notebook?pair=...#...)
  useEffect(() => {
    const handlePairingDeepLink = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const pairingId = urlParams.get("pair");
      const hash = window.location.hash ? window.location.hash.substring(1) : "";

      if (pairingId && hash) {
        if (typeof window !== 'undefined' && window.location.protocol === 'http:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
          window.location.replace(`https://${window.location.host}${window.location.pathname}${window.location.search}${window.location.hash}`);
          return;
        }
        setSyncStatus("syncing");
        swal({
          title: "Connecting Device...",
          text: "Securing end-to-end encrypted connection with your other device.",
          buttons: false,
          closeOnClickOutside: false,
          closeOnEsc: false,
        });

        try {
          const res = await joinPairingSession(pairingId, hash);
          if (res?.success) {
            const list = loadNotebooks();
            if (list.length > 0) {
              setNotebooks(list);
              const active = list[0];
              setActiveNotebookId(active.id);
              setTitle(active.title);
              setText(active.content || "");
              if (editorRef.current) {
                editorRef.current.innerHTML = sanitizeNoteHtml(plainTextToHtml(active.content || ""));
              }
            }
            setSyncStatus("synced");
            window.history.replaceState({}, document.title, window.location.pathname);
            swal({
              title: "Device Paired!",
              text: "Your notebook is now synchronized with zero-knowledge end-to-end encryption.",
              icon: "success",
              timer: 3500,
              buttons: false,
            });
          } else {
            setSyncStatus("idle");
            swal({
              title: "Pairing Failed",
              text: res?.error || "The pairing session may have expired or is invalid.",
              icon: "error",
            });
          }
        } catch (err) {
          setSyncStatus("idle");
          swal({
            title: "Pairing Error",
            text: err.message || "Could not connect to device.",
            icon: "error",
          });
        }
      }
    };

    handlePairingDeepLink();
  }, []);

  // Handle background remote sync notifications, cross-device polling, and online events
  useEffect(() => {
    let isSubscribed = true;

    const handleRemoteSync = (e) => {
      const payload = e.detail?.remotePayload;
      if (!payload) return;

      // CRITICAL: If user is actively typing or has a pending local push, skip remote overwrite to prevent undo/revert
      const hasPendingLocalPush = Boolean(cloudSyncTimeoutRef.current);
      const isUserActivelyTypingOnThisDevice = Date.now() - (lastUserEditTimestampRef.current || 0) < 4000;
      if (hasPendingLocalPush || isUserActivelyTypingOnThisDevice) {
        return;
      }

      if (Array.isArray(payload.notebooks) && payload.notebooks.length > 0) {
        const deletedIds = getDeletedNotebookIds();
        const currentActiveId = activeNotebookIdRef.current;
        const remoteIds = new Set(payload.notebooks.map((r) => r.id));
        const allRemoteTitles = payload.notebooks.map((r) => r.title || "Untitled Notebook");
        let hasLocalRenamedOrAdded = false;

        setNotebooks((prev) => {
          const nbMap = new Map();
          // Keep all existing local notebooks that are not deleted
          for (const lNb of prev) {
            if (!lNb?.id || deletedIds[lNb.id]) continue;

            // Check if this local notebook was created locally before login/sync
            if (!remoteIds.has(lNb.id)) {
              hasLocalRenamedOrAdded = true;
              const lTitleClean = (lNb.title || "").trim().toLowerCase();
              const hasCollision = allRemoteTitles.some(
                (rTitle) => (rTitle || "").trim().toLowerCase() === lTitleClean
              );

              if (hasCollision) {
                const newTitle = formatLocalCollisionTitle(lNb.title, allRemoteTitles);
                lNb.title = newTitle;
                lNb.updatedAt = Date.now();
                allRemoteTitles.push(newTitle);

                // If currently open on screen, update title and title bar immediately
                if (lNb.id === currentActiveId) {
                  titleRef.current = newTitle;
                  setTitle(newTitle);
                  try {
                    localStorage.setItem(TITLE_KEY, newTitle);
                  } catch {}
                }
              }
            }

            nbMap.set(lNb.id, lNb);
          }

          // Merge incoming remote notebooks
          for (const rNb of payload.notebooks) {
            if (!rNb?.id || deletedIds[rNb.id]) continue;
            const lNb = nbMap.get(rNb.id);
            if (!lNb) {
              nbMap.set(rNb.id, rNb);
              if (rNb.content) {
                try {
                  localStorage.setItem(`nb_content_${rNb.id}`, rNb.content);
                } catch {}
                saveExtendedNote(rNb.id, rNb.content).catch(() => {});
              }
            } else {
              // Remote note exists: check if remote is strictly newer than local
              if ((rNb.updatedAt || 0) > (lNb.updatedAt || 0)) {
                nbMap.set(rNb.id, rNb);
                if (rNb.content !== undefined) {
                  try {
                    localStorage.setItem(`nb_content_${rNb.id}`, rNb.content);
                  } catch {}
                  saveExtendedNote(rNb.id, rNb.content).catch(() => {});

                  // Live-update current active note on screen in real time (phone <-> laptop)
                  if (rNb.id === currentActiveId) {
                    setText(rNb.content || "");
                    if (editorRef.current && document.activeElement !== editorRef.current) {
                      editorRef.current.innerHTML = sanitizeNoteHtml(plainTextToHtml(rNb.content || ""));
                    }
                    if (rNb.title && rNb.title !== titleRef.current) {
                      titleRef.current = rNb.title;
                      setTitle(rNb.title);
                    }
                  }
                }
              }
            }
          }

          const merged = Array.from(nbMap.values());
          notebooksRef.current = merged;
          try {
            localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(merged)));
          } catch {}
          return merged;
        });

        // If local notes were renamed or merged from this device, push the merged set to the cloud
        if (hasLocalRenamedOrAdded && typeof navigator !== "undefined" && navigator.onLine) {
          scheduleCloudSync(true);
        }

        // NEVER force switch active notebook away from user unless current note was deleted
        if (deletedIds[currentActiveId]) {
          const remaining = notebooksRef.current.filter((nb) => !deletedIds[nb.id]);
          if (remaining.length > 0) {
            const next = remaining[0];
            activeNotebookIdRef.current = next.id;
            titleRef.current = next.title || DEFAULT_NOTEBOOK_TITLE;
            setActiveNotebookId(next.id);
            setTitle(next.title || DEFAULT_NOTEBOOK_TITLE);
          }
        }
      }
      if (payload.settings && typeof payload.settings === "object") {
        setSettings((current) => ({ ...current, ...payload.settings }));
      }
      setSyncStatus("synced");
    };

    // Auto-pull immediately on mount
    if (getSyncIdentity() && typeof navigator !== "undefined" && navigator.onLine) {
      pullFromCloud().then((res) => {
        if (res?.success && isSubscribed) setSyncStatus("synced");
      }).catch(() => {});
    }

    // Auto-pull when window gains focus (switching from another app or tab)
    const handleFocus = () => {
      const userRecentlyEdited = Date.now() - (lastUserEditTimestampRef.current || 0) < 1800;
      if (!userRecentlyEdited && getSyncIdentity() && typeof navigator !== "undefined" && navigator.onLine) {
        pullFromCloud().catch(() => {});
      }
    };

    // Emergency flush to cloud when tab is hidden, minimized or closed
    const handleFlushOnLeave = () => {
      if (getSyncIdentity() && typeof navigator !== "undefined" && navigator.onLine) {
        pushToCloud().catch(() => {});
      }
    };

    // Auto-pull when document becomes visible; flush when hidden
    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleFlushOnLeave();
        return;
      }
      const userRecentlyEdited = Date.now() - (lastUserEditTimestampRef.current || 0) < 1800;
      if (!userRecentlyEdited && getSyncIdentity() && typeof navigator !== "undefined" && navigator.onLine) {
        pullFromCloud().catch(() => {});
      }
    };

    // Auto-pull on reconnect
    const handleOnline = () => {
      if (getSyncIdentity()) {
        pullFromCloud().then((res) => {
          if (res?.success && isSubscribed) setSyncStatus("synced");
        }).catch(() => {});
      }
    };

    // Adaptive live background polling: every 2.5s real-time check for active cross-device sync (Phone <-> Laptop)
    const pollInterval = setInterval(() => {
      if (
        isSubscribed &&
        !document.hidden &&
        !cloudSyncTimeoutRef.current &&
        getSyncIdentity() &&
        typeof navigator !== "undefined" &&
        navigator.onLine &&
        Date.now() - (lastUserEditTimestampRef.current || 0) > 4000
      ) {
        pullFromCloud().catch(() => {});
      }
    }, 2500);

    window.addEventListener("stiknex_notebook_synced", handleRemoteSync);
    window.addEventListener("online", handleOnline);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pagehide", handleFlushOnLeave);
    window.addEventListener("beforeunload", handleFlushOnLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isSubscribed = false;
      clearInterval(pollInterval);
      window.removeEventListener("stiknex_notebook_synced", handleRemoteSync);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pagehide", handleFlushOnLeave);
      window.removeEventListener("beforeunload", handleFlushOnLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Automatically intercept and permanently delete any broken image that fails to load in editor
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const handleImgErrorCapture = (e) => {
      if (e.target && e.target.tagName === "IMG") {
        e.target.style.display = "none";
        e.target.remove();
        handleContentChange();
      }
    };

    editor.addEventListener("error", handleImgErrorCapture, true);
    return () => editor.removeEventListener("error", handleImgErrorCapture, true);
  }, [handleContentChange]);

  const handleNewNotebook = () => {
    lastUserEditTimestampRef.current = Date.now();
    const newNotebook = {
      id: genId(),
      title: nextNotebookTitle(notebooksRef.current),
      content: "<p><br></p>",
      updatedAt: Date.now(),
    };

    // 1. Synchronously persist to localStorage so no background sync or race condition can overwrite it
    try {
      localStorage.setItem(`nb_content_${newNotebook.id}`, newNotebook.content);
      const updatedList = [newNotebook, ...notebooksRef.current.filter((n) => n.id !== newNotebook.id)];
      localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(updatedList)));
      localStorage.setItem(ACTIVE_NOTEBOOK_KEY, newNotebook.id);
      localStorage.setItem(TITLE_KEY, newNotebook.title);
      notebooksRef.current = updatedList;
      activeNotebookIdRef.current = newNotebook.id;
      titleRef.current = newNotebook.title;
    } catch (e) {
      console.warn("Could not write new notebook to localStorage:", e);
    }

    saveExtendedNote(newNotebook.id, newNotebook.content).catch((error) => {
      console.warn("Could not initialize new notebook storage:", error);
    });

    setNotebooks((prev) => [newNotebook, ...prev.filter((n) => n.id !== newNotebook.id)]);
    autoTitleRef.current = true;
    manualRichTextLockRef.current = false;
    setIsCodePreserved(false);
    setEditorMode("richtext");
    setCodeExecutable(false);
    setActiveNotebookId(newNotebook.id);
    setTitle(newNotebook.title);
    setText(newNotebook.content);
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeNoteHtml(newNotebook.content);
      updateStats();
    }
    scheduleCloudSync(true);
  };

  const handleSwitchNotebook = (id) => {
    if (id === activeNotebookIdRef.current) return;
    const target = notebooksRef.current.find((nb) => nb.id === id);
    if (!target) return;
    try {
      localStorage.setItem(ACTIVE_NOTEBOOK_KEY, id);
      localStorage.setItem(TITLE_KEY, target.title || DEFAULT_NOTEBOOK_TITLE);
    } catch {}
    activeNotebookIdRef.current = id;
    const targetTitle = target.title || DEFAULT_NOTEBOOK_TITLE;
    titleRef.current = targetTitle;
    autoTitleRef.current = !target.title || targetTitle === DEFAULT_NOTEBOOK_TITLE || /^Untitled( \d+)?$/.test(targetTitle) || /^Stiknex Notebook( \d+)?$/.test(targetTitle);
    manualRichTextLockRef.current = false;
    setIsCodePreserved(false);
    setEditorMode("richtext");
    setActiveNotebookId(id);
    setTitle(target.title || DEFAULT_NOTEBOOK_TITLE);
  };

  const handleDeleteNotebook = (id) => {
    const target = notebooksRef.current.find((nb) => nb.id === id);
    if (!target) return;

    swal({
      title: "Delete Notebook?",
      text: `"${
        target.title || DEFAULT_NOTEBOOK_TITLE
      }" will be permanently deleted. This can't be undone.`,
      icon: "warning",
      buttons: ["Cancel", "Delete"],
      dangerMode: true,
    }).then((willDelete) => {
      if (!willDelete) return;

      // 1. Immediately record tombstone to prevent deleted notebook from ever resurrecting across devices
      lastUserEditTimestampRef.current = Date.now();
      recordDeletedNotebookId(id);

      const remaining = notebooksRef.current.filter((nb) => nb.id !== id);
      const wasActive = id === activeNotebookIdRef.current;

      // 2. Synchronously write remaining list to localStorage
      try {
        localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata(remaining)));
        localStorage.removeItem(`nb_content_${id}`);
        localStorage.removeItem(`nb_comments_${id}`);
      } catch {}

      notebooksRef.current = remaining;

      Promise.all([deleteDrawingFromDb(id), deleteExtendedNote(id), deleteNotebookComments(id)])
        .catch((error) => {
          console.warn("Could not delete all notebook data from IndexedDB:", error);
        });

      if (remaining.length === 0) {
        handleClearDrawing();
        const fresh = {
          id: genId(),
          title: DEFAULT_NOTEBOOK_TITLE,
          content: "<p><br></p>",
          updatedAt: Date.now(),
        };
        try {
          localStorage.setItem(`nb_content_${fresh.id}`, fresh.content);
          localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(notebookMetadata([fresh])));
          localStorage.setItem(ACTIVE_NOTEBOOK_KEY, fresh.id);
          localStorage.setItem(TITLE_KEY, fresh.title);
        } catch {}
        notebooksRef.current = [fresh];
        activeNotebookIdRef.current = fresh.id;
        titleRef.current = fresh.title;
        setNotebooks([fresh]);
        setActiveNotebookId(fresh.id);
        setTitle(fresh.title);
        setText(fresh.content);
        if (editorRef.current) {
          editorRef.current.innerHTML = sanitizeNoteHtml(fresh.content);
          updateStats();
        }
        scheduleCloudSync(true);
        return;
      }

      setNotebooks(remaining);
      if (wasActive) {
        const next = remaining[0];
        try {
          localStorage.setItem(ACTIVE_NOTEBOOK_KEY, next.id);
          localStorage.setItem(TITLE_KEY, next.title || DEFAULT_NOTEBOOK_TITLE);
        } catch {}
        activeNotebookIdRef.current = next.id;
        titleRef.current = next.title || DEFAULT_NOTEBOOK_TITLE;
        setActiveNotebookId(next.id);
        setTitle(next.title || DEFAULT_NOTEBOOK_TITLE);
      }

      scheduleCloudSync(true);
    });
  };

  useEffect(() => {
    document.body.style.overflow = isZenMode ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isZenMode]);

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    scheduleCloudSync();
  };

  const handleManualSave = () => {
    if (editorRef.current) {
      persistContent(editorRef.current.innerHTML);
    }
  };

  const handleCopy = async () => {
    if (!editorRef.current) return;
    const cleanText = htmlToPlainText(editorRef.current.innerHTML);
    if (!cleanText.trim()) return;
    try {
      await navigator.clipboard.writeText(cleanText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      swal({
        title: "Copy failed",
        text: "Your browser blocked clipboard access.",
        icon: "warning",
      });
    }
  };

  const handleDelete = () => {
    if (!editorRef.current || editorRef.current.innerText.trim() === "") return;
    swal({
      title: "Clear Notebook?",
      text: "Everything you've written here will be permanently erased.",
      icon: "warning",
      buttons: ["Cancel", "Delete"],
      dangerMode: true,
    }).then((willClear) => {
      if (willClear) {
        editorRef.current.innerHTML = "<p><br></p>";
        setText("<p><br></p>");
        persistContent("<p><br></p>");
        updateStats();
        handleClearDrawing();
        swal({
          title: "Cleared!",
          text: "Your notebook is empty now.",
          icon: "success",
        });
      }
    });
  };

  const handleDownload = () => {
    if (!editorRef.current) return;
    const cleanText = htmlToPlainText(editorRef.current.innerHTML);
    if (!cleanText.trim()) return;
    const blob = new Blob([cleanText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.trim() || "notebook"}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    const plain = editorRef.current ? htmlToPlainText(editorRef.current.innerHTML) : "";
    const shareData = {
      title: `${title} — Stiknex Notebook`,
      text: plain.slice(0, 200) || "Check out Stiknex — a free online notebook & writing app.",
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        return;
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        swal({
          title: "Link copied",
          text: "The notebook link has been copied to your clipboard.",
          icon: "success",
        });
      } catch {
        swal({
          title: "Share unavailable",
          text: "Your browser does not support sharing or clipboard access.",
          icon: "info",
        });
      }
    }
  };

  const toggleZenMode = () => setIsZenMode((v) => !v);

  // Find & Replace (live DOM ranges, highlighted without touching the saved HTML)
  const [searchMatches, setSearchMatches] = useState([]);
  const [replaceMode, setReplaceMode] = useState(false);
  const [replaceText, setReplaceText] = useState("");
  const [searchOpts, setSearchOpts] = useState({ matchCase: false, wholeWord: false, regex: false });
  const rangesRef = useRef([]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!searchOpen || !searchQuery || !ed) {
      clearHighlights();
      rangesRef.current = [];
      setSearchMatches((m) => (m.length ? [] : m));
      return;
    }
    const r = findRanges(ed, searchQuery, searchOpts);
    rangesRef.current = r;
    setSearchMatches(r.map(() => 0));
    const idx = Math.min(searchMatchIndex, Math.max(0, r.length - 1));
    paintHighlights(r, idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpen, searchQuery, searchOpts, searchMatchIndex, text]);

  useEffect(() => {
    if (!searchOpen || !searchQuery) return;
    const r = rangesRef.current[Math.min(searchMatchIndex, rangesRef.current.length - 1)];
    if (r) revealRange(r, paperAreaRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, searchMatchIndex, searchOpts, searchOpen]);

  useEffect(() => () => clearHighlights(), []);

  const handleReplaceOne = () => {
    const ed = editorRef.current;
    const r = rangesRef.current[Math.min(searchMatchIndex, rangesRef.current.length - 1)];
    if (!ed || !r) return;
    replaceOne(ed, r, replaceText);
    handleContentChange(true);
  };
  const handleReplaceAll = () => {
    const ed = editorRef.current;
    if (!ed || !searchQuery) return;
    const n = replaceAllMatches(ed, searchQuery, replaceText, searchOpts);
    handleContentChange(true);
    swal({ title: n ? `${n} replaced` : "No matches", icon: n ? "success" : "info", timer: 1400, buttons: false });
  };

  useEffect(() => {
    const open = (e) => {
      const sel = window.getSelection()?.toString() || "";
      if (sel && sel.length < 120 && !sel.includes("\n")) setSearchQuery(sel);
      setReplaceMode(!!e.detail?.replace);
      setSearchOpen(true);
      setSearchMatchIndex(0);
    };
    window.addEventListener("nb:find", open);
    return () => window.removeEventListener("nb:find", open);
  }, []);

  const handleSearchQueryChange = (value) => {
    setSearchQuery(value);
    setSearchMatchIndex(0);
  };

  const handleSearchNext = () => {
    if (searchMatches.length === 0) return;
    setSearchMatchIndex((i) => (i + 1) % searchMatches.length);
  };

  const handleSearchPrev = () => {
    if (searchMatches.length === 0) return;
    setSearchMatchIndex(
      (i) => (i - 1 + searchMatches.length) % searchMatches.length,
    );
  };

  const handleSearchClose = () => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchMatchIndex(0);
  };

  useEffect(() => {
    const handleQuickSearchNotebook = (event) => {
      const { quickSearchNotebookId, quickSearchQuery } = event.detail || {};
      const requestedNotebook = notebooks.find(
        (notebook) => notebook.id === quickSearchNotebookId,
      );
      if (!requestedNotebook) return;
      setActiveNotebookId(requestedNotebook.id);
      setTitle(requestedNotebook.title || DEFAULT_NOTEBOOK_TITLE);
      setSearchQuery(quickSearchQuery || "");
      setSearchMatchIndex(0);
      setSearchOpen(true);
    };
    window.addEventListener("stiknex_quick_search_notebook", handleQuickSearchNotebook);
    return () => window.removeEventListener("stiknex_quick_search_notebook", handleQuickSearchNotebook);
  }, [notebooks]);

  const handleToggleSearch = () => setSearchOpen((v) => !v);

  // Native CSS background-attachment: local seamlessly syncs ruled lines with scrolling
  const handleEditorScroll = () => {};

  const handleOpenVirtualKeyboard = () => {
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(
      navigator.userAgent,
    );
    if (isMobile) {
      editorRef.current?.focus();
      return;
    }
    if (typeof navigator !== "undefined" && "virtualKeyboard" in navigator) {
      try {
        navigator.virtualKeyboard.overlaysContent = true;
        navigator.virtualKeyboard.show();
        editorRef.current?.focus();
        return;
      } catch {}
    }
    setVirtualKeyboardOpen(true);
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const onKeyDown = (e) => {
      const meta = e.ctrlKey || e.metaKey;

      // Format code shortcut: Alt+Shift+F
      if (e.altKey && e.shiftKey && (e.key === "F" || e.key === "f")) {
        e.preventDefault();
        handleFormatCode();
        return;
      }

      // Run code shortcut: Ctrl+Enter / Cmd+Enter
      if (meta && e.key === "Enter") {
        if (codeExecutable || checkIsCodePresent()) {
          e.preventDefault();
          handleRunCode();
          return;
        }
      }

      // Ctrl/Cmd+F opens OUR find bar (not the browser's); Ctrl/Cmd+H opens Replace. Monaco keeps its own find widget.
      if (meta && !e.shiftKey && !e.altKey && (e.key === "f" || e.key === "F" || e.key === "h" || e.key === "H") && !e.target.closest?.(".monaco-editor")) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("nb:find", { detail: { replace: e.key.toLowerCase() === "h" } }));
        return;
      }

      // Toggle ribbon Alt keytips across topbar & toolbar
      if (e.key === "Alt") {
        const tag = e.target.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          setAltKeyActive((prev) => !prev);
          return;
        }
      }

      if (e.key === "Escape") {
        if (altKeyActive) setAltKeyActive(false);
        if (selectedImage) setSelectedImage(null);
        if (contextMenu.open) setContextMenu((prev) => ({ ...prev, open: false }));
        if (isZenMode) setIsZenMode(false);
        if (settingsOpen) setSettingsOpen(false);
        if (moreMenuOpen) setMoreMenuOpen(false);
        if (drawerOpen) setDrawerOpen(false);
        if (searchOpen) handleSearchClose();
        return;
      }

      // The open menu owns its keytips; avoid competing topbar/ribbon shortcuts.
      if (!moreMenuOpen && (altKeyActive || e.altKey) && !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) {
        const k = e.key.toLowerCase();
        let handled = true;
        switch (k) {
          case "s":
            setSettingsOpen((v) => !v);
            setMoreMenuOpen(false);
            setDrawerOpen(false);
            break;
          case "m":
            setMoreMenuOpen((v) => !v);
            setSettingsOpen(false);
            setDrawerOpen(false);
            break;
          case "n":
            setDrawerOpen((v) => !v);
            setMoreMenuOpen(false);
            setSettingsOpen(false);
            break;
          case "y":
            setSyncModalOpen(true);
            setMoreMenuOpen(false);
            break;
          case "q":
            handleContentChange(true);
            break;
          case "z":
            toggleZenMode();
            break;
          default:
            handled = false;
        }
        if (handled) {
          e.preventDefault();
          if (k !== "m") setAltKeyActive(false);
          return;
        }
      }

      // Hotkeys for ... menu options
      if (meta && e.shiftKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setMoreMenuOpen && setMoreMenuOpen(false);
        notebookTools.snapshots && notebookTools.takeSnapshot();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleShare();
        return;
      }
      if (meta && e.shiftKey && (e.key === "Delete" || e.key.toLowerCase() === "x")) {
        e.preventDefault();
        handleDelete();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        updateSetting("autoHideNavbar", !settings.autoHideNavbar);
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        notebookTools.handleInsertUnicode && notebookTools.handleInsertUnicode("✨");
        return;
      }
      if (meta && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsVirtualKeyboardOpen((v) => !v);
        return;
      }
      if (meta && e.key === "/") {
        e.preventDefault();
        setShortcutsModalOpen((v) => !v);
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        notebookTools.toggleTimer();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        notebookTools.toggleMusic();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        notebookTools.handleReadAloud();
        return;
      }
      if ((e.altKey && e.key.toLowerCase() === "y") || (meta && e.altKey && e.key.toLowerCase() === "s")) {
        e.preventDefault();
        setSyncModalOpen(true);
        return;
      }

      if (meta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleManualSave();
      } else if (meta && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if (
        (meta && e.key.toLowerCase() === "y") ||
        (meta && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if (meta && e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleDownload();
      } else if (meta && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleCopy();
      } else if (meta && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleNewNotebook();
      } else if (meta && e.key === ".") {
        e.preventDefault();
        toggleZenMode();
      } else if (meta && e.key === ",") {
        e.preventDefault();
        setSettingsOpen((v) => !v);
      } else if (
        meta &&
        (e.key.toLowerCase() === "b" ||
          e.key.toLowerCase() === "i" ||
          e.key.toLowerCase() === "u")
      ) {
        setTimeout(handleContentChange, 30);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Editor Click Handler: checkbox toggling & image selection
  const handleEditorClick = (e) => {
    // Checkbox toggle
    if (e.target.matches("input[type='checkbox'].nb-todo-cb")) {
      const item = e.target.closest(".nb-todo-item");
      if (item) {
        if (e.target.checked) {
          e.target.setAttribute("checked", "true");
          item.classList.add("nb-todo-completed");
        } else {
          e.target.removeAttribute("checked");
          item.classList.remove("nb-todo-completed");
        }
        handleContentChange();
      }
      return;
    }

    // Image click
    if (e.target.tagName === "IMG") {
      setSelectedImage(e.target);
      return;
    }

    // Comment anchor click
    const commentAnchor = e.target.closest(".nb-comment-anchor");
    if (commentAnchor) {
      const cId = commentAnchor.getAttribute("data-comment-id");
      if (cId) {
        handleCommentAnchorClick(cId);
        return;
      }
    }

    // Deselect image when clicking away
    if (selectedImage && !e.target.closest(".nb-resizable-image")) {
      setSelectedImage(null);
    }
  };

  // Key handling inside contenteditable (Enter & Backspace for To-dos and Markdown lists)
  const handleEditorKeyDown = (e) => {
    // Ctrl/Cmd+Shift+V = paste as plain text (flag is read by the paste handler)
    plainPasteRef.current = (e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "V" || e.key === "v");
    // 0. Code formatting & execution shortcuts
    if (e.altKey && e.shiftKey && (e.key === "F" || e.key === "f")) {
      e.preventDefault();
      handleFormatCode();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (codeExecutable || checkIsCodePresent()) {
        e.preventDefault();
        handleRunCode();
        return;
      }
    }

    // 1. Table navigation via Tab and Shift+Tab
    if (handleTableKeyNavigation(e, editorRef.current, handleContentChange)) {
      return;
    }

    // Auto markdown lists on Space: "- " / "* " -> bullet list, "1. " -> numbered list, "[] " -> todo
    if (e.key === " " && !e.shiftKey) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (node && node.nodeType === Node.TEXT_NODE && range.startOffset <= 4) {
          const textBefore = node.textContent.substring(0, range.startOffset);
          if (textBefore === "-" || textBefore === "*") {
            e.preventDefault();
            node.textContent = node.textContent.substring(range.startOffset);
            document.execCommand("insertUnorderedList", false, null);
            handleContentChange();
            return;
          } else if (textBefore === "1.") {
            e.preventDefault();
            node.textContent = node.textContent.substring(range.startOffset);
            document.execCommand("insertOrderedList", false, null);
            handleContentChange();
            return;
          } else if (textBefore === "[]") {
            e.preventDefault();
            node.textContent = node.textContent.substring(range.startOffset);
            convertSelectionToTodo(editorRef.current);
            handleContentChange();
            return;
          }
        }
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);

      // Check if caret is inside a todo item
      let node = range.startContainer;
      let todoItem = null;
      while (node && node !== editorRef.current) {
        if (node.classList && node.classList.contains("nb-todo-item")) {
          todoItem = node;
          break;
        }
        node = node.parentNode;
      }

      if (todoItem) {
        const textSpan = todoItem.querySelector(".nb-todo-text");
        const itemText = textSpan ? textSpan.innerText.trim() : "";

        // If current todo item is empty, exit checklist mode and convert to paragraph
        if (!itemText || itemText === "") {
          e.preventDefault();
          const p = document.createElement("p");
          p.innerHTML = "<br>";
          todoItem.parentNode.replaceChild(p, todoItem);

          const newRange = document.createRange();
          newRange.setStart(p, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          handleContentChange();
          return;
        }

        // If todo item has text, create a new empty todo item below
        e.preventDefault();
        const nextTodo = createTodoItem("");
        if (todoItem.nextSibling) {
          todoItem.parentNode.insertBefore(nextTodo, todoItem.nextSibling);
        } else {
          todoItem.parentNode.appendChild(nextTodo);
        }
        placeCursorInTodo(nextTodo);
        handleContentChange();
        return;
      }
    }

    if (e.key === "Backspace") {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);

      let node = range.startContainer;
      let todoItem = null;
      while (node && node !== editorRef.current) {
        if (node.classList && node.classList.contains("nb-todo-item")) {
          todoItem = node;
          break;
        }
        node = node.parentNode;
      }

      if (todoItem) {
        const textSpan = todoItem.querySelector(".nb-todo-text");
        const itemText = textSpan ? textSpan.innerText.trim() : "";
        if (!itemText || itemText === "") {
          e.preventDefault();
          const p = document.createElement("p");
          p.innerHTML = "<br>";
          todoItem.parentNode.replaceChild(p, todoItem);

          const newRange = document.createRange();
          newRange.setStart(p, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          handleContentChange();
        }
      }
    }
  };

  // Paste handler: handles rich tables (Excel, Word, Docs, Sheets), formatted text, and pure images
  const handleEditorPaste = async (e) => {
    if (plainPasteRef.current) {
      plainPasteRef.current = false;
      const plain = e.clipboardData?.getData("text/plain");
      if (plain) {
        e.preventDefault();
        document.execCommand("insertText", false, plain);
        handleContentChange();
        return;
      }
    }
    // 0. Mark executable code on paste without auto-hijacking into Monaco editor
    const rawPasted = e.clipboardData?.getData("text/plain") || "";
    if (rawPasted && isExecutableCode(rawPasted)) {
      setCodeExecutable(true);
    }

    // 1. Try rich clipboard paste first (preserves Excel tables, Word docs, Google Docs, TSV, HTML)
    const handledRich = await handleRichClipboardPaste(
      e,
      editorRef.current,
      saveImageToDb,
      handleContentChange,
    );
    if (handledRich) return;

    // 2. Fallback: Standalone image file or screenshot paste (e.g. Snipping tool / PrintScreen)
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const items = Array.from(clipboardData.items || []);
    const imageItems = items.filter(
      (item) => item.type && item.type.startsWith("image/"),
    );

    if (imageItems.length > 0) {
      e.preventDefault();
      for (const item of imageItems) {
        const file = item.getAsFile();
        if (file) {
          try {
            const { dataUrl } = await processImageFile(file);
            const imgId = `img_${Date.now()}_${Math.random()
              .toString(36)
              .slice(2, 7)}`;
            await saveImageToDb(imgId, dataUrl);
            insertImageAtCursor(editorRef.current, dataUrl, imgId);
            handleContentChange();
          } catch (err) {
            console.error("Failed to process pasted image:", err);
          }
        }
      }
      return;
    }
  };

  const draggedImgRef = useRef(null);
  // Drop handler: drag and drop images directly into editor (preserving SVG/PNG transparency on internal moves)
  const handleEditorDrop = async (e) => {
    if (draggedImgRef.current && editorRef.current?.contains(draggedImgRef.current)) {
      e.preventDefault();
      const img = draggedImgRef.current;
      draggedImgRef.current = null;
      const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (range && editorRef.current.contains(range.startContainer)) {
        range.insertNode(img);
        const sel = window.getSelection();
        const after = document.createRange();
        after.setStartAfter(img);
        after.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(after);
        handleContentChange(true);
      }
      return;
    }

    const files = Array.from(e.dataTransfer.files || []);
    const imageFiles = files.filter(
      (f) => f.type && f.type.startsWith("image/"),
    );

    if (imageFiles.length > 0) {
      e.preventDefault();
      // Move caret to drop position if supported
      if (document.caretRangeFromPoint) {
        const range = document.caretRangeFromPoint(e.clientX, e.clientY);
        if (range) {
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }

      for (const file of imageFiles) {
        try {
          const { dataUrl } = await processImageFile(file);
          const imgId = `img_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}`;
          await saveImageToDb(imgId, dataUrl);
          insertImageAtCursor(editorRef.current, dataUrl, imgId);
          handleContentChange();
        } catch (err) {
          console.error("Failed to drop image:", err);
        }
      }
    }
  };

  // Toolbar image file selection
  const handleToolbarInsertImage = async (files) => {
    const fileList = Array.from(files || []);
    for (const file of fileList) {
      if (file.type && file.type.startsWith("image/")) {
        try {
          const { dataUrl } = await processImageFile(file);
          const imgId = `img_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}`;
          await saveImageToDb(imgId, dataUrl);
          insertImageAtCursor(editorRef.current, dataUrl, imgId);
          handleContentChange();
        } catch (err) {
          console.error("Failed to insert image:", err);
        }
      }
    }
  };

  // Context Menu handler
  const handleEditorContextMenu = (e) => {
    e.preventDefault();
    // Detect if right click was inside a table cell
    let target = e.target;
    let tableCell = null;
    while (target && target !== editorRef.current) {
      if (target.nodeName === "TD" || target.nodeName === "TH") {
        tableCell = target;
        break;
      }
      target = target.parentNode;
    }

    // Capture currently selected text and Range before context menu opens
    const sel = window.getSelection();
    let selectedText = "";
    let savedRange = null;

    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
      selectedText = sel.toString().trim();
      savedRange = sel.getRangeAt(0).cloneRange();
    } else {
      // If user right-clicked without highlighting, capture the target line/element text
      const lineEl = target?.closest ? target.closest("p, div, li, td, th") : null;
      if (lineEl && lineEl !== editorRef.current && lineEl.textContent.trim()) {
        selectedText = lineEl.textContent.trim();
        const r = document.createRange();
        r.selectNodeContents(lineEl);
        savedRange = r;
      }
    }

    setContextMenu({
      open: true,
      x: e.clientX,
      y: e.clientY,
      tableCell,
      selectedText,
      savedRange,
    });
  };

  const readingTime = Math.max(1, Math.ceil(wordCount / 200));
  const fontSizePx = FONT_SIZES[settings.fontSize];
  const lineHeightMultiplier = LINE_HEIGHTS[settings.lineHeight];
  const lineHeightPx = Math.round(fontSizePx * lineHeightMultiplier);
  const writingWidthPx = WRITING_WIDTHS[settings.writingWidth];

  // Lazy load Google web font on demand
  useEffect(() => {
    if (settings.fontFamily) {
      lazyLoadFont(settings.fontFamily);
    }
  }, [settings.fontFamily]);

  const selectedFontObj = NOTEBOOK_FONTS.find((f) => f.id === settings.fontFamily);
  const activeFontFamilyCss = selectedFontObj
    ? selectedFontObj.family
    : (FONT_FAMILIES[settings.fontFamily] || FONT_FAMILIES.inter);

  const editorVars = useMemo(
    () => ({
      "--nb-font-family": activeFontFamilyCss,
      "--nb-font-size": `${fontSizePx}px`,
      "--nb-line-height": `${lineHeightPx}px`,
      "--nb-writing-width": writingWidthPx,
    }),
    [activeFontFamilyCss, fontSizePx, lineHeightPx, writingWidthPx],
  );

  const isNotepadRoute = location.pathname === "/online-notepad";

  return (
    <>
    <div
      data-nb-root
      className={`${Style.notebookPage} ${
        darkMode ? Style.darkNotebookPage : ""
      } ${isZenMode ? Style.zenMode : ""}`}
    >
      <GlobalTooltip dark={darkMode} />
      <PageSEO
        title={isNotepadRoute ? NOTEPAD_SEO_CONTENT.title : "Online Notepad & Notebook – Sync by QR, No Login | Stiknex"}
        description={isNotepadRoute ? NOTEPAD_SEO_CONTENT.description : "Free online notepad and notebook. Scan a QR code to sync across devices, end-to-end encrypted. No login, works offline."}
        path="/online-notebook"
        type="webapp"
        keywords={NOTEPAD_SEO_CONTENT.keywords}
        featureList={[
          "QR code device sync",
          "Client-side AES-256-GCM end-to-end encryption",
          "Works offline",
          "No login or account required",
        ]}
        faqs={NOTEPAD_SEO_CONTENT.faqs}
      />

      {darkMode && (
        <style>{`
          .swal-modal { background-color: #2a2a2a; border: 1px solid #444; }
          .swal-title { color: #ffffff; }
          .swal-text { color: #cccccc; }
          .swal-button { background-color: #444444; color: #ffffff; text-shadow: none; border: none; box-shadow: none; }
          .swal-button:not([disabled]):hover { background-color: #555555; }
          .swal-button--danger { background-color: #e64942; }
          .swal-button--danger:not([disabled]):hover { background-color: #ff5e57; }
        `}</style>
      )}

      {!isZenMode && (
        <NotebookTopbar
          darkMode={darkMode}
          toggleDarkMode={toggleDarkMode}
          autoHideNavbar={Boolean(settings.autoHideNavbar)}
          onToggleAutoHideNavbar={() => updateSetting("autoHideNavbar", !settings.autoHideNavbar)}
          title={title}
          onTitleChange={updateTitle}
          onDelete={handleDelete}
          onDownload={handleDownload}
          onCopy={handleCopy}
          copied={copied}
          onShare={handleShare}
          settingsOpen={settingsOpen}
          onToggleSettings={() => setSettingsOpen((v) => !v)}
          isZenMode={isZenMode}
          onToggleZenMode={toggleZenMode}
          wordCount={wordCount}
          charCount={charCount}
          saveState={effectiveSyncStatus === "offline" ? "offline" : effectiveSyncStatus === "syncing" ? "saving" : saveState}
          text={text}
          setText={setText}
          textareaRef={editorRef}
          notebooks={notebooks}
          activeNotebookId={activeNotebookId}
          onNewNotebook={handleNewNotebook}
          onSwitchNotebook={handleSwitchNotebook}
          onDeleteNotebook={handleDeleteNotebook}
          onOpenVirtualKeyboard={handleOpenVirtualKeyboard}
          searchOpen={searchOpen}
          onToggleSearch={handleToggleSearch}
          searchQuery={searchQuery}
          onSearchQueryChange={handleSearchQueryChange}
          searchMatches={searchMatches}
          searchMatchIndex={searchMatchIndex}
          onSearchNext={handleSearchNext}
          onSearchPrev={handleSearchPrev}
          onSearchClose={handleSearchClose}
          replaceMode={replaceMode}
          onToggleReplaceMode={() => setReplaceMode((v) => !v)}
          replaceText={replaceText}
          onReplaceTextChange={setReplaceText}
          onReplaceOne={handleReplaceOne}
          onReplaceAll={handleReplaceAll}
          searchOpts={searchOpts}
          onSearchOptsChange={setSearchOpts}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          musicOn={notebookTools.musicOn}
          onToggleMusic={notebookTools.toggleMusic}
          isReading={notebookTools.isReading}
          onReadAloud={notebookTools.handleReadAloud}
          timerRunning={notebookTools.timerRunning}
          elapsedMs={notebookTools.elapsedMs}
          onToggleTimer={notebookTools.toggleTimer}
          onResetTimer={notebookTools.resetTimer}
          snapshots={notebookTools.snapshots}
          onTakeSnapshot={notebookTools.takeSnapshot}
          onRestoreSnapshot={notebookTools.restoreSnapshot}
          onDeleteSnapshot={notebookTools.deleteSnapshot}
          onDeleteAllSnapshots={notebookTools.deleteAllSnapshots}
          onInsertUnicode={notebookTools.handleInsertUnicode}
          onSaveNow={() => handleContentChange(true)}
          syncStatus={syncStatus}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          onDismissAltKeytips={() => setAltKeyActive(false)}
          onRunCode={handleRunCode}
          isCodeExecutable={codeExecutable}
          altKeyActive={altKeyActive}
          altShortcutsEnabled={!moreMenuOpen}
          moreMenuOpen={moreMenuOpen}
          onToggleMoreMenu={setMoreMenuOpen}
          drawerOpen={drawerOpen}
          onToggleDrawer={setDrawerOpen}
          mergeIntoRibbon={!isZenMode && !readMode && !isMonacoActive}
        />
      )}

      {/* Word-style ribbon (File, Home, Insert, Design, Layout, References, Mailings, Review, View, Help) */}
      {!isZenMode && !readMode && !isMonacoActive && (
        <><FeedbackDialog />
        <RibbonPanel
          darkMode={darkMode}
          altKeyActive={altKeyActive && !moreMenuOpen}
          onDismissAltKeytips={() => setAltKeyActive(false)}
          homeExtra={
            <RichTextToolbar
                      darkMode={darkMode}
                      editorRef={editorRef}
                      onInsertImage={handleToolbarInsertImage}
                      onContentChange={(immediate = false) => handleContentChange(immediate)}
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                      canUndo={canUndo}
                      canRedo={canRedo}
                      isPenMode={isPenMode}
                      onTogglePenMode={() => setIsPenMode((v) => !v)}
                      penTool={penTool}
                      onSetPenTool={setPenTool}
                      autoHide={Boolean(settings.autoHideNavbar)}
                      paperType={settings.paperType || "dotted"}
                      onSelectPaperType={(t) => updateSetting("paperType", t)}
                      readMode={readMode}
                      onToggleReadMode={() => setReadMode((v) => !v)}
                      bookLayout={bookLayout}
                      onToggleBookLayout={() => setBookLayout((v) => !v)}
                      commentsCount={comments.filter((c) => !c.resolved).length}
                      onOpenComments={openCommentsWithSelection}
                      onOpenTranslate={handleOpenTranslate}
                      onOpenImageUrl={() => setImageUrlModalOpen(true)}
                      onOpenShortcuts={() => setShortcutsModalOpen(true)}
                      onDismissAltKeytips={() => setAltKeyActive(false)}
                      onRunCode={handleRunCode}
                      onFormatCode={handleFormatCode}
                      isCodeExecutable={codeExecutable}
                      isMonacoActive={isMonacoActive}
                      onToggleMonacoMode={handleToggleMonacoMode}
                      fontFamily={settings.fontFamily || "inter"}
                      onSelectFontFamily={(f) => updateSetting("fontFamily", f)}
                      altKeyActive={altKeyActive && !moreMenuOpen}
                    />
          }
          editorRef={editorRef}
          paperAreaRef={paperAreaRef}
          hooks={{
            getTitle: () => titleRef.current,
            onContentChange: (immediate = false) => handleContentChange(immediate),
            onInsertImage: handleToolbarInsertImage,
            onOpenImageUrl: () => setImageUrlModalOpen(true),
            onOpenComments: openCommentsWithSelection,
            onToggleComments: () => setCommentPanelOpen((v) => !v),
            getUserName: () => commentAuthor.name,
            onOpenTranslate: handleOpenTranslate,
            onOpenShortcuts: () => setShortcutsModalOpen(true),
            onTogglePen: () => setIsPenMode((v) => !v),
            startShapeDraw: (shapeSpec) => {
              setSelectedImage(null);
              setIsPenMode(false);
              setPendingShape(shapeSpec);
            },
            toggleRead: () => setReadMode((v) => !v),
            paperType: settings.paperType || "dotted",
            setPaperType: (t) => updateSetting("paperType", t),
            readMode,
            commentsCount: comments.filter((c) => !c.resolved).length,
            getSelectedImage: () => selectedImage,
            listNotebooks: () => notebooks.filter((n) => n.id !== activeNotebookId).map((n) => ({ id: n.id, name: n.title || "Untitled" })),
            switchNotebook: handleSwitchNotebook,
          }}
        /></>
      )}

      {/* Paper Writing Area */}
      <div
        ref={paperAreaRef}
        data-empty={isNotepadEmpty ? "true" : "false"}
        className={`${Style.paperArea} ${
          isMonacoActive ? Style.monacoPaperArea : ""
        } ${
          isNotepadEmpty ? Style.paperAreaEmpty : ""
        } ${
          darkMode ? Style.darkPaperArea : ""
        } ${
          Style[`paper${(settings.paperType || "dotted").charAt(0).toUpperCase() + (settings.paperType || "dotted").slice(1)}`] || (paperStyleCss(settings.paperType, darkMode) ? "" : Style.paperDotted)
        }`}
        style={isMonacoActive ? { ...editorVars, padding: 0 } : { ...editorVars, ...(paperStyleCss(settings.paperType, darkMode) || {}), ...(paperStyleCss(settings.paperType, darkMode) ? { backgroundAttachment: paperStyleCss(settings.paperType, darkMode).backgroundAttachment || "scroll" } : {}) }}
        onScroll={handleEditorScroll}
        onContextMenu={handleEditorContextMenu}
      >
        {/* Monaco Editor Section - smoothly scrolls / slides up without unmounting or erasing code */}
        <div
          className={`${Style.monacoOverlay} ${
            isMonacoActive ? Style.monacoVisible : Style.monacoScrolledUp
          }`}
          inert={!isMonacoActive}
          aria-hidden={!isMonacoActive}
        >
          {(isMonacoActive || monacoMounted) && (
            <Suspense fallback={<div style={{ flex: 1, background: darkMode ? "#1e1e1e" : "#ffffff" }} />}>
              <MonacoCodeEditor
                value={monacoCode}
                onChange={handleMonacoChange}
                darkMode={darkMode}
                onRunCode={handleRunCode}
                onSwitchToRichText={handleSwitchToRichText}
                fontSize={typeof settings.fontSize === "number" ? settings.fontSize : 14}
                readOnly={readMode}
              />
            </Suspense>
          )}
        </div>

        {/* Paper Column: Always kept in DOM so notes are never lost */}
        <div className={`${Style.paperColumn} ${isMonacoActive ? Style.paperColumnHidden : ""}`} data-empty={isNotepadEmpty ? "true" : "false"}>
          <div className={Style.marginLine}></div>
          <div className={Style.editorWrap}>
            <div
              ref={editorRef}
              className={`${Style.editor} ${bookLayout ? Style.bookMode : ""}`}
              contentEditable={!readMode}
              suppressContentEditableWarning={true}
              onInput={handleContentChange}
              onClick={handleEditorClick}
              onKeyDown={handleEditorKeyDown}
              onPaste={handleEditorPaste}
              onDragStart={(e) => { if (e.target?.tagName === "IMG") draggedImgRef.current = e.target; else draggedImgRef.current = null; }}
              onDragEnd={() => { draggedImgRef.current = null; }}
              onDrop={handleEditorDrop}
              onDragOver={(e) => e.preventDefault()}
              data-empty={isNotepadEmpty ? "true" : "false"}
              spellCheck={true}
              style={{
                ...editorVars,
                fontFamily: editorVars["--nb-font-family"],
                fontSize: editorVars["--nb-font-size"],
                lineHeight: editorVars["--nb-line-height"],
                whiteSpace: settings.wordWrap ? "pre-wrap" : "pre",
                overflowX: settings.wordWrap ? "hidden" : "auto",
              }}
            />
            <PageBreaksOverlay editorRef={editorRef} darkMode={darkMode} />
          </div>
        </div>

        {/* Full-Section Edge-to-Edge Digital Ink Drawing Layer */}
        <NotebookDrawingCanvas
          isActive={isPenMode}
          tool={penTool}
          color={penColor}
          strokeWidth={penWidth}
          canvasRef={drawingCanvasRef}
          onStrokeEnd={handleStrokeEnd}
        />

        {/* Interactive Shape Draw Mode (+ crosshair drag-to-draw) */}
        <ShapeDrawOverlay
          pendingShape={pendingShape}
          paperAreaRef={paperAreaRef}
          onCancel={() => setPendingShape(null)}
          onComplete={({ svg, width, height, alt, clientX, clientY }) => {
            setPendingShape(null);
            const editor = editorRef.current;
            if (!editor) return;
            const img = document.createElement("img");
            img.className = "nb-svg";
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            img.alt = alt || "";
            img.width = width;
            img.height = height;
            img.style.width = `${width}px`;
            img.style.height = `${height}px`;
            img.style.maxWidth = "100%";
            editor.focus();
            const range = document.caretRangeFromPoint?.(clientX, clientY);
            if (range && editor.contains(range.startContainer)) {
              range.insertNode(img);
              const sel = window.getSelection();
              const after = document.createRange();
              after.setStartAfter(img);
              after.collapse(true);
              sel?.removeAllRanges();
              sel?.addRange(after);
            } else {
              editor.appendChild(img);
            }
            handleContentChange(true);
            setSelectedImage(img);
          }}
        />

        {/* Resizable Image Overlay */}
        {selectedImage && (
          <ImageResizeOverlay
            targetImg={selectedImage}
            paperAreaRef={paperAreaRef}
            darkMode={darkMode}
            onImageChanged={handleContentChange}
            onDeleteImage={(imgId) => {
              if (imgId) deleteImageFromDb(imgId);
              setSelectedImage(null);
              handleContentChange();
            }}
            onDeselect={() => setSelectedImage(null)}
          />
        )}
      </div>

      {/* Floating Pen Controls Bar when in drawing mode */}
      {isPenMode && (
        <PenControlsBar
          darkMode={darkMode}
          tool={penTool}
          setTool={setPenTool}
          color={penColor}
          setColor={setPenColor}
          strokeWidth={penWidth}
          setStrokeWidth={setPenWidth}
          onClearDrawing={handleClearDrawing}
          onClose={() => setIsPenMode(false)}
        />
      )}

      {/* Right-click Context Menu */}
      {contextMenu.open && (
        <NotebookContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          darkMode={darkMode}
          tableCell={contextMenu.tableCell}
          onRunCode={handleRunCode}
          onFormatCode={handleFormatCode}
          isCodeExecutable={codeExecutable}
          onClose={() => setContextMenu((prev) => ({ ...prev, open: false }))}
          onInsertTableRowAbove={() => {
            if (contextMenu.tableCell) {
              insertTableRow(contextMenu.tableCell, "above");
              handleContentChange();
            }
          }}
          onInsertTableRowBelow={() => {
            if (contextMenu.tableCell) {
              insertTableRow(contextMenu.tableCell, "below");
              handleContentChange();
            }
          }}
          onDeleteTableRow={() => {
            if (contextMenu.tableCell) {
              deleteTableRow(contextMenu.tableCell);
              handleContentChange();
            }
          }}
          onInsertTableColumnRight={() => {
            if (contextMenu.tableCell) {
              insertTableColumn(contextMenu.tableCell, "right");
              handleContentChange();
            }
          }}
          onDeleteTableColumn={() => {
            if (contextMenu.tableCell) {
              deleteTableColumn(contextMenu.tableCell);
              handleContentChange();
            }
          }}
          onDeleteTable={() => {
            if (contextMenu.tableCell) {
              deleteTable(contextMenu.tableCell);
              handleContentChange();
            }
          }}
          selectedText={contextMenu.selectedText}
          onAddComment={() => {
            handleAddCommentFromSelection(contextMenu.savedRange, contextMenu.selectedText);
          }}
          onTranslate={() => {
            if (contextMenu.selectedText) {
              setSelectedTextForTranslate(contextMenu.selectedText);
            }
            setTranslationModalOpen(true);
          }}
          onInsertImageUrl={() => {
            setImageUrlModalOpen(true);
          }}
          onConvertToMultilevelList={() => {
            toggleMultilevelList(editorRef.current);
            handleContentChange();
          }}
          onConvertToTodo={() => {
            convertSelectionToTodo(editorRef.current);
            handleContentChange();
          }}
          onConvertToBulletList={() => {
            toggleListSelection(editorRef.current, "unordered");
            handleContentChange();
          }}
          onConvertToNumberedList={() => {
            toggleListSelection(editorRef.current, "ordered");
            handleContentChange();
          }}
          onConvertToNormal={() => {
            convertSelectionToNormalText(editorRef.current);
            handleContentChange();
          }}
          onBold={() => {
            document.execCommand("bold");
            handleContentChange();
          }}
          onItalic={() => {
            document.execCommand("italic");
            handleContentChange();
          }}
          onUnderline={() => {
            document.execCommand("underline");
            handleContentChange();
          }}
          onStrikethrough={() => {
            document.execCommand("strikeThrough");
            handleContentChange();
          }}
          onHighlight={() => {
            const editor = editorRef.current;
            if (editor) {
              if (isSelectionHighlighted(editor)) {
                applyHighlightColor(editor, "transparent");
              } else {
                applyHighlightColor(editor, "#fef08a");
              }
              handleContentChange();
            }
          }}
          onInsertImage={() => {
            // Trigger image file picker
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "image/*";
            input.multiple = true;
            input.onchange = (e) => {
              if (e.target.files) handleToolbarInsertImage(e.target.files);
            };
            input.click();
          }}
          onClearFormat={() => {
            clearFormattingFromSelection(editorRef.current);
            handleContentChange();
          }}
          onSelectAll={() => {
            document.execCommand("selectAll");
          }}
        />
      )}

      {/* Floating Status Pill for Desktop (Hidden on Mobile via CSS) */}
      {!isZenMode && settings.showStats && (
        <div
          ref={statsPillRef}
          className={`${Style.statusPill} ${
            darkMode ? Style.darkStatusPill : ""
          }`}
          role="status"
          aria-label="Notebook statistics and save state"
          onMouseEnter={handleStatsMouseEnter}
          onMouseLeave={handleStatsMouseLeave}
        >
          <div ref={statsContentRef} className={Style.statusPillContent}>
            <span>{charCount} chars</span>
            <span className={Style.dot}>•</span>
            <span>{wordCount} words</span>
            <span className={Style.dot}>•</span>
            <span>{readingTime} min read</span>
            <span className={Style.dot}>•</span>
            <span className={Style.saveIndicator}>
              {saveState === "saving" && (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin"></i> Saving…
                </>
              )}
              {saveState === "saved" && (
                <>
                  <i className="fa-solid fa-check"></i> Saved
                </>
              )}
              {saveState === "off" && (
                <>
                  <i className="fa-solid fa-pause"></i> Autosave off
                </>
              )}
            </span>
          </div>

          <div className={Style.statusPillIcon} title="Notebook statistics & autosave">
            <i className="fa-solid fa-chart-simple"></i>
          </div>
        </div>
      )}

      {/* Universal Beautiful Bottom Tab / Dock (Exclusively for Mobile / Phone View - hidden in Monaco IDE for full viewport focus) */}
      {!isZenMode && !isMonacoActive && (
        <NotebookBottomDock
          darkMode={darkMode}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          syncStatus={syncStatus}
          toggleDarkMode={toggleDarkMode}
          isZenMode={isZenMode}
          onToggleZenMode={toggleZenMode}
          settingsOpen={settingsOpen}
          onToggleSettings={() => setSettingsOpen((v) => !v)}
          wordCount={wordCount}
          charCount={charCount}
          readingTime={readingTime}
          saveState={effectiveSyncStatus === "offline" ? "offline" : effectiveSyncStatus === "syncing" ? "saving" : saveState}
          editorRef={editorRef}
          text={text}
          setText={setText}
          title={title}
          onContentChange={handleContentChange}
          notebooks={notebooks}
          activeNotebookId={activeNotebookId}
          onNewNotebook={handleNewNotebook}
          onSwitchNotebook={handleSwitchNotebook}
          onDeleteNotebook={handleDeleteNotebook}
          onDeleteNote={handleDelete}
          onCopyNote={handleCopy}
          copied={copied}
          onDownloadNote={handleDownload}
          onShareNote={handleShare}
          searchOpen={searchOpen}
          onToggleSearch={handleToggleSearch}
          musicOn={notebookTools.musicOn}
          toggleMusic={notebookTools.toggleMusic}
          isReading={notebookTools.isReading}
          handleReadAloud={notebookTools.handleReadAloud}
          timerRunning={notebookTools.timerRunning}
          elapsedMs={notebookTools.elapsedMs}
          toggleTimer={notebookTools.toggleTimer}
          resetTimer={notebookTools.resetTimer}
          snapshots={notebookTools.snapshots}
          takeSnapshot={notebookTools.takeSnapshot}
          restoreSnapshot={notebookTools.restoreSnapshot}
          deleteSnapshot={notebookTools.deleteSnapshot}
          deleteAllSnapshots={notebookTools.deleteAllSnapshots}
          handleInsertUnicode={notebookTools.handleInsertUnicode}
        />
      )}

      {isZenMode && (
        <button
          type="button"
          className={`${Style.zenExit} ${
            darkMode ? Style.darkZenExit : ""
          }`}
          onClick={toggleZenMode}
          title="Exit distraction-free mode (Esc)"
          aria-label="Exit distraction-free mode"
        >
          <i className="fa-solid fa-down-left-and-up-right-to-center"></i>
        </button>
      )}

      {settingsOpen && (
        <NotebookSettingsPanel
          darkMode={darkMode}
          settings={settings}
          onChange={updateSetting}
          onClose={() => setSettingsOpen(false)}
          toggleDarkMode={toggleDarkMode}
        />
      )}

      {virtualKeyboardOpen && (
        <VirtualKeyboard
          darkMode={darkMode}
          text={text}
          setText={setText}
          textareaRef={editorRef}
          onClose={() => setVirtualKeyboardOpen(false)}
        />
      )}

      {/* Floating Exit Read Mode Pill */}
      {readMode && (
        <button
          type="button"
          className={Style.exitReadModePill}
          onClick={() => setReadMode(false)}
          title="Exit Read Mode (Alt+D or Esc)"
          aria-label="Exit Read Mode"
        >
          <i className="fa-solid fa-pen-to-square"></i>
          <span>Exit Read Mode</span>
        </button>
      )}

      {/* Slide-out Comments Side Panel */}
      <CommentSidePanel
        isOpen={commentPanelOpen}
        onClose={() => setCommentPanelOpen(false)}
        comments={comments}
        activeCommentId={activeCommentId}
        currentUser={commentAuthor}
        activeSelectionText={pendingQuote}
        onAddComment={handleAddComment}
        onReplyComment={handleReplyComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onResolveComment={handleToggleResolveComment}
        onJumpToComment={handleJumpToComment}
        darkMode={darkMode}
      />

      {/* Floating Toast to reopen Stiknex Code Editor when Code is Preserved */}
      {!isMonacoActive && isCodePreserved && codeExecutable && !isZenMode && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-200 dark:border-indigo-500/30 shadow-lg shadow-indigo-500/10 pl-3.5 pr-2 py-1.5 animate-[fadeIn_0.25s_ease-out]">
          <button
            type="button"
            onClick={handleToggleMonacoMode}
            className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:text-indigo-700 dark:hover:text-indigo-200 transition-colors cursor-pointer"
            title="Open Stiknex Code Editor"
          >
            <i className="fa-solid fa-code"></i>
            <span>Stiknex Editor (Code Preserved)</span>
            <i className="fa-solid fa-arrow-down text-[10px]"></i>
          </button>
          <button
            type="button"
            onClick={() => setIsCodePreserved(false)}
            aria-label="Dismiss code editor toast"
            className="ml-1 flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-[11px]"></i>
          </button>
        </div>
      )}

      {/* Translation Modal */}
      <TranslationModal
        isOpen={translationModalOpen}
        onClose={() => setTranslationModalOpen(false)}
        initialText={selectedTextForTranslate}
        onReplaceText={handleReplaceTranslation}
        onInsertBelow={handleInsertTranslationBelow}
        darkMode={darkMode}
      />

      {/* Insert Image from URL Modal */}
      <ImageUrlModal
        isOpen={imageUrlModalOpen}
        onClose={() => setImageUrlModalOpen(false)}
        onInsert={handleInsertImageFromUrl}
        darkMode={darkMode}
      />

      {/* MS Word Ribbon Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsModal
        isOpen={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        darkMode={darkMode}
      />

      <NotebookSyncModal
        isOpen={syncModalOpen}
        onClose={() => {
          setSyncModalOpen(false);
          setSyncStatus(getSyncIdentity() ? "synced" : "idle");
        }}
        darkMode={darkMode}
      />
    </div>
    {!isZenMode && (
      <WorkspaceSeoSection
        content={NOTEPAD_SEO_CONTENT}
        onScrollTop={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      />
    )}
    </>
  );
};

export default Notebook;
