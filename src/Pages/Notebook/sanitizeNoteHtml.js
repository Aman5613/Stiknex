// Everything that reaches the editor from ANOTHER device / cloud / backup is untrusted HTML.
// Sanitise before it touches innerHTML so a malicious or compromised peer cannot run script in your session.
import DOMPurify from "dompurify";

const CONFIG = {
  FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "link", "meta", "base", "svg", "math", "frame", "frameset"],
  FORBID_ATTR: ["srcdoc", "formaction"],
  ADD_ATTR: ["target"],
  ALLOW_DATA_ATTR: true,
};

export function sanitizeNoteHtml(html) {
  if (typeof html !== "string" || !html) return "";
  return DOMPurify.sanitize(html, CONFIG);
}
