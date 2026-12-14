import { useEffect, useRef } from "react";
import Style from "./NotebookSettingsPanel.module.css";

const WIDTH_OPTIONS = [
  { id: "narrow", label: "Narrow" },
  { id: "medium", label: "Medium" },
  { id: "wide", label: "Wide" },
];

const NotebookSettingsPanel = ({
  darkMode,
  settings,
  onChange,
  onClose,
  toggleDarkMode,
}) => {
  const panelRef = useRef(null);

  useEffect(() => {
    // Focus close button on mount so keyboard navigation is immediately active
    const timer = setTimeout(() => {
      const closeBtn = panelRef.current?.querySelector("button");
      if (closeBtn) closeBtn.focus();
    }, 40);

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (!panelRef.current) return;
      const buttons = Array.from(panelRef.current.querySelectorAll("button"));
      if (buttons.length === 0) return;
      const idx = buttons.indexOf(document.activeElement);

      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        if (idx !== -1) {
          e.preventDefault();
          const next = (idx + 1) % buttons.length;
          buttons[next].focus();
        }
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        if (idx !== -1) {
          e.preventDefault();
          const prev = (idx - 1 + buttons.length) % buttons.length;
          buttons[prev].focus();
        }
      }
    };

    const onClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose();
    };

    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      ref={panelRef}
      className={`${Style.panel} ${darkMode ? Style.darkPanel : ""}`}
    >
      <div className={Style.panelHeader}>
        <span>Settings</span>
        <button
          type="button"
          className={Style.closeBtn}
          onClick={onClose}
          aria-label="Close settings"
        >
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div className={Style.section}>
        <p className={Style.sectionLabel}>Theme</p>
        <div className={Style.pillRow}>
          <button
            type="button"
            className={`${Style.optionBtn} ${!darkMode ? Style.optionActive : ""}`}
            onClick={() => darkMode && toggleDarkMode()}
          >
            <i className="fa-solid fa-sun"></i> Light
          </button>
          <button
            type="button"
            className={`${Style.optionBtn} ${darkMode ? Style.optionActive : ""}`}
            onClick={() => !darkMode && toggleDarkMode()}
          >
            <i className="fa-solid fa-moon"></i> Dark
          </button>
        </div>
      </div>

      <div className={Style.section}>
        <p className={Style.sectionLabel}>Writing Width</p>
        <div className={Style.pillRow}>
          {WIDTH_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`${Style.optionBtn} ${
                settings.writingWidth === opt.id ? Style.optionActive : ""
              }`}
              onClick={() => onChange("writingWidth", opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className={Style.section}>
        <div className={Style.switchRow}>
          <span>Word Wrap</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.wordWrap}
            className={`${Style.switch} ${settings.wordWrap ? Style.switchOn : ""}`}
            onClick={() => onChange("wordWrap", !settings.wordWrap)}
          >
            <span className={Style.switchKnob}></span>
          </button>
        </div>

        <div className={Style.switchRow}>
          <span>Auto Save</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoSave}
            className={`${Style.switch} ${settings.autoSave ? Style.switchOn : ""}`}
            onClick={() => onChange("autoSave", !settings.autoSave)}
          >
            <span className={Style.switchKnob}></span>
          </button>
        </div>

        <div className={Style.switchRow}>
          <span>Show Notebook Statistics</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showStats}
            className={`${Style.switch} ${settings.showStats ? Style.switchOn : ""}`}
            onClick={() => onChange("showStats", !settings.showStats)}
          >
            <span className={Style.switchKnob}></span>
          </button>
        </div>

        <div className={Style.switchRow}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span>Auto-hide Formatting Bar</span>
            <span style={{ fontSize: "11px", opacity: 0.6, marginTop: "2px" }}>
              Slides up after 10s, hover top to reveal
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoHideNavbar}
            className={`${Style.switch} ${settings.autoHideNavbar ? Style.switchOn : ""}`}
            onClick={() => onChange("autoHideNavbar", !settings.autoHideNavbar)}
          >
            <span className={Style.switchKnob}></span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotebookSettingsPanel;