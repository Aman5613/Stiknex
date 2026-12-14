// Single source of truth for the Word-style ribbon AND the Help page.
// Every item here has: id, label, icon (Font Awesome 6), tip (tooltip: "Title||what it does"), desc (help text).
// kind: "btn" (click) | "menu" (dropdown list/picker) | "split" (click + dropdown) | "toggle" | "number" (inline input) | "select"
// menu: array of { id, label, arg?, icon?, desc? } | { sep:true } | { header:"..." } | { picker:"tableGrid|colors|symbols|shapes|emoji|zoom" }

import { CHART_KINDS, SOLIDS, SMART_KINDS } from "./ribbonGraphics2";
const CHART_ICONS = { bar: "fa-solid fa-chart-column", hbar: "fa-solid fa-chart-bar", stacked: "fa-solid fa-chart-column", hstacked: "fa-solid fa-chart-bar", line: "fa-solid fa-chart-line", step: "fa-solid fa-chart-line", area: "fa-solid fa-chart-area", scatter: "fa-solid fa-braille", bubble: "fa-solid fa-braille", pie: "fa-solid fa-chart-pie", donut: "fa-solid fa-chart-pie", half: "fa-solid fa-chart-pie", rose: "fa-solid fa-chart-pie", radar: "fa-solid fa-bullseye", gauge: "fa-solid fa-gauge-high", funnel: "fa-solid fa-filter", waterfall: "fa-solid fa-chart-column", lollipop: "fa-solid fa-chart-bar", histogram: "fa-solid fa-chart-column", treemap: "fa-solid fa-table-cells", heatmap: "fa-solid fa-table-cells" };
const SMART_ICONS = { process: "fa-solid fa-arrows-left-right", chevron: "fa-solid fa-angles-right", stairs: "fa-solid fa-stairs", timeline: "fa-solid fa-timeline", cycle: "fa-solid fa-arrows-spin", ring: "fa-solid fa-circle-notch", list: "fa-solid fa-list", numbered: "fa-solid fa-list-ol", cards: "fa-solid fa-table-cells-large", hierarchy: "fa-solid fa-sitemap", org: "fa-solid fa-sitemap", pyramid: "fa-solid fa-caret-up", funnel: "fa-solid fa-filter", venn: "fa-solid fa-circle-nodes", matrix: "fa-solid fa-border-all", target: "fa-solid fa-bullseye", radial: "fa-solid fa-diagram-project" };
const m = (...rows) => rows.map((r) => (typeof r === "string" ? (r === "-" ? { sep: true } : { header: r }) : { id: r[0], label: r[1], arg: r[2], icon: r[3], desc: r[4] }));
const it = (id, label, icon, desc, extra = {}) => ({ id, label, icon, desc, tip: `${label}||${desc}`, kind: "btn", ...extra });
const mn = (id, label, icon, desc, menu, extra = {}) => ({ id, label, icon, desc, tip: `${label}||${desc}`, kind: "menu", menu, ...extra });
const sp = (id, label, icon, desc, menu, extra = {}) => ({ id, label, icon, desc, tip: `${label}||${desc}`, kind: "split", menu, ...extra });
const tg = (id, label, icon, desc, extra = {}) => ({ id, label, icon, desc, tip: `${label}||${desc}`, kind: "toggle", ...extra });
const nu = (id, label, icon, desc, extra = {}) => ({ id, label, icon, desc, tip: `${label}||${desc}`, kind: "number", ...extra });

const COLORS = ["#000000", "#434343", "#666666", "#999999", "#cccccc", "#ffffff", "#c00000", "#ff0000", "#ffc000", "#ffff00", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0", "#f4b183", "#ffd966", "#a9d18e", "#9dc3e6", "#b4a7d6", "#d5a6bd", "#fce5cd", "#fff2cc", "#e2efda", "#deeaf6", "#ead1dc", "#f2f2f2"];
export const PALETTE = COLORS;

export const TABS = [
  {
    id: "file", label: "File", groups: [
      { label: "Print & Export", items: [
        it("print", "Print", "fa-solid fa-print", "Print this note using the page size, margins and orientation you chose in Layout."),
        mn("saveAs", "Save As", "fa-solid fa-file-export", "Download this note as Word (.doc), PDF, HTML, Markdown or plain text.", m(["exportDoc", "Word document (.doc)", null, "fa-solid fa-file-word"], ["exportPdf", "PDF (via Print)", null, "fa-solid fa-file-pdf"], ["exportHtml", "Web page (.html)", null, "fa-solid fa-file-code"], ["exportMd", "Markdown (.md)", null, "fa-brands fa-markdown"], ["exportTxt", "Plain text (.txt)", null, "fa-solid fa-file-lines"])),
        it("copyAsHtml", "Copy as HTML", "fa-solid fa-code", "Copy the note's HTML to the clipboard."),
      ] },
      { label: "Share", items: [
        it("composeMail", "Email this note", "fa-solid fa-envelope", "Send this note to anyone from your own Gmail address (needs a Google App Password)."),
        it("properties", "Info", "fa-solid fa-circle-info", "Words, characters, paragraphs, reading time and other details of this note."),
      ] },
    ],
  },
  {
    id: "home", label: "Home", groups: [
      { label: "Clipboard", items: [
        mn("paste", "Paste", "fa-solid fa-paste", "Paste from the clipboard. The arrow lets you paste as plain text.", m(["paste", "Paste", null, "fa-solid fa-paste"], ["pastePlain", "Paste as plain text", null, "fa-solid fa-font"], ["pasteHtml", "Paste HTML code as text", null, "fa-solid fa-code"]), { big: true }),
        it("cut", "Cut", "fa-solid fa-scissors", "Remove the selected text and keep it on the clipboard (Ctrl+X)."),
        it("copy", "Copy", "fa-regular fa-copy", "Copy the selected text (Ctrl+C)."),
        tg("todo", "To-Do", "fa-solid fa-list-check", "Convert to To-do Checklist (Alt+T)."),
        tg("formatPainter", "Format Painter", "fa-solid fa-paintbrush", "Click it with formatted text selected, then select other text to copy the same formatting onto it.", { desktopOnly: true }),
      ] },
      { label: "Font", compact: true, items: [
        mn("fontSize", "Font Size", "fa-solid fa-text-height", "Change the size of the selected text.", m(...[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96].map((n) => [`size:${n}`, `${n}`, n]), "-", ["sizeCustom", "Custom size…", null, "fa-solid fa-pen"]), { label2: "Size" }),
        it("growFont", "Grow Font", "fa-solid fa-arrow-up-a-z", "Make the selected text bigger (Ctrl+Shift+>)."),
        it("shrinkFont", "Shrink Font", "fa-solid fa-arrow-down-a-z", "Make the selected text smaller (Ctrl+Shift+<)."),
        mn("changeCase", "Change Case", "fa-solid fa-a", "Change the capital/small letters of the selection.", m(["case:sentence", "Sentence case."], ["case:lower", "lowercase"], ["case:upper", "UPPERCASE"], ["case:title", "Capitalize Each Word"], ["case:toggle", "tOGGLE cASE"])),
        it("clearAll", "Clear All Formatting", "fa-solid fa-eraser", "Remove every format from the selection and leave plain text."),
        mn("underlineStyle", "Underline Styles", "fa-solid fa-underline", "Choose a different underline: double, dotted, dashed or wavy.", m(["ul:solid", "Single"], ["ul:double", "Double"], ["ul:dotted", "Dotted"], ["ul:dashed", "Dashed"], ["ul:wavy", "Wavy"], ["ul:none", "No underline"])),
        it("doubleStrike", "Double Strikethrough", "fa-solid fa-strikethrough", "Put two lines through the selected text.", { desktopOnly: true }),
        mn("textEffects", "Text Effects", "fa-solid fa-wand-magic-sparkles", "Add shadow, glow, outline or emboss to the text.", m(["fx:shadow", "Shadow"], ["fx:glow", "Glow"], ["fx:outline", "Outline"], ["fx:emboss", "Emboss"], ["fx:gradient", "Gradient text"], ["fx:none", "Remove effects"])),
        mn("smallCaps", "Caps & Spacing", "fa-solid fa-text-width", "Small caps, all caps and letter spacing.", m(["caps:small", "Small Caps"], ["caps:all", "ALL CAPS"], ["caps:none", "Normal caps"], "-", ["spacing:-1", "Letter spacing: tight"], ["spacing:0", "Letter spacing: normal"], ["spacing:1", "Letter spacing: wide"], ["spacing:3", "Letter spacing: very wide"]), { desktopOnly: true }),
      ] },
      { label: "Paragraph", compact: true, items: [
        mn("bullets", "Bullets", "fa-solid fa-list-ul", "Start a bulleted list and pick the bullet shape.", m("Bullet Library", ["bullet:none", "None"], ["bullet:disc", "● Disc"], ["bullet:circle", "○ Circle"], ["bullet:square", "■ Square"], ["bullet:check", "✔ Check mark"], ["bullet:arrow", "➤ Arrow"], ["bullet:diamond", "❖ Diamond"], ["bullet:star", "★ Star"], "-", ["bullet:custom", "Define new bullet…"])),
        mn("numbering", "Numbering", "fa-solid fa-list-ol", "Start a numbered list and pick the number style.", m("Numbering Library", ["num:decimal", "1. 2. 3."], ["num:decimal-paren", "1) 2) 3)"], ["num:upper-roman", "I. II. III."], ["num:upper-alpha", "A. B. C."], ["num:lower-alpha", "a) b) c)"], ["num:lower-alpha-dot", "a. b. c."], ["num:lower-roman", "i. ii. iii."], ["num:none", "None"], "-", ["num:start", "Set numbering value…"])),
        mn("multilevel", "Multilevel List", "fa-solid fa-bars-staggered", "Numbered outline with sub-levels (1, 1.1, 1.1.1 …).", m("List Library", ["ml:decimal", "1. / 1.1. / 1.1.1."], ["ml:legal", "1) a) i)"], ["ml:article", "Article I / Section 1.01"], ["ml:symbols", "❖ ➤ ▪"], ["ml:heading", "1 Heading / 1.1 Heading"], "-", ["ml:level", "Change list level (indent)"])),
        mn("sort", "Sort", "fa-solid fa-arrow-down-a-z", "Sort the selected lines or list items alphabetically or numerically.", m(["sort:az", "A → Z"], ["sort:za", "Z → A"], ["sort:num", "Numbers low → high"], ["sort:numdesc", "Numbers high → low"], ["sort:shuffle", "Shuffle"], ["sort:unique", "Remove duplicate lines"])),
        tg("showMarks", "Show / Hide ¶", "fa-solid fa-paragraph", "Show paragraph marks and spaces so you can see hidden formatting.", { desktopOnly: true }),
        mn("lineSpacing", "Line Spacing", "fa-solid fa-arrows-up-down", "Space between lines. Also add or remove space around paragraphs.", m(["ls:1", "1.0"], ["ls:1.15", "1.15"], ["ls:1.5", "1.5"], ["ls:2", "2.0"], ["ls:2.5", "2.5"], ["ls:3", "3.0"], "-", ["ls:custom", "Line Spacing Options…"], ["ps:before", "Add space before paragraph"], ["ps:after", "Add space after paragraph"], ["ps:remove", "Remove space around paragraph"])),
        mn("shading", "Shading", "fa-solid fa-fill-drip", "Fill the background behind the selected paragraph(s).", [{ picker: "colors", action: "shade" }], { wide: true }),
        mn("borders", "Borders", "fa-regular fa-square", "Add or remove borders around the paragraph, selection or table cell.", m(["bd:bottom", "Bottom border"], ["bd:top", "Top border"], ["bd:left", "Left border"], ["bd:right", "Right border"], ["bd:box", "Outside borders"], ["bd:all", "All borders"], ["bd:dashed", "Dashed box"], ["bd:double", "Double box"], ["bd:round", "Rounded box"], ["bd:none", "No border"], "-", ["bd:color", "Border color…"])),
        mn("direction", "Text Direction", "fa-solid fa-language", "Left-to-right or right-to-left paragraphs (Arabic, Urdu, Hebrew).", m(["dir:ltr", "Left to right"], ["dir:rtl", "Right to left"])),
      ] },
      { label: "Styles", items: [
        mn("styles", "Styles", "fa-solid fa-heading", "Apply a ready-made look: headings, title, quote, emphasis, code and more.", m(["style:p", "Normal"], ["style:nospace", "No Spacing"], ["style:h1", "Heading 1"], ["style:h2", "Heading 2"], ["style:h3", "Heading 3"], ["style:h4", "Heading 4"], ["style:title", "Title"], ["style:subtitle", "Subtitle"], ["style:subtle", "Subtle Emphasis"], ["style:emphasis", "Emphasis"], ["style:intense", "Intense Emphasis"], ["style:strong", "Strong"], ["style:quote", "Quote"], ["style:intensequote", "Intense Quote"], ["style:listpara", "List Paragraph"], ["style:code", "Code block"], ["style:callout", "Callout box"], "-", ["style:clear", "Clear styles"]), { big: true }),
      ] },
      { label: "Editing", items: [
        it("find", "Find", "fa-solid fa-magnifying-glass", "Search the note. All matches are highlighted and you can jump between them (Ctrl+F)."),
        it("replace", "Replace", "fa-solid fa-right-left", "Find text and replace one match or all matches (Ctrl+H)."),
        mn("select", "Select", "fa-solid fa-arrow-pointer", "Select everything, one paragraph, or all text with the same formatting.", m(["sel:all", "Select All"], ["sel:para", "Select paragraph"], ["sel:line", "Select line"], ["sel:similar", "Select text with similar formatting"], ["sel:images", "Select all images"]), { desktopOnly: true }),
        it("goto", "Go To", "fa-solid fa-arrow-right-to-bracket", "Jump to a line number, heading, image or table.", { desktopOnly: true }),
      ] },
    ],
  },
  {
    id: "insert", label: "Insert", groups: [
      { label: "Pages", compact: true, items: [
        mn("coverPage", "Cover Page", "fa-solid fa-file-image", "Add a ready-made cover page at the top of the note.", m(["cover:classic", "Classic"], ["cover:modern", "Modern"], ["cover:minimal", "Minimal"], ["cover:remove", "Remove cover page"]), { big: true }),
        it("blankPage", "Blank Page", "fa-regular fa-file", "Insert a new empty page at the cursor."),
        it("pageBreak", "Page Break", "fa-solid fa-scissors", "Start the next text on a new printed page."),
      ] },
      { label: "Tables", items: [
        mn("table", "Table", "fa-solid fa-table", "Insert a table. Move over the grid to choose rows and columns.", [{ picker: "tableGrid" }, { sep: true }, ...m(["tableDialog", "Insert Table…", null, "fa-solid fa-table-cells"], ["tableFromText", "Convert Text to Table", null, "fa-solid fa-text-width"], ["tableQuick:calendar", "Quick table: Calendar"], ["tableQuick:schedule", "Quick table: Weekly schedule"], ["tableQuick:compare", "Quick table: Comparison"])], { big: true }),
      ] },
      { label: "Illustrations", compact: true, items: [
        it("picture", "Pictures", "fa-regular fa-image", "Insert a picture from your device."),
        it("onlinePicture", "Online Pictures", "fa-solid fa-globe", "Insert a picture from a web address (URL)."),
        mn("shapes", "Shapes", "fa-solid fa-shapes", "Insert lines, arrows, boxes, stars and other shapes.", [{ picker: "shapes" }], { wide: true, showLabel: true }),
        mn("icons", "Icons & Emoji", "fa-regular fa-face-smile", "Insert emoji and icons.", [{ picker: "emoji" }], { wide: true }),
        mn("solids", "3D Models", "fa-solid fa-cube", "Insert 16 shaded 3D-style objects: cube, sphere, cone, torus, dice, pyramid and more. Uses your accent colour.", m(...SOLIDS.map(([k, l]) => ["solid:" + k, l])), { showLabel: true }),
        mn("smartArt", "SmartArt", "fa-solid fa-diagram-project", "Turn a list of lines into one of 17 diagrams: process, timeline, cycle, org chart, venn, matrix, funnel and more.", m(...SMART_KINDS.map(([k, l]) => ["smart:" + k, l, null, SMART_ICONS[k] || "fa-solid fa-diagram-project"])), { showLabel: true }),
        mn("chart", "Chart", "fa-solid fa-chart-column", "Make one of 21 chart types (column, line, area, pie, radar, gauge, funnel, waterfall, treemap, heat map…) from numbers you type.", m(...CHART_KINDS.map(([k, l]) => ["chart:" + k, l, null, CHART_ICONS[k] || "fa-solid fa-chart-column"]))),
        it("screenshot", "Screenshot", "fa-solid fa-camera", "Capture your screen, a window or a tab and insert it as a picture."),
      ] },
      { label: "Add-ins", items: [
        mn("aiTools", "Stiknex AI", "fa-solid fa-wand-magic-sparkles", "AI add-in: summarize, rewrite, fix grammar, translate, make a title or extract to-dos from your text.", m(["ai:summarize", "Summarize"], ["ai:rewrite", "Rewrite"], ["ai:fix", "Fix spelling & grammar"], ["ai:expand", "Expand"], ["ai:shorten", "Shorten"], ["ai:title", "Suggest a title"], ["ai:todos", "Extract to-dos"], ["ai:translate", "Translate…"])),
        it("wikipedia", "Wikipedia", "fa-brands fa-wikipedia-w", "Search Wikipedia and insert a short summary with a link."),
      ] },
      { label: "Media", items: [
        it("onlineVideo", "Online Video", "fa-brands fa-youtube", "Insert a YouTube / video link as a clickable thumbnail card."),
        it("audioNote", "Voice Note", "fa-solid fa-microphone", "Record a short voice note and embed it."),
      ] },
      { label: "Links", compact: true, items: [
        it("link", "Link", "fa-solid fa-link", "Link the selected text to a web address (Ctrl+K)."),
        it("bookmark", "Bookmark", "fa-regular fa-bookmark", "Name a spot in the note so you can link to it later."),
        it("crossRef", "Cross-reference", "fa-solid fa-arrow-turn-up", "Insert a link to a heading, bookmark or caption elsewhere in this note.", { showLabel: true }),
      ] },
      { label: "Header & Footer", compact: true, items: [
        mn("header", "Header", "fa-regular fa-window-maximize", "Add text that repeats at the top of every printed page.", m(["header:blank", "Blank"], ["header:title", "Note title + date"], ["header:three", "Three columns"], ["header:remove", "Remove header"]), { showLabel: true }),
        mn("footer", "Footer", "fa-solid fa-window-minimize", "Add text that repeats at the bottom of every printed page.", m(["footer:blank", "Blank"], ["footer:page", "Page number centered"], ["footer:three", "Three columns"], ["footer:remove", "Remove footer"]), { showLabel: true }),
        mn("pageNumber", "Page Number", "fa-solid fa-hashtag", "Show page numbers on printed pages.", m(["pn:top", "Top of page"], ["pn:bottom", "Bottom of page"], ["pn:here", "Current position"], ["pn:remove", "Remove page numbers"]), { showLabel: true }),
      ] },
      { label: "Text", compact: true, items: [
        mn("textBox", "Text Box", "fa-regular fa-rectangle-list", "Insert a box with its own text.", m(["tb:simple", "Simple text box"], ["tb:quote", "Pull quote"], ["tb:sidebar", "Sidebar"], ["tb:note", "Sticky note"], ["tb:warn", "Warning box"], ["tb:info", "Info box"]), { showLabel: true }),
        mn("quickParts", "Quick Parts", "fa-solid fa-puzzle-piece", "Reusable pieces: date, time, saved snippets.", m(["qp:date", "Today's date"], ["qp:time", "Current time"], ["qp:snippet", "Save selection as snippet"], ["qp:insertSnippet", "Insert saved snippet…"], ["qp:lorem", "Lorem ipsum text"]), { showLabel: true }),
        mn("wordArt", "WordArt", "fa-solid fa-a", "Insert decorative headline text.", m(["wa:gradient", "Gradient"], ["wa:outline", "Outline"], ["wa:shadow", "Shadow"], ["wa:neon", "Neon"], ["wa:retro", "Retro"]), { showLabel: true }),
        mn("dropCap", "Drop Cap", "fa-solid fa-font", "Make the first letter of the paragraph big.", m(["dc:drop", "Dropped"], ["dc:margin", "In margin"], ["dc:none", "None"])),
        it("signatureLine", "Signature Line", "fa-solid fa-signature", "Insert a line for a signature with name below it."),
        it("dateTime", "Date & Time", "fa-regular fa-calendar", "Insert today's date or time in the format you like."),
        it("importFile", "Text from File", "fa-solid fa-file-import", "Insert the contents of a .txt, .md or .html file."),
      ] },
      { label: "Symbols", compact: true, items: [
        mn("equation", "Equation", "fa-solid fa-square-root-variable", "Write math: fractions, roots, powers, sums, integrals, matrices (LaTeX style).", m(["eq:custom", "Type an equation…"], "-", ["eq:frac", "Fraction"], ["eq:sqrt", "Square root"], ["eq:power", "Power"], ["eq:sum", "Summation"], ["eq:integral", "Integral"], ["eq:quad", "Quadratic formula"], ["eq:pyth", "Pythagorean theorem"], ["eq:matrix", "Matrix"])),
        mn("symbol", "Symbol", "fa-solid fa-infinity", "Insert special characters: Greek letters, arrows, math, currency, shapes.", [{ picker: "symbols" }], { wide: true }),
        it("hr", "Horizontal Line", "fa-solid fa-minus", "Insert a divider line."),
      ] },
    ],
  },
  {
    id: "design", label: "Design", groups: [
      { label: "Document Formatting", compact: true, items: [
        mn("themes", "Themes", "fa-solid fa-palette", "Change colours and fonts of the whole note in one click.", m(["theme:office", "Office"], ["theme:slate", "Slate"], ["theme:sepia", "Sepia"], ["theme:forest", "Forest"], ["theme:ocean", "Ocean"], ["theme:rose", "Rose"], ["theme:midnight", "Midnight"], "-", ["theme:reset", "Reset to default"]), { big: true }),
        mn("styleSets", "Style Sets", "fa-solid fa-swatchbook", "Change how headings and paragraphs look.", m(["set:default", "Default"], ["set:classic", "Classic"], ["set:modern", "Modern"], ["set:minimal", "Minimal"], ["set:elegant", "Elegant"], ["set:bold", "Bold"]), { big: true }),
        mn("themeColors", "Colors", "fa-solid fa-droplet", "Pick the colour set for headings and links.", m(["col:blue", "Blue"], ["col:green", "Green"], ["col:orange", "Orange"], ["col:purple", "Purple"], ["col:red", "Red"], ["col:mono", "Grayscale"])),
        mn("themeFonts", "Fonts", "fa-solid fa-font", "Pick a heading + body font pair.", m(["font:serif", "Georgia / Georgia"], ["font:sans", "Arial / Arial"], ["font:mix", "Georgia headings / Verdana body"], ["font:mono", "Consolas / Consolas"], ["font:default", "Default"], "-").concat([{ picker: "fontsApi" }])),
        mn("paraSpacing", "Paragraph Spacing", "fa-solid fa-up-down", "Space between paragraphs.", m(["psp:tight", "Tight"], ["psp:compact", "Compact"], ["psp:default", "Default"], ["psp:open", "Open"], ["psp:relaxed", "Relaxed"])),
        mn("effects", "Effects", "fa-solid fa-wand-sparkles", "Apply an effect to all images in the note.", m(["img:none", "None"], ["img:round", "Rounded corners"], ["img:shadow", "Shadow"], ["img:border", "Border"], ["img:circle", "Circle crop"], ["img:gray", "Grayscale"])),
        it("setDefault", "Set as Default", "fa-solid fa-circle-check", "Remember this design and use it for new notes."),
      ] },
      { label: "Page Background", items: [
        mn("watermark", "Watermark", "fa-solid fa-droplet-slash", "Faint text behind the page, e.g. DRAFT or CONFIDENTIAL.", m(["wm:DRAFT", "DRAFT"], ["wm:CONFIDENTIAL", "CONFIDENTIAL"], ["wm:SAMPLE", "SAMPLE"], ["wm:DO NOT COPY", "DO NOT COPY"], ["wm:custom", "Custom text…"], ["wm:none", "Remove watermark"]), { big: true }),
        mn("pageColor", "Page Style & Color", "fa-solid fa-fill", "Choose a paper style (Dotted, Ruled, Grid) or a solid page colour.", [{ picker: "pageBg", action: "pagecolor" }], { big: true, wide: true }),
        mn("pageBorders", "Page Borders", "fa-regular fa-square-full", "Draw a border around the page.", m(["pb:none", "None"], ["pb:box", "Box"], ["pb:shadow", "Shadow"], ["pb:double", "Double"], ["pb:dashed", "Dashed"], ["pb:color", "Border color…"]), { big: true }),
      ] },
    ],
  },
  {
    id: "layout", label: "Layout", groups: [
      { label: "Page Setup", compact: true, items: [
        mn("margins", "Margins", "fa-solid fa-border-none", "Space between the text and the page edge.", m(["mar:normal", "Normal (1\")"], ["mar:narrow", "Narrow (0.5\")"], ["mar:moderate", "Moderate (0.75\")"], ["mar:wide", "Wide (2\" sides)"], ["mar:mirrored", "Mirrored"], "-", ["mar:custom", "Custom margins…"]), { big: true }),
        mn("orientation", "Orientation", "fa-solid fa-rotate", "Portrait (tall) or landscape (wide) page.", m(["ori:portrait", "Portrait"], ["ori:landscape", "Landscape"]), { big: true }),
        mn("pageSize", "Size", "fa-regular fa-file", "Paper size: A4, Letter, Legal, A5, A3 and more.", m(["size:a4", "A4 (210 × 297 mm)"], ["size:letter", "Letter (8.5 × 11 in)"], ["size:legal", "Legal (8.5 × 14 in)"], ["size:a5", "A5"], ["size:a3", "A3"], ["size:b5", "B5"], ["size:executive", "Executive"], ["size:full", "Full width (screen)"]), { big: true }),
        mn("columns", "Columns", "fa-solid fa-table-columns", "Split text into newspaper-style columns.", m(["cols:1", "One"], ["cols:2", "Two"], ["cols:3", "Three"], ["cols:left", "Left (narrow + wide)"], ["cols:right", "Right (wide + narrow)"], "-", ["cols:custom", "More columns…"]), { big: true }),
        mn("breaks", "Breaks", "fa-solid fa-grip-lines", "Insert page, column or section breaks.", m("Page Breaks", ["br:page", "Page"], ["br:column", "Column"], ["br:wrap", "Text wrapping (clear floats)"], "Section Breaks", ["br:sectionNext", "Next page"], ["br:sectionCont", "Continuous"]), { showLabel: true }),
        mn("lineNumbers", "Line Numbers", "fa-solid fa-list-ol", "Show line numbers in the margin.", m(["ln:none", "None"], ["ln:on", "Continuous"])),
        mn("hyphenation", "Hyphenation", "fa-solid fa-ellipsis", "Break long words at line ends automatically.", m(["hy:none", "None"], ["hy:auto", "Automatic"])),
      ] },
      { label: "Paragraph", compact: true, items: [
        nu("indentLeft", "Indent Left", "fa-solid fa-outdent", "Move the paragraph in from the left (in pixels).", { min: 0, max: 400, step: 8, unit: "px", label2: "Left" }),
        nu("indentRight", "Indent Right", "fa-solid fa-indent", "Move the paragraph in from the right (in pixels).", { min: 0, max: 400, step: 8, unit: "px", label2: "Right" }),
        nu("spaceBefore", "Space Before", "fa-solid fa-arrow-up-long", "Space above the paragraph (in pixels).", { min: 0, max: 120, step: 2, unit: "px", label2: "Before" }),
        nu("spaceAfter", "Space After", "fa-solid fa-arrow-down-long", "Space below the paragraph (in pixels).", { min: 0, max: 120, step: 2, unit: "px", label2: "After" }),
      ] },
      { label: "Arrange", compact: true, desktopOnly: true, items: [
        mn("position", "Position", "fa-solid fa-up-down-left-right", "Place the selected picture or box in the page.", m(["pos:inline", "In line with text"], ["pos:left", "Float left"], ["pos:right", "Float right"], ["pos:center", "Center"])),
        mn("wrapText", "Wrap Text", "fa-solid fa-align-left", "How text flows around the selected picture.", m(["wrap:inline", "In line with text"], ["wrap:square", "Square"], ["wrap:tight", "Tight"], ["wrap:behind", "Behind text"], ["wrap:front", "In front of text"], ["wrap:topbottom", "Top and bottom"]), { showLabel: true }),
        it("bringForward", "Bring Forward", "fa-solid fa-layer-group", "Move the selected object in front of others."),
        it("sendBackward", "Send Backward", "fa-regular fa-clone", "Move the selected object behind others."),
        it("selectionPane", "Selection Pane", "fa-solid fa-list-check", "List every picture, table and box in the note so you can select one."),
        mn("alignObj", "Align", "fa-solid fa-align-center", "Align the selected picture or block.", m(["alo:left", "Left"], ["alo:center", "Center"], ["alo:right", "Right"])),
        it("groupObjs", "Group", "fa-solid fa-object-group", "Group all selected pictures into one block."),
        mn("rotate", "Rotate", "fa-solid fa-rotate-right", "Rotate or flip the selected picture.", m(["rot:cw", "Rotate right 90°"], ["rot:ccw", "Rotate left 90°"], ["rot:fh", "Flip horizontal"], ["rot:fv", "Flip vertical"], ["rot:reset", "Reset"])),
      ] },
    ],
  },
  {
    id: "references", label: "References", groups: [
      { label: "Table of Contents", compact: true, items: [
        mn("toc", "Table of Contents", "fa-solid fa-list", "Build a clickable contents list from your headings.", m(["toc:auto1", "Automatic (levels 1–3)"], ["toc:auto2", "Automatic (levels 1–2)"], ["toc:manual", "Manual table"], ["toc:remove", "Remove table of contents"]), { big: true }),
        mn("addText", "Add Text", "fa-solid fa-heading", "Mark the selected line as a heading level so it appears in the contents.", m(["at:1", "Level 1"], ["at:2", "Level 2"], ["at:3", "Level 3"], ["at:0", "Do not show in table of contents"])),
        it("updateToc", "Update Table", "fa-solid fa-rotate", "Refresh the table of contents after you change headings."),
      ] },
      { label: "Footnotes", compact: true, items: [
        it("footnote", "Insert Footnote", "fa-solid fa-superscript", "Add a numbered note at the bottom of the page for the selected text.", { showLabel: true }),
        it("endnote", "Insert Endnote", "fa-solid fa-note-sticky", "Add a numbered note collected at the end of the note."),
        mn("nextFootnote", "Next Footnote", "fa-solid fa-angle-down", "Jump between footnotes.", m(["fn:next", "Next footnote"], ["fn:prev", "Previous footnote"])),
        it("showNotes", "Show Notes", "fa-solid fa-eye", "Scroll to the footnotes/endnotes area."),
      ] },
      { label: "Research", items: [
        it("smartLookup", "Smart Lookup", "fa-solid fa-circle-info", "Look up the selected word on Wikipedia without leaving the note."),
      ] },
      { label: "Citations & Bibliography", compact: true, items: [
        mn("citation", "Insert Citation", "fa-solid fa-quote-right", "Cite one of your saved sources.", m(["cite:insert", "Choose a source…"], ["cite:new", "Add new source…"]), { showLabel: true }),
        it("manageSources", "Manage Sources", "fa-solid fa-book", "Add, edit or delete the books, articles and sites you cite."),
        mn("citeStyle", "Style", "fa-solid fa-graduation-cap", "Citation style used for citations and the bibliography.", m(["cs:APA", "APA"], ["cs:MLA", "MLA"], ["cs:Chicago", "Chicago"], ["cs:Harvard", "Harvard"], ["cs:IEEE", "IEEE"])),
        mn("bibliography", "Bibliography", "fa-solid fa-book-open", "Insert a formatted list of all your sources.", m(["bib:Bibliography", "Bibliography"], ["bib:Works Cited", "Works Cited"], ["bib:References", "References"]), { showLabel: true }),
      ] },
      { label: "Captions", compact: true, desktopOnly: true, items: [
        it("caption", "Insert Caption", "fa-solid fa-closed-captioning", "Add 'Figure 1' / 'Table 1' style captions with automatic numbers."),
        it("tableOfFigures", "Table of Figures", "fa-solid fa-images", "List every caption of one label (e.g. all Figures)."),
        it("updateFigures", "Update Table", "fa-solid fa-rotate", "Refresh the table of figures."),
        it("crossRef2", "Cross-reference", "fa-solid fa-arrow-turn-up", "Link to a heading, bookmark or caption."),
      ] },
      { label: "Index", compact: true, desktopOnly: true, items: [
        it("markEntry", "Mark Entry", "fa-solid fa-tag", "Mark the selected word so it appears in the index."),
        it("insertIndex", "Insert Index", "fa-solid fa-arrow-down-1-9", "Build an alphabetical index of marked words."),
        it("updateIndex", "Update Index", "fa-solid fa-rotate", "Refresh the index."),
      ] },
      { label: "Table of Authorities", desktopOnly: true, items: [
        it("markCitation", "Mark Citation", "fa-solid fa-scale-balanced", "Mark the selected legal citation (case, law)."),
        it("insertToa", "Insert Table of Authorities", "fa-solid fa-gavel", "List all marked legal citations."),
      ] },
    ],
  },
  {
    id: "mailings", label: "Mailings", desktopOnly: true, groups: [
      { label: "Create", items: [
        it("envelopes", "Envelopes", "fa-regular fa-envelope", "Print an envelope with sender and recipient addresses."),
        it("labels", "Labels", "fa-solid fa-tags", "Print a sheet of address labels."),
      ] },
      { label: "Start Mail Merge", items: [
        mn("startMerge", "Start Mail Merge", "fa-solid fa-envelopes-bulk", "Turn the note into a template that is filled with each person's details.", m(["mm:email", "E-mail Messages"], ["mm:letters", "Letters"], ["mm:envelopes", "Envelopes"], ["mm:labels", "Labels"], ["mm:directory", "Directory"], ["mm:normal", "Normal document (stop merge)"]), { big: true }),
        mn("recipients", "Select Recipients", "fa-solid fa-user-group", "Choose who the merge goes to.", m(["rc:paste", "Paste / type a list (CSV)…"], ["rc:file", "Use an existing file (.csv)…"], ["rc:clear", "Clear recipients"]), { big: true }),
        it("editRecipients", "Edit Recipient List", "fa-solid fa-user-pen", "Add, edit or remove people and their fields."),
      ] },
      { label: "Write & Insert Fields", compact: true, items: [
        tg("highlightFields", "Highlight Merge Fields", "fa-solid fa-highlighter", "Colour all «Field» placeholders so they are easy to see."),
        it("addressBlock", "Address Block", "fa-regular fa-address-card", "Insert name and address fields."),
        it("greetingLine", "Greeting Line", "fa-solid fa-hand", "Insert 'Dear «Name»,'"),
        mn("mergeField", "Insert Merge Field", "fa-solid fa-code", "Insert a field such as «Name» or «Email».", [{ picker: "fields" }]),
        mn("rules", "Rules", "fa-solid fa-diagram-next", "Conditions for the merge.", m(["rule:skipEmpty", "Skip record if a field is empty…"], ["rule:if", "Insert IF…THEN block"], ["rule:clear", "Clear rules"])),
      ] },
      { label: "Preview Results", compact: true, items: [
        tg("previewMerge", "Preview Results", "fa-solid fa-eye", "Replace the «Field» placeholders with real values."),
        it("mergeFirst", "First Record", "fa-solid fa-backward-step", "Preview the first recipient."),
        it("mergePrev", "Previous Record", "fa-solid fa-caret-left", "Preview the previous recipient."),
        it("mergeNext", "Next Record", "fa-solid fa-caret-right", "Preview the next recipient."),
        it("mergeLast", "Last Record", "fa-solid fa-forward-step", "Preview the last recipient."),
        it("findRecipient", "Find Recipient", "fa-solid fa-address-book", "Jump to a recipient by name or email."),
        it("checkErrors", "Check for Errors", "fa-solid fa-triangle-exclamation", "Check for missing fields, wrong emails and duplicates before sending."),
      ] },
      { label: "Finish", items: [
        mn("finishMerge", "Finish & Merge", "fa-solid fa-paper-plane", "Create the merged documents, print them, or e-mail them using your Gmail.", m(["fin:edit", "Edit individual documents…"], ["fin:print", "Print documents…"], ["fin:email", "Send E-mail Messages (Gmail)…"], ["fin:download", "Download merged file (.html)"]), { big: true }),
        it("composeMail2", "Send Email", "fa-solid fa-at", "Write and send one email from your Gmail address."),
      ] },
    ],
  },
  {
    id: "review", label: "Review", groups: [
      { label: "Proofing", items: [
        mn("spelling", "Spelling & Grammar", "fa-solid fa-spell-check", "Turn on red spelling underlines or let AI fix grammar for the selection/whole note.", m(["sp:on", "Underline misspelled words: On"], ["sp:off", "Underline misspelled words: Off"], ["sp:ai", "Fix spelling & grammar with AI"]), { big: true }),
        it("thesaurus", "Thesaurus", "fa-solid fa-book-atlas", "Find synonyms and similar words for the selected word.", { big: true }),
        it("wordCount", "Word Count", "fa-solid fa-arrow-down-1-9", "Words, characters, lines, paragraphs and reading time.", { big: true }),
      ] },
      { label: "Speech", items: [
        mn("readAloud", "Read Aloud", "fa-solid fa-volume-high", "Hear the note read out loud.", m(["ra:play", "Play"], ["ra:pause", "Pause"], ["ra:stop", "Stop"], ["ra:slow", "Speed: slow"], ["ra:normal", "Speed: normal"], ["ra:fast", "Speed: fast"]), { big: true }),
      ] },
      { label: "Accessibility", items: [
        it("accessibility", "Check Accessibility", "fa-solid fa-universal-access", "Find pictures without alt text, skipped heading levels and low-contrast colours.", { big: true }),
      ] },
      { label: "Language", items: [
        it("translate2", "Translate", "fa-solid fa-language", "Translate the selected text or the whole note.", { big: true }),
        mn("language", "Language", "fa-solid fa-earth-asia", "Set the proofing language for spell-check.", m(["lang:en", "English"], ["lang:hi", "Hindi"], ["lang:es", "Spanish"], ["lang:fr", "French"], ["lang:de", "German"], ["lang:ar", "Arabic"], ["lang:ur", "Urdu"], ["lang:pt", "Portuguese"], ["lang:ru", "Russian"], ["lang:ja", "Japanese"], ["lang:zh", "Chinese"]), { big: true }),
      ] },
      { label: "Comments", compact: true, items: [
        it("newComment", "New Comment", "fa-regular fa-comment-dots", "Add a comment on the selected text."),
        it("showComments", "Show Comments", "fa-solid fa-comments", "Open or close the comments panel."),
      ] },
      { label: "Tracking", compact: true, items: [
        tg("trackChanges", "Track Changes", "fa-solid fa-pen-ruler", "Record what you add or delete so you can accept or reject it later.", { showLabel: true }),
        mn("markupMode", "Display for Review", "fa-solid fa-eye", "Choose how tracked changes are shown.", m(["mk:all", "All Markup"], ["mk:simple", "Simple Markup"], ["mk:none", "No Markup"], ["mk:original", "Original"])),
        it("reviewPane", "Reviewing Pane", "fa-solid fa-table-list", "List all tracked changes."),
      ] },
      { label: "Changes", compact: true, items: [
        mn("accept", "Accept", "fa-solid fa-check", "Keep a tracked change.", m(["acc:this", "Accept this change"], ["acc:all", "Accept all changes"])),
        mn("reject", "Reject", "fa-solid fa-xmark", "Undo a tracked change.", m(["rej:this", "Reject this change"], ["rej:all", "Reject all changes"])),
        it("prevChange", "Previous Change", "fa-solid fa-chevron-up", "Go to the previous tracked change."),
        it("nextChange", "Next Change", "fa-solid fa-chevron-down", "Go to the next tracked change."),
      ] },
      { label: "Compare", items: [
        it("compare", "Compare", "fa-solid fa-code-compare", "Compare this note with another text and see what was added or removed."),
      ] },
      { label: "Protect", items: [
        tg("restrict", "Restrict Editing", "fa-solid fa-lock", "Make this note read-only (optional password)."),
      ] },
      { label: "Ink", items: [
        it("inkStart", "Start Inking", "fa-solid fa-pen-fancy", "Draw on the page with pen or finger."),
        tg("inkHide", "Hide Ink", "fa-solid fa-eye-slash", "Hide or show your handwriting/drawings."),
      ] },
    ],
  },
  {
    id: "view", label: "View", groups: [
      { label: "Views", compact: true, items: [
        tg("viewRead", "Read Mode", "fa-solid fa-book-open-reader", "Distraction-free reading layout.", { showLabel: true }),
        tg("viewPrint", "Print Layout", "fa-regular fa-file-lines", "See the note as a printed page.", { showLabel: true }),
        tg("viewWeb", "Web Layout", "fa-solid fa-globe", "Full-width layout like a web page.", { showLabel: true }),
        tg("viewOutline", "Outline", "fa-solid fa-bars-staggered", "Show only headings to see the structure."),
        tg("viewDraft", "Draft", "fa-solid fa-pen", "Plain text view without pictures and fancy fonts."),
      ] },
      { label: "Immersive", items: [
        mn("learning", "Learning Tools", "fa-solid fa-glasses", "Make reading easier: focus on one line, wider text spacing, narrow columns.", m(["lt:focus", "Line focus"], ["lt:spacing", "Text spacing"], ["lt:narrow", "Narrow column"], ["lt:dyslexic", "Easy-read font"], ["lt:off", "Turn all off"]), { big: true }),
      ] },
      { label: "Page Movement", desktopOnly: true, items: [
        tg("pmVertical", "Vertical", "fa-solid fa-arrows-up-down", "Scroll pages up and down."),
        tg("pmSide", "Side to Side", "fa-solid fa-arrows-left-right", "Scroll pages left and right like a book."),
      ] },
      { label: "Show", items: [
        tg("ruler", "Ruler", "fa-solid fa-ruler-horizontal", "Show a ruler above the page.", { desktopOnly: true }),
        tg("gridlines", "Gridlines", "fa-solid fa-border-all", "Show a grid over the page to align things.", { desktopOnly: true }),
        tg("navPane", "Navigation Pane", "fa-solid fa-sitemap", "Side panel with all headings; click one to jump to it."),
      ] },
      { label: "Zoom", compact: true, items: [
        mn("zoom", "Zoom", "fa-solid fa-magnifying-glass-plus", "Make the page bigger or smaller.", [{ picker: "zoom" }], { big: true }),
        it("zoom100", "100%", "fa-solid fa-expand", "Reset zoom to 100%."),
        it("zoomOne", "One Page", "fa-regular fa-file", "Fit one whole page on the screen."),
        it("zoomMulti", "Multiple Pages", "fa-regular fa-copy", "Zoom out to see several pages."),
        it("zoomWidth", "Page Width", "fa-solid fa-left-right", "Fit the page to the width of the window."),
      ] },
      { label: "Window", compact: true, desktopOnly: true, items: [
        it("newWindow", "New Window", "fa-regular fa-window-restore", "Open this note in another browser window."),
        it("arrangeAll", "Arrange All", "fa-solid fa-table-cells-large", "Open a side-by-side read-only copy of this note."),
        tg("splitView", "Split", "fa-solid fa-columns", "Split the screen: a second pane shows the same note."),
        mn("switchWindows", "Switch Windows", "fa-solid fa-window-restore", "Jump to another notebook you have open.", [{ picker: "notebooks" }]),
      ] },
      { label: "Macros", desktopOnly: true, items: [
        mn("macros", "Macros", "fa-solid fa-circle-dot", "Record the ribbon actions you do and replay them with one click.", m(["mac:rec", "Record macro"], ["mac:stop", "Stop recording"], ["mac:run", "Run last macro"], ["mac:list", "View macros…"], ["mac:clear", "Delete macros"])),
        it("properties2", "Properties", "fa-solid fa-sliders", "Information about this note."),
      ] },
    ],
  },
  {
    id: "help", label: "Help", groups: [
      { label: "Help", items: [
        it("help", "Help", "fa-solid fa-circle-question", "Open the complete guide: what every icon does.", { big: true }),
        it("contact", "Contact Support", "fa-solid fa-headset", "Email the Stiknex team.", { big: true }),
        it("feedback", "Feedback", "fa-regular fa-face-smile", "Tell us what to improve or what you like.", { big: true }),
        it("training", "Show Training", "fa-solid fa-graduation-cap", "Keyboard shortcuts and a quick tour.", { big: true }),
        it("about", "About", "fa-solid fa-circle-info", "About the Stiknex Notepad.", { big: true }),
      ] },
    ],
  },
];

export const ALL_ITEMS = TABS.flatMap((t) => t.groups.flatMap((g) => g.items.map((i) => ({ ...i, tab: t.label, group: g.label }))));
