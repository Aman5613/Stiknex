import { ALL_TOOLS } from "../../src/data/toolsRegistry.js";
import { SCOPED_SEO_CONTENT } from "../../src/data/scopedSeoContent.js";

export const SITE_URL = "https://stiknex.site";
export const BASE_URL = SITE_URL;

// Keeps generated tool titles within ~60 characters so Google does not truncate them.
const fitTitle = (rawName) => {
  const names = [rawName, rawName.replace(/\s*\([^)]*\)/g, "").trim()];
  for (const name of names) {
    for (const tail of [" – Free Online Tool | Stiknex", " – Free Online | Stiknex", " | Stiknex"]) {
      const t = `${name}${tail}`;
      if (t.length <= 60) return t;
    }
  }
  return `${names[1]} | Stiknex`;
};

export const seoConfig = {
  "/online-notepad": {
    "path": "/online-notepad",
    "canonical": "https://stiknex.site/online-notebook",
    "title": "Free Online Notepad – Sync Devices by QR, No Login | Stiknex",
    "h1": "Free Online Notepad with Offline Support",
    "description": "Free online notepad and notebook. Scan a QR code to sync across devices, end-to-end encrypted. No login, works offline.",
    "keywords": "free online notepad, offline digital notebook, browser notepad, local-first notes, auto-save online notepad, stiknex notepad",
    "schemaType": "WebApplication",
    "featureList": [
      "QR code device sync",
      "Client-side AES-256-GCM end-to-end encryption",
      "Works offline",
      "No login or account required"
    ],
    "cluster": "Core Workspace"
  },
  "/fonts": {
  "path": "/fonts",
  "canonical": "https://stiknex.site/fonts",
  "title": "Stiknex Fonts (sx-fonts) \u2013 Free Open-Licence Fonts, CDN and npm Classes",
  "h1": "Stiknex Fonts: open-licence fonts as simple sx- classes",
  "description": "Use open-licence fonts (OFL, Apache, MIT) with classes like sx-inter-700. npm, CDN and any language.",
  "primaryIntent": "free fonts",
  "secondaryIntents": [
    "free fonts cdn",
    "free fonts npm"
  ],
  "keywords": "free fonts, font cdn, npm fonts, sx fonts, google fonts alternative",
  "schemaType": "WebPage",
  "cluster": "Fonts",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is it free?",
      "a": "Yes. Only fonts under SIL OFL, Apache 2.0, MIT or CC0 are hosted, and each keeps its author credit."
    }
  ]
},
  "/classes": {
  "path": "/classes",
  "canonical": "https://stiknex.site/classes",
  "title": "Stiknex CSS Classes (sx-classes) \u2013 Utility-first CSS Library, npm and CDN",
  "h1": "Stiknex CSS Classes: utility-first sx- classes for any language",
  "description": "Utility CSS classes with the sx- prefix such as sx-flex, sx-p-4 and sx-rounded-lg. Use with npm or CDN.",
  "primaryIntent": "css utility classes",
  "secondaryIntents": [
    "css utility classes cdn",
    "css utility classes npm"
  ],
  "keywords": "css utility classes, tailwind alternative, css cdn, sx classes, utility first css",
  "schemaType": "WebPage",
  "cluster": "CSS Classes",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is it free?",
      "a": "Yes. The library is free to use with npm or the CDN."
    }
  ]
},
  "/icon": {
  "path": "/icon",
  "canonical": "https://stiknex.site/icon",
  "title": "Stiknex Icons \u2013 Free Icon & Logo CDN, npm Package and CSS Classes",
  "h1": "Stiknex Icons: free open-source icons, logos and animated icons",
  "description": "Search thousands of free SVG icons, brand logos and animated icons. Use them with npm, CDN or simple sx- CSS classes in any language.",
  "primaryIntent": "free icons",
  "secondaryIntents": [
    "svg icons",
    "icon cdn"
  ],
  "keywords": "free icons, svg icons, icon cdn, npm icon library, sx icon classes",
  "schemaType": "WebPage",
  "cluster": "Icons",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is Stiknex Icons free?",
      "a": "Yes. Only open licences (MIT, Apache-2.0, CC0, CC BY, ISC) are included and every icon page shows its author and licence."
    },
    {
      "q": "How do I use it in my project?",
      "a": "Run npm i sx-icon, or add the CDN link, then use classes like sx sx-home."
    }
  ]
},
  "/icon/icons": {
  "path": "/icon/icons",
  "canonical": "https://stiknex.site/icon/icons",
  "title": "Search Free SVG Icons, Logos & Lottie Animations \u2013 Stiknex Icons",
  "h1": "Search all icons",
  "description": "Find line, solid, 3D, brand and animated icons. Copy SVG, React, Vue, CSS or CDN code in one click.",
  "primaryIntent": "search icons",
  "secondaryIntents": [
    "svg icon search",
    "free brand logos"
  ],
  "keywords": "search icons, svg icon search, free brand logos, animated icons",
  "schemaType": "WebPage",
  "cluster": "Icons",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is Stiknex Icons free?",
      "a": "Yes. Only open licences (MIT, Apache-2.0, CC0, CC BY, ISC) are included and every icon page shows its author and licence."
    },
    {
      "q": "How do I use it in my project?",
      "a": "Run npm i sx-icon, or add the CDN link, then use classes like sx sx-home."
    }
  ]
},
  "/icon/collections": {
  "path": "/icon/collections",
  "canonical": "https://stiknex.site/icon/collections",
  "title": "Icon Collections \u2013 Stiknex Icons",
  "h1": "Icon collections",
  "description": "Browse icon collections with author and licence details: line, solid, 3D, brand and animated sets.",
  "primaryIntent": "icon collections",
  "secondaryIntents": [
    "icon sets",
    "icon licences"
  ],
  "keywords": "icon collections, icon sets, icon licences",
  "schemaType": "WebPage",
  "cluster": "Icons",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is Stiknex Icons free?",
      "a": "Yes. Only open licences (MIT, Apache-2.0, CC0, CC BY, ISC) are included and every icon page shows its author and licence."
    },
    {
      "q": "How do I use it in my project?",
      "a": "Run npm i sx-icon, or add the CDN link, then use classes like sx sx-home."
    }
  ]
},
  "/icon/docs": {
  "path": "/icon/docs",
  "canonical": "https://stiknex.site/icon/docs",
  "title": "Stiknex Icons Docs \u2013 npm, CDN, React, Vue, HTML, PHP, Java, Python, C#",
  "h1": "Stiknex Icons docs",
  "description": "How to use Stiknex Icons with npm, CDN and plain CSS classes in React, Vue, Angular, HTML, PHP, Java, Python, C# and more.",
  "primaryIntent": "stiknex icons docs",
  "secondaryIntents": [
    "icon cdn usage",
    "npm icon package"
  ],
  "keywords": "stiknex icons docs, icon cdn usage, npm icon package",
  "schemaType": "WebPage",
  "cluster": "Icons",
  "relatedTools": [
    "/tools",
    "/icon"
  ],
  "faqs": [
    {
      "q": "Is Stiknex Icons free?",
      "a": "Yes. Only open licences (MIT, Apache-2.0, CC0, CC BY, ISC) are included and every icon page shows its author and licence."
    },
    {
      "q": "How do I use it in my project?",
      "a": "Run npm i sx-icon, or add the CDN link, then use classes like sx sx-home."
    }
  ]
},
  "/about": {
  "path": "/about",
  "canonical": "https://stiknex.site/about",
  "title": "About Stiknex – Free Local-First Productivity Platform",
  "h1": "About Stiknex & Creator Vishal Mall",
  "description": "Stiknex is a free, privacy-focused suite of online productivity tools built by Vishal Mall to help you write, calculate and create.",
  "primaryIntent": "about stiknex / vishal mall",
  "secondaryIntents": [
    "who built stiknex",
    "local-first productivity software"
  ],
  "keywords": "about stiknex, vishal mall, local first productivity, privacy friendly tools, free software",
  "schemaType": "AboutPage",
  "cluster": "Platform",
  "relatedTools": [
    "/tools",
    "/privacy-policy",
    "/contact"
  ],
  "faqs": [
    {
      "q": "Why was Stiknex built?",
      "a": "Stiknex was engineered to replace bloated, ad-heavy tool websites with clean, fast, local-first browser applications that respect user privacy."
    },
    {
      "q": "What is Stiknex and is it related to StoneX?",
      "a": "Stiknex (pronounced Stick-Nex) is an independent digital productivity suite and browser tool workspace built by Vishal Mall. It is completely independent and has no association or connection with financial services firm StoneX Group Inc."
    }
  ]
},

  "/blog": {
  "path": "/blog",
  "canonical": "https://stiknex.site/blog",
  "title": "Productivity, Typing & Writing Guides | Stiknex Blog",
  "h1": "Stiknex Productivity & Tech Blog",
  "description": "In-depth engineering tutorials, typing speed benchmarks, productivity workflows, and practical guides for developers, students, and writers.",
  "primaryIntent": "productivity blog / tech guides",
  "secondaryIntents": [
    "typing speed benchmarks",
    "developer tutorials",
    "productivity tools guides"
  ],
  "keywords": "productivity blog, tech blog, typing benchmarks, engineering guides, utility tutorials",
  "schemaType": "Blog",
  "cluster": "Content",
  "relatedTools": [
    "/tools",
    "/typing-speed-test",
    "/online-notebook"
  ],
  "faqs": [
    {
      "q": "Who writes the Stiknex blog articles?",
      "a": "Articles are authored by software engineers and technical contributors, providing actionable advice grounded in working tools and verifiable data."
    }
  ]
},

  "/tools": {
  "path": "/tools",
  "canonical": "https://stiknex.site/tools",
  "title": "Free Online Tools – Calculators, Converters & More | Stiknex",
  "h1": "200+ Free Online Browser Utilities",
  "description": "Free online tools: calculators, unit converters, QR code and password generators, word counter and more. No sign-up, runs in your browser.",
  "primaryIntent": "free online tools / web utilities directory",
  "secondaryIntents": [
    "browser utilities online",
    "online tools directory",
    "developer tools free",
    "calculator tools online"
  ],
  "keywords": "free online tools, web utilities, online calculators, unit converters, developer tools, typing test, free productivity tools",
  "schemaType": "WebApplication",
  "cluster": "Directory Hub",
  "relatedTools": [
    "/sticky-notes",
    "/online-notebook",
    "/whiteboard"
  ],
  "faqs": [
    {
      "q": "Are all tools on Stiknex free?",
      "a": "Yes, all 201 tools are 100% free forever with no account signups, subscriptions, or usage limits."
    },
    {
      "q": "How is user privacy protected?",
      "a": "All utilities run client-side in your browser's local sandbox memory. No file contents, inputs, or calculations are sent to external servers."
    }
  ]
},

  "/whiteboard": {
  "path": "/whiteboard",
  "canonical": "https://stiknex.site/whiteboard",
  "title": "Free Online Whiteboard – Infinite Sketchpad | Stiknex",
  "h1": "Free Online Interactive Whiteboard Canvas",
  "description": "Free online whiteboard powered by Excalidraw. Sketch, diagram and brainstorm on an infinite canvas with shapes, arrows and freehand drawing.",
  "primaryIntent": "online whiteboard / free whiteboard canvas",
  "secondaryIntents": [
    "excalidraw whiteboard online",
    "free online whiteboard no sign up",
    "sketching whiteboard online",
    "diagram canvas"
  ],
  "keywords": "online whiteboard, free whiteboard, infinite canvas, excalidraw online, digital whiteboard, sketch whiteboard, draw online",
  "schemaType": "WebApplication",
  "cluster": "Notes & Planning",
  "relatedTools": [
    "/sticky-notes",
    "/online-notebook",
    "/tools"
  ],
  "faqs": [
    {
      "q": "Is the whiteboard completely free?",
      "a": "Yes, Stiknex Whiteboard is 100% free with unlimited canvases, drawing tools, and export formats."
    },
    {
      "q": "Can I export my whiteboard drawings?",
      "a": "Yes, you can export your drawings as high-resolution PNG, SVG, or JSON project files with transparent background options."
    }
  ]
},

  "/to-do-list": {
  "path": "/to-do-list",
  "canonical": "https://stiknex.site/to-do-list",
  "title": "Free Online To-Do List – Tasks & Priorities | Stiknex",
  "h1": "Free Online To-Do List & Task Manager",
  "description": "Organize your daily workflow with an intuitive task checklist. Drag-and-drop priorities, strike-through completion, and auto-saving local storage.",
  "primaryIntent": "to do list online / daily task checklist",
  "secondaryIntents": [
    "online checklist maker",
    "free task manager",
    "daily planner checklist",
    "browser to-do list"
  ],
  "keywords": "to-do list, online to-do list, task manager, checklist maker, daily task list, priority to do list, task checklist",
  "schemaType": "WebApplication",
  "cluster": "Notes & Planning",
  "relatedTools": [
    "/pomodoro-timer",
    "/sticky-notes",
    "/online-notebook"
  ],
  "faqs": [
    {
      "q": "Do I need an account to save my tasks?",
      "a": "No. Tasks are stored directly in your browser's persistent storage, ready whenever you return."
    },
    {
      "q": "Can I organize tasks by priority?",
      "a": "Yes, you can tag items with high, medium, or low priority badges to focus on high-impact objectives first."
    }
  ]
},

  "/typing-practice-lessons": {
  "path": "/typing-practice-lessons",
  "canonical": "https://stiknex.site/typing-practice-lessons",
  "title": "Typing Practice Lessons – Learn Touch Typing | Stiknex",
  "h1": "Free Online Touch Typing Lessons & Practice",
  "description": "Learn touch typing step-by-step. Interactive home-row (ASDF JKL;), top-row, and bottom-row finger placement exercises to build speed without looking.",
  "primaryIntent": "typing practice lessons / learn touch typing",
  "secondaryIntents": [
    "home row typing practice",
    "touch typing tutor",
    "typing exercises for beginners"
  ],
  "keywords": "typing practice, typing lessons, touch typing, home row practice, learn typing, typing practice online, keyboard finger placement",
  "schemaType": "WebApplication",
  "cluster": "Typing & Keyboard",
  "relatedTools": [
    "/typing-speed-test",
    "/typing-lab",
    "/word-counter"
  ],
  "faqs": [
    {
      "q": "What is touch typing?",
      "a": "Touch typing is typing without looking at the keyboard, relying on muscle memory and resting your fingers on the anchor home row keys (F and J)."
    },
    {
      "q": "How long does it take to improve typing speed?",
      "a": "Practicing for 15 minutes daily typically produces noticeable speed and accuracy improvements within two to three weeks."
    }
  ]
},

  "/pomodoro-timer": {
  "path": "/pomodoro-timer",
  "canonical": "https://stiknex.site/pomodoro-timer",
  "title": "Pomodoro Timer – 25/5 Online Focus Timer | Stiknex",
  "h1": "Free Online Pomodoro Focus Timer",
  "description": "Boost focus and prevent burnout with the Pomodoro technique. 25-minute work intervals, 5-minute short breaks, audio notifications, and task tracker.",
  "primaryIntent": "pomodoro timer / study timer online",
  "secondaryIntents": [
    "25 5 timer",
    "pomodoro technique timer",
    "productivity timer online",
    "focus timer"
  ],
  "keywords": "pomodoro timer, study timer, 25 minute timer, pomodoro technique, focus timer, productivity timer, work break timer",
  "schemaType": "WebApplication",
  "cluster": "Date & Time",
  "relatedTools": [
    "/countdown-timer",
    "/live-clock",
    "/stopwatch-with-laps"
  ],
  "faqs": [
    {
      "q": "What is the standard Pomodoro Technique interval?",
      "a": "The traditional rhythm consists of 25 minutes of deep focus followed by a 5-minute break. After completing four cycles (Pomodoros), take a longer 15–30 minute break."
    },
    {
      "q": "Does the timer run if I switch tabs?",
      "a": "Yes, browser background timers keep running, and an audio bell alerts you when a session ends."
    }
  ]
},

  "/countdown-timer": {
  "path": "/countdown-timer",
  "canonical": "https://stiknex.site/countdown-timer",
  "title": "Online Countdown Timer – Fullscreen with Alarm | Stiknex",
  "h1": "Free Online Fullscreen Countdown Timer",
  "description": "Clean, beautiful fullscreen countdown timer with preset shortcuts, customizable hours, minutes, seconds, sound chimes, and zero distractions.",
  "primaryIntent": "countdown timer online",
  "secondaryIntents": [
    "set timer online",
    "fullscreen countdown timer",
    "online timer with sound",
    "alarm timer online"
  ],
  "keywords": "countdown timer, online timer, set timer online, fullscreen timer, timer with alarm, precision countdown",
  "schemaType": "WebApplication",
  "cluster": "Date & Time",
  "relatedTools": [
    "/pomodoro-timer",
    "/live-clock",
    "/stopwatch-with-laps"
  ],
  "faqs": [
    {
      "q": "Can I set a custom countdown duration?",
      "a": "Yes, choose from fast presets like 1m, 5m, 15m, 25m, or enter any custom combination of hours, minutes, and seconds."
    },
    {
      "q": "Does the countdown play a sound when done?",
      "a": "Yes, a pleasant melodic bell chime rings when the countdown reaches zero."
    }
  ]
},

  "/birthday-countdown": {
  "path": "/birthday-countdown",
  "canonical": "https://stiknex.site/birthday-countdown",
  "title": "Birthday Countdown – Days Until Your Birthday | Stiknex",
  "h1": "Free Online Birthday Countdown Timer",
  "description": "Count down the exact days, hours and minutes to your next birthday. Includes turning-age calculation, year progress and confetti.",
  "primaryIntent": "birthday countdown timer",
  "secondaryIntents": [
    "days until birthday",
    "how many days until my birthday",
    "age countdown timer",
    "birthday tracker online"
  ],
  "keywords": "birthday countdown, days until birthday, age countdown timer, next birthday calculator, milestone birthday countdown",
  "schemaType": "WebApplication",
  "cluster": "Date & Time",
  "relatedTools": [
    "/age-calculator",
    "/countdown-timer",
    "/live-clock"
  ],
  "faqs": [
    {
      "q": "How does the birthday countdown work?",
      "a": "Enter your birth date and the countdown automatically computes the exact time remaining until your upcoming birthday celebration."
    },
    {
      "q": "Is my birthday saved?",
      "a": "Yes, your birthday is saved privately in your browser's local storage so it is ready whenever you return."
    }
  ]
},

  "/live-clock": {
  "path": "/live-clock",
  "canonical": "https://stiknex.site/live-clock",
  "title": "Live Clock – Fullscreen Digital & Analog | Stiknex",
  "h1": "Free Online Fullscreen Live Clock",
  "description": "Real-time precision digital and analog clock with live seconds, milliseconds, full calendar date, timezone, and 12h/24h toggle in fullscreen view.",
  "primaryIntent": "live clock / online clock",
  "secondaryIntents": [
    "fullscreen clock online",
    "digital clock online",
    "analog clock online",
    "current time live seconds"
  ],
  "keywords": "live clock, online clock, fullscreen clock, digital clock, analog clock, current time, precision clock",
  "schemaType": "WebApplication",
  "cluster": "Date & Time",
  "relatedTools": [
    "/stopwatch-with-laps",
    "/countdown-timer",
    "/pomodoro-timer"
  ],
  "faqs": [
    {
      "q": "Is this clock synchronized to real time?",
      "a": "Yes, it synchronizes with your device's high-precision system clock and detects your local timezone automatically."
    },
    {
      "q": "Can I switch between 12-hour and 24-hour formats?",
      "a": "Yes, toggle between 12-hour AM/PM format and 24-hour military time with one click."
    }
  ]
},

  "/json-formatter": {
  "path": "/json-formatter",
  "canonical": "https://stiknex.site/json-formatter",
  "title": "JSON Formatter & Validator – Beautify & Minify | Stiknex",
  "h1": "Free Online JSON Formatter & Validator",
  "description": "Format, beautify, validate, and minify JSON code online. Instant syntax error detection with line numbers, tree view, and 100% private browser parsing.",
  "primaryIntent": "json formatter / json validator",
  "secondaryIntents": [
    "beautify json online",
    "json syntax checker",
    "minify json",
    "json parser online"
  ],
  "keywords": "json formatter, json validator, beautify json, json beautifier, format json online, json parser, minify json",
  "schemaType": "WebApplication",
  "cluster": "Developer Tools",
  "relatedTools": [
    "/json-validator",
    "/json-to-csv",
    "/base64-encode-decode"
  ],
  "faqs": [
    {
      "q": "Does this JSON tool upload my data to a server?",
      "a": "No. Unlike other online formatters, Stiknex parses JSON entirely client-side using browser JavaScript engines. Confidential APIs and tokens stay safe."
    },
    {
      "q": "How do I fix common JSON syntax errors?",
      "a": "Common issues include unquoted keys, trailing commas in objects or arrays, single quotes instead of double quotes, and unescaped special characters."
    }
  ]
},

  "/case-converter": {
  "path": "/case-converter",
  "canonical": "https://stiknex.site/case-converter",
  "title": "Case Converter – Upper, Lower, Title & Camel | Stiknex",
  "h1": "Free Online Text Case Converter",
  "description": "Convert text case instantly: UPPERCASE, lowercase, Title Case, Sentence case, camelCase, PascalCase, snake_case, and kebab-case for writers and developers.",
  "primaryIntent": "case converter / text case converter",
  "secondaryIntents": [
    "uppercase to lowercase converter",
    "title case converter",
    "camelcase converter",
    "snake case to camelcase"
  ],
  "keywords": "case converter, uppercase to lowercase, title case, sentence case, camelCase, snake_case, kebab-case, convert text case",
  "schemaType": "WebApplication",
  "cluster": "Writing & Text",
  "relatedTools": [
    "/word-counter",
    "/character-counter",
    "/remove-extra-spaces"
  ],
  "faqs": [
    {
      "q": "What is the difference between camelCase and PascalCase?",
      "a": "camelCase starts with a lowercase letter and capitalizes subsequent words (e.g. `myVariableName`), while PascalCase capitalizes all words (e.g. `MyClassName`)."
    },
    {
      "q": "Can I copy the converted text with one click?",
      "a": "Yes, simply click the copy button to transfer the formatted output directly to your clipboard."
    }
  ]
},

  "/password-generator": {
  "path": "/password-generator",
  "canonical": "https://stiknex.site/password-generator",
  "title": "Random Password Generator – Strong & Secure | Stiknex",
  "h1": "Free Secure Random Password Generator",
  "description": "Generate cryptographically secure random passwords using Web Crypto API. Customize length, uppercase, lowercase, numbers, symbols, and view entropy bits.",
  "primaryIntent": "password generator / secure password generator",
  "secondaryIntents": [
    "strong password generator",
    "random password maker",
    "password entropy calculator"
  ],
  "keywords": "password generator, secure password generator, random password, strong password, password maker, password security",
  "schemaType": "WebApplication",
  "cluster": "Security & Generators",
  "relatedTools": [
    "/qr-code-generator",
    "/uuid-generator",
    "/sha256-hash-generator"
  ],
  "faqs": [
    {
      "q": "How are passwords generated securely in my browser?",
      "a": "Stiknex uses `window.crypto.getRandomValues()`, a cryptographically secure pseudorandom number generator (CSPRNG) running natively on your hardware."
    },
    {
      "q": "Does Stiknex see or store generated passwords?",
      "a": "Never. Passwords are generated strictly in your device's RAM and never transmitted across the network or stored in any database."
    }
  ]
},

  "/qr-code-generator": {
  "path": "/qr-code-generator",
  "canonical": "https://stiknex.site/qr-code-generator",
  "title": "Free QR Code Generator – Custom Colors | Stiknex",
  "h1": "Free Online QR Code Generator",
  "description": "Create custom high-resolution QR codes for websites, plain text, Wi-Fi networks, emails, and vCards. Instant client-side PNG and SVG downloads.",
  "primaryIntent": "qr code generator / create qr code",
  "secondaryIntents": [
    "free qr code creator",
    "custom qr code maker",
    "qr code with logo",
    "wifi qr code"
  ],
  "keywords": "qr code generator, create qr code, free qr code maker, qr generator, custom qr code, high resolution qr code",
  "schemaType": "WebApplication",
  "cluster": "Security & Generators",
  "relatedTools": [
    "/password-generator",
    "/url-shortener",
    "/color-picker"
  ],
  "faqs": [
    {
      "q": "Do Stiknex QR codes expire?",
      "a": "No. The generated static QR codes encode your data directly into the pixel matrix. They never expire and contain zero redirects."
    },
    {
      "q": "Can I customize QR code colors?",
      "a": "Yes, you can adjust both foreground and background colors to match your brand styling."
    }
  ]
},

  "/unit-converter": {
  "path": "/unit-converter",
  "canonical": "https://stiknex.site/unit-converter",
  "title": "Unit Converter – Metric & Imperial, Free | Stiknex",
  "h1": "Free Universal Online Unit Converter",
  "description": "Universal converter for length, mass, volume, temperature, area, speed, pressure, and energy. Convert between Metric (SI) and US Imperial units accurately.",
  "primaryIntent": "unit converter / metric to imperial",
  "secondaryIntents": [
    "universal unit conversion",
    "measurement converter",
    "length converter",
    "weight converter"
  ],
  "keywords": "unit converter, measurement converter, metric to imperial, conversion calculator, convert units, length weight volume",
  "schemaType": "WebApplication",
  "cluster": "Converters",
  "relatedTools": [
    "/length-converter",
    "/weight-converter",
    "/temperature-converter",
    "/data-converter"
  ],
  "faqs": [
    {
      "q": "Which measurement standards are supported?",
      "a": "Both the International System of Units (SI Metric) and the US Customary / Imperial measurement standards are fully supported."
    },
    {
      "q": "Can I convert compound units like km/h to mph?",
      "a": "Yes! Stiknex covers speed, pressure, density, energy, power, and fuel economy conversions."
    }
  ]
},

  "/currency-converter": {
  "path": "/currency-converter",
  "canonical": "https://stiknex.site/currency-converter",
  "title": "Currency Converter – Live Exchange Rates | Stiknex",
  "h1": "Free Live Currency Converter & Exchange Rates",
  "description": "Convert 150+ world currencies with up-to-date foreign exchange rates. Convert USD, EUR, INR, GBP, CAD, AUD, JPY and more with exact precision.",
  "primaryIntent": "currency converter / forex rates",
  "secondaryIntents": [
    "live currency exchange",
    "usd to inr converter",
    "eur to usd",
    "money converter online"
  ],
  "keywords": "currency converter, exchange rate calculator, live currency rates, money converter, forex converter, usd to inr, eur to usd",
  "schemaType": "WebApplication",
  "cluster": "Converters",
  "relatedTools": [
    "/unit-converter",
    "/simple-calculator",
    "/date-calculator"
  ],
  "faqs": [
    {
      "q": "How frequently are exchange rates updated?",
      "a": "Exchange rates are refreshed periodically from international financial forex feeds and cached for rapid, low-latency conversion."
    },
    {
      "q": "Is currency conversion private?",
      "a": "Yes, currency lookups run locally in your browser session without storing your transaction amounts or personal data."
    }
  ]
},

  "/sip-calculator": {
  "path": "/sip-calculator",
  "canonical": "https://stiknex.site/sip-calculator",
  "title": "SIP Calculator – Mutual Fund Returns | Stiknex",
  "h1": "Free Online SIP Calculator (Mutual Funds & Wealth)",
  "description": "Calculate future value of Systematic Investment Plans (SIP) in mutual funds. Compounded monthly investment returns, wealth gain, and growth visualizer.",
  "primaryIntent": "sip calculator / mutual fund sip returns",
  "secondaryIntents": [
    "systematic investment plan calculator",
    "mutual fund return calculator",
    "monthly sip wealth calculator"
  ],
  "keywords": "sip calculator, mutual fund calculator, sip returns, systematic investment plan, wealth calculator, investment growth",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/emi-calculator",
    "/compound-interest-calculator",
    "/percentage-calculator"
  ],
  "faqs": [
    {
      "q": "How does a Systematic Investment Plan (SIP) work?",
      "a": "A SIP allows you to invest a fixed sum periodically (monthly or quarterly) into mutual funds, leveraging rupee cost averaging and compounding interest over time."
    },
    {
      "q": "Are SIP returns guaranteed?",
      "a": "No. Mutual fund investments are subject to market risks. SIP calculators project wealth based on an assumed expected annual rate of return."
    }
  ]
},

  "/emi-calculator": {
  "path": "/emi-calculator",
  "canonical": "https://stiknex.site/emi-calculator",
  "title": "EMI Calculator – Loan EMI & Total Interest | Stiknex",
  "h1": "Free Online EMI Calculator (Loan & Interest)",
  "description": "Calculate Equated Monthly Installments (EMI) for home loans, car loans, and personal loans. Amortization schedule, total interest breakdown in ₹ / $.",
  "primaryIntent": "emi calculator / loan emi calculator",
  "secondaryIntents": [
    "home loan emi calculator",
    "car loan emi",
    "personal loan emi calculator",
    "monthly emi calculation"
  ],
  "keywords": "emi calculator, loan emi calculator, home loan emi, personal loan emi, emi calculation formula, loan interest calculator",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/sip-calculator",
    "/compound-interest-calculator",
    "/simple-calculator"
  ],
  "faqs": [
    {
      "q": "What is the mathematical formula for EMI calculation?",
      "a": "EMI = P × r × (1 + r)^n / ((1 + r)^n - 1), where P is principal loan amount, r is monthly interest rate (annual rate / 12 / 100), and n is total months."
    },
    {
      "q": "How do loan prepayments affect total EMI interest?",
      "a": "Prepaying principal early drastically reduces the remaining balance, cutting total tenure and compound interest charges significantly."
    }
  ]
},

  "/age-calculator": {
  "path": "/age-calculator",
  "canonical": "https://stiknex.site/age-calculator",
  "title": "Age Calculator – Exact Age in Years, Months, Days | Stiknex",
  "h1": "Free Online Age Calculator",
  "description": "Calculate your exact age down to the day, hours, and minutes from your date of birth. View total days lived, leap years passed, and next birthday countdown.",
  "primaryIntent": "age calculator / calculate my age",
  "secondaryIntents": [
    "exact age calculator",
    "date of birth calculator",
    "how old am i calculator"
  ],
  "keywords": "age calculator, calculate age, date of birth calculator, how old am i, birthday countdown, exact age in days",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/date-calculator",
    "/time-calculator",
    "/simple-calculator"
  ],
  "faqs": [
    {
      "q": "Does the age calculator account for leap years?",
      "a": "Yes, the algorithm accurately accounts for leap years (366 days) and varying month lengths (28, 29, 30, and 31 days)."
    },
    {
      "q": "Can I calculate age between two arbitrary historical dates?",
      "a": "Yes, you can choose any start date and end date to determine the exact time elapsed between two moments in history."
    }
  ]
},

  "/percentage-calculator": {
  "path": "/percentage-calculator",
  "canonical": "https://stiknex.site/percentage-calculator",
  "title": "Percentage Calculator – Increase & Decrease | Stiknex",
  "h1": "Free Online Percentage Calculator",
  "description": "Calculate percentage increases, percentage decreases, differences, discounts, and fractions instantly. Step-by-step formulas and practical math examples.",
  "primaryIntent": "percentage calculator",
  "secondaryIntents": [
    "calculate percentage increase",
    "percent difference calculator",
    "percentage discount calculator"
  ],
  "keywords": "percentage calculator, percent calculator, percentage increase, percent difference, calculate percentage, discount calculator",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/simple-calculator",
    "/fraction-calculator",
    "/ratio-calculator"
  ],
  "faqs": [
    {
      "q": "How do you calculate a percentage increase?",
      "a": "Percentage increase = ((New Value - Original Value) / Original Value) * 100. For example, from 50 to 75 is ((75 - 50) / 50) * 100 = 50% increase."
    },
    {
      "q": "How do you find what percentage X is of Y?",
      "a": "Divide X by Y and multiply by 100: (X / Y) * 100. For example, 25 of 200 is (25 / 200) * 100 = 12.5%."
    }
  ]
},

  "/scientific-calculator": {
  "path": "/scientific-calculator",
  "canonical": "https://stiknex.site/scientific-calculator",
  "title": "Scientific Calculator Online – Trig, Log & Powers | Stiknex",
  "h1": "Free Online Scientific Calculator",
  "description": "Advanced scientific calculator in your browser. Calculate trigonometry (sin, cos, tan), logarithms, square roots, exponents, factorials, and constants.",
  "primaryIntent": "scientific calculator online",
  "secondaryIntents": [
    "advanced scientific calculator",
    "trigonometry calculator",
    "log calculator online"
  ],
  "keywords": "scientific calculator, online scientific calculator, trig calculator, log calculator, math calculator, exponents, square root",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/simple-calculator",
    "/fraction-calculator",
    "/percentage-calculator"
  ],
  "faqs": [
    {
      "q": "Does the calculator support degrees and radians?",
      "a": "Yes, you can toggle between Degree (DEG) and Radian (RAD) modes for all trigonometric functions with a single click."
    },
    {
      "q": "Which mathematical constants are supported?",
      "a": "Euler's constant (e = 2.71828...) and Pi (π = 3.14159...) are built directly into the keyboard layout."
    }
  ]
},

  "/simple-calculator": {
  "path": "/simple-calculator",
  "canonical": "https://stiknex.site/simple-calculator",
  "title": "Simple Online Calculator – Fast Arithmetic & Keyboard Math | Stiknex",
  "h1": "Free Simple Online Calculator",
  "description": "Fast, clean online basic calculator for everyday addition, subtraction, multiplication, and division. Full keyboard input support and calculation history.",
  "primaryIntent": "simple calculator / basic calculator online",
  "secondaryIntents": [
    "free online calculator",
    "arithmetic calculator",
    "simple math calculator",
    "easy calculator"
  ],
  "keywords": "simple calculator, basic calculator, online calculator, arithmetic calculator, math calculator, simple online calculator",
  "schemaType": "WebApplication",
  "cluster": "Calculators",
  "relatedTools": [
    "/scientific-calculator",
    "/percentage-calculator",
    "/fraction-calculator"
  ],
  "faqs": [
    {
      "q": "Can I use my physical keyboard to enter numbers?",
      "a": "Yes! You can use the standard number keys or numpad, Enter for equals (=), Backspace to delete digits, and Escape (Esc) to clear."
    },
    {
      "q": "Does the calculator follow standard order of operations?",
      "a": "Yes, operations follow standard mathematical precedence (BODMAS / PEMDAS), resolving multiplication and division before addition and subtraction."
    }
  ]
},

  "/character-counter": {
  "path": "/character-counter",
  "canonical": "https://stiknex.site/character-counter",
  "title": "Character Counter – With & Without Spaces | Stiknex",
  "h1": "Free Online Character Counter & Limit Checker",
  "description": "Count characters with and without spaces, words, and verify social media limits for Twitter/X (280), LinkedIn, Instagram, and SEO meta descriptions.",
  "primaryIntent": "character counter / letter counter",
  "secondaryIntents": [
    "character count with spaces",
    "twitter character limit checker",
    "character count without spaces"
  ],
  "keywords": "character counter, count characters, letter counter, character limit checker, twitter 280 checker, meta description length",
  "schemaType": "WebApplication",
  "cluster": "Writing & Text",
  "relatedTools": [
    "/word-counter",
    "/reading-time-calculator",
    "/case-converter"
  ],
  "faqs": [
    {
      "q": "What are the common social media character limits?",
      "a": "Twitter/X allows 280 characters; SEO meta descriptions perform best between 150-160 characters; LinkedIn posts permit 3,000 characters; Instagram captions allow up to 2,200 characters."
    },
    {
      "q": "What is the difference between characters with and without spaces?",
      "a": "Characters with spaces counts every keystroke including whitespace, line breaks, and tabs. Characters without spaces isolates only letters, digits, and punctuation symbols."
    }
  ]
},

  "/word-counter": {
  "path": "/word-counter",
  "canonical": "https://stiknex.site/word-counter",
  "title": "Free Word Counter – Words & Characters Live | Stiknex",
  "h1": "Free Online Word & Character Counter",
  "description": "Count words, characters, sentences, paragraphs, and calculate reading time in real time. Accurate text statistics, case conversion, and readability metrics.",
  "primaryIntent": "word counter / online word counter",
  "secondaryIntents": [
    "count words online",
    "character count tool",
    "essay word counter",
    "reading time calculator"
  ],
  "keywords": "word counter, online word counter, count words, word count tool, character counter, paragraph counter, reading time estimator",
  "schemaType": "WebApplication",
  "cluster": "Writing & Text",
  "relatedTools": [
    "/character-counter",
    "/reading-time-calculator",
    "/case-converter"
  ],
  "faqs": [
    {
      "q": "Does the word counter count hyphenated words and numbers?",
      "a": "Yes, hyphenated words (e.g., state-of-the-art) count as single words, while alphanumeric sequences are counted according to standard linguistic rules."
    },
    {
      "q": "How is estimated reading time calculated?",
      "a": "Reading time is calculated at an average reading pace of 200 words per minute, and speaking time at approximately 130 words per minute."
    },
    {
      "q": "Is my text sent to a remote server?",
      "a": "No. All text parsing runs client-side in your browser's memory using JavaScript String APIs. Your text is never uploaded or logged."
    }
  ]
},

  "/typing-speed-test": {
  "path": "/typing-speed-test",
  "canonical": "https://stiknex.site/typing-speed-test",
  "title": "Typing Speed Test – Free WPM Test & Accuracy Check | Stiknex",
  "h1": "Free Online Typing Speed Test (WPM)",
  "description": "Test your typing speed (WPM) and accuracy with 1-minute, 2-minute, and 5-minute timed challenges. Real-time error tracking and speed benchmarks.",
  "primaryIntent": "typing speed test / wpm test",
  "secondaryIntents": [
    "typing test online",
    "test my typing speed",
    "words per minute test",
    "free typing speed test"
  ],
  "keywords": "typing speed test, typing test online, wpm test, words per minute, typing accuracy test, 1 minute typing test, 5 minute typing test",
  "schemaType": "WebApplication",
  "cluster": "Typing & Keyboard",
  "relatedTools": [
    "/typing-practice-lessons",
    "/word-counter",
    "/online-notebook"
  ],
  "faqs": [
    {
      "q": "How is typing speed (WPM) calculated?",
      "a": "WPM (Words Per Minute) is calculated using the international standard formula: (Total Characters Typed / 5) divided by time in minutes, adjusted for uncorrected errors."
    },
    {
      "q": "What is considered a good typing speed?",
      "a": "The average typing speed is roughly 40 WPM. Professional typists, programmers, and transcriptionists typically average between 65 and 90+ WPM."
    },
    {
      "q": "Which test duration should I choose?",
      "a": "A 1-minute test offers a quick speed snapshot. For true endurance and real-world typing accuracy benchmarks, 2-minute or 5-minute tests are recommended."
    }
  ]
},

  "/name-generator": {
    "path": "/name-generator",
    "canonical": "https://stiknex.site/name-generator",
    "title": "Baby Name Generator – Vedic, Islamic, Sikh & More | Stiknex",
    "h1": "Authentic Multi-Faith Baby Name Generator & Ceremony Sanskar",
    "description": "Generate meaningful baby names with Vedic, Islamic, Sikh, Christian and modern options, with Rashi and Nakshatra guidance. Free to use.",
    "primaryIntent": "baby name generator / namkaran sanskar / islamic baby names",
    "secondaryIntents": [
      "vedic baby names by date of birth and time",
      "islamic baby boy and girl names with urdu meaning",
      "sikh baby names from guru granth sahib ji hukamnama",
      "christian baby names holy baptism christening",
      "modern indian baby names unisex",
      "namkaran sanskar vidhi step by step guide"
    ],
    "keywords": "baby name generator, indian baby names, namkaran sanskar, vedic baby names, hindu baby names by nakshatra, islamic baby names, muslim names with meaning, sunnah tasmiyah, aqiqah baby names, sikh baby names, gurbani hukamnama names, singh kaur names, christian baby names, holy baptism names, christening baby names, modern secular baby names, nakshatra rashi names, janma patrika name generator",
    "schemaType": "WebApplication",
    "cluster": "Helpers & Utilities",
    "relatedTools": [
      "/age-calculator",
      "/date-calculator",
      "/receipt-generator"
    ],
    "faqs": [
      {
        "q": "How does the Stiknex Multi-Faith Baby Name Generator work?",
        "a": "It uses authentic astronomical ephemeris and religious scriptural guidelines to compute auspicious syllables and curated names tailored specifically to Hindu (Sanatan Dharma), Muslim (Islamic Sunnah), Sikh (Gurbani Hukamnama), Christian (Holy Baptism), and Modern Secular traditions."
      },
      {
        "q": "How is the starting letter determined in Sanatan Dharma Namkaran Sanskar?",
        "a": "In Vedic astrology, the starting syllable (Namaakshar) is determined by the exact Nakshatra Pada (quarter) of the Moon at the moment of birth across the 27 Nakshatras and 108 Pada syllables."
      },
      {
        "q": "What is the Islamic Sunnah practice for naming a newborn baby?",
        "a": "According to authentic Hadith, naming (Tasmiyah) and the Aqiqah sacrifice ideally take place on the 7th day after birth. The most beloved names to Allah are Abdullah and Abdur-Rahman, followed by the names of Prophets (Anbiya) and righteous companions (Sahaba and Sahabiyat)."
      },
      {
        "q": "Why do Sikh baby names mandate 'Singh' and 'Kaur' suffixes?",
        "a": "Established by Sri Guru Gobind Singh Ji, 'Singh' (Lion) for males and 'Kaur' (Princess) for females eliminate caste hierarchies and bestow sovereign spiritual dignity and equality upon every Sikh child."
      },
      {
        "q": "How does the tool handle Christian and Secular baby naming?",
        "a": "For Christian families, it suggests biblical names from the Old and New Testaments and venerated Patron Saints associated with Holy Baptism. For secular and modern families, it curates poetic, nature-inspired, and cosmic names grounded in universal humanist virtues."
      },
      {
        "q": "Is my family and birth information stored or shared?",
        "a": "No. The calculation runs with complete privacy. Your family names, birth dates, and locations are processed strictly for real-time name calculation and are never stored on any permanent server."
      }
    ]
  },

  "/online-notebook": {
  "path": "/online-notebook",
  "canonical": "https://stiknex.site/online-notebook",
  "title": "Online Notepad & Notebook – Sync by QR, No Login | Stiknex",
  "h1": "Free Online Notepad & Professional Code Editor",
  "description": "Free online notepad and notebook. Scan a QR code to sync across devices, end-to-end encrypted. No login, works offline.",
  "featureList": [
    "QR code device sync",
    "Client-side AES-256-GCM end-to-end encryption",
    "Works offline",
    "No login or account required"
  ],
  "primaryIntent": "online notepad / browser code editor / digital notebook / web ide",
  "secondaryIntents": [
    "online code editor free",
    "browser notepad with syntax highlighting",
    "run code in online notepad",
    "developer notepad online",
    "notepad and code editor combined",
    "web ide no signup",
    "digital lined paper notepad"
  ],
  "keywords": "online notepad, code editor, online code editor, browser text editor, digital notepad, web ide, html editor online, javascript editor, python notepad, free online notebook, developer notepad, stiknex editor, run code online",
  "schemaType": "SoftwareApplication",
  "breadcrumbs": [
    { "name": "Home", "item": "https://stiknex.site/" },
    { "name": "Notepad & Code Editor", "item": "https://stiknex.site/online-notebook" }
  ],
  "cluster": "Notes & Development",
  "relatedTools": [
    "/sticky-notes",
    "/word-counter",
    "/to-do-list",
    "/whiteboard"
  ],
  "faqs": [
    {
      "q": "Is Stiknex only a basic notepad or also a code editor?",
      "a": "Stiknex Online Notebook is a hybrid dual-engine platform. It works both as a clean, distraction-free lined paper notepad for writing, and as a professional code editor (Stiknex Editor) supporting HTML, CSS, JavaScript, TypeScript, Python, JSON, SQL, and Markdown with live formatting, syntax highlighting, and instant browser execution."
    },
    {
      "q": "Can I run and test code directly inside Stiknex Notepad?",
      "a": "Yes! Whenever you write or paste executable HTML, JavaScript, CSS, or canvas code, you can run it instantly in a new browser tab with one click or by pressing Ctrl+Enter."
    },
    {
      "q": "Is this online notepad and code editor free without signing in?",
      "a": "Yes, Stiknex is 100% free with zero registration, accounts, or subscription walls required. All your work saves locally in your browser memory and IndexedDB."
    },
    {
      "q": "Where are my notes and code snippets saved?",
      "a": "Your notes and code are saved in your browser's secure IndexedDB and localStorage cache. They persist across browser restarts, page reloads, and tab closures with optional encrypted multi-device sync."
    },
    {
      "q": "How does Stiknex compare to Windows Notepad or desktop IDEs?",
      "a": "Unlike basic text pads, Stiknex delivers the best of both worlds: paper notepad aesthetics for creative writing and full IDE power (syntax highlighting, auto-close brackets, format on shortcut, live code execution) that works on any browser across desktop, tablet, and mobile with sub-20ms real-time sync."
    }
  ]
},

  "/sticky-notes": {
  "path": "/sticky-notes",
  "canonical": "https://stiknex.site/sticky-notes",
  "title": "Free Online Sticky Notes – Digital Pinboard | Stiknex",
  "h1": "Free Online Sticky Notes & Brainstorming Canvas",
  "description": "Create, color-code and organize digital sticky notes on an infinite canvas. Brainstorm ideas and track tasks, no sign-in needed.",
  "primaryIntent": "online sticky notes / digital sticky notes",
  "secondaryIntents": [
    "sticky notes canvas",
    "free sticky notes app",
    "virtual sticky notes board",
    "desktop sticky notes alternative"
  ],
  "keywords": "online sticky notes, digital sticky notes, free sticky notes app, virtual sticky notes, note board online, brainstorm sticky notes",
  "schemaType": "WebApplication",
  "cluster": "Notes & Planning",
  "relatedTools": [
    "/online-notebook",
    "/whiteboard",
    "/to-do-list"
  ],
  "faqs": [
    {
      "q": "How do online sticky notes work?",
      "a": "Stiknex provides an infinite draggable board where you can add, edit, and organize color-coded notes. Notes auto-save to your browser's local memory instantly."
    },
    {
      "q": "Are my sticky notes private?",
      "a": "Yes. Stiknex processes your notes 100% client-side. When using cloud sync, data is end-to-end encrypted with AES-256-GCM so only you hold the keys."
    },
    {
      "q": "Can I export or back up my notes?",
      "a": "Yes, you can copy notes, download text backups, or synchronize them seamlessly across your desktop and mobile devices."
    }
  ]
},

    "/data-converter": {
  "path": "/data-converter",
  "canonical": "https://stiknex.site/data-converter",
  "title": "Data Storage Converter – Bytes, KB, MB, GB, TB, PB | Stiknex",
  "h1": "Free Online Data Storage Converter",
  "description": "Convert digital storage units between bytes, kilobytes, megabytes, gigabytes, terabytes, and petabytes in decimal (1000) and binary (1024) standards instantly.",
  "primaryIntent": "data storage converter / bytes to mb gb",
  "secondaryIntents": [
    "binary storage calculator",
    "mb to gb converter",
    "tb to gb converter",
    "bytes to megabytes"
  ],
  "keywords": "data converter, data storage converter, bytes to mb, mb to gb, gb to tb, binary storage calculator, bits and bytes converter",
  "schemaType": "WebApplication",
  "cluster": "Converters",
  "relatedTools": [
    "/unit-converter",
    "/developer",
    "/text-to-binary"
  ],
  "faqs": [
    {
      "q": "What is the difference between binary (1024) and decimal (1000) storage?",
      "a": "Operating systems like Windows measure data in binary (1024 bytes = 1 KiB), while drive manufacturers use decimal (1000 bytes = 1 KB), explaining why a 1TB drive displays as ~931 GB."
    },
    {
      "q": "How many megabytes are in one gigabyte?",
      "a": "In decimal (SI) standard, 1 GB = 1,000 MB. In binary (IEC) standard, 1 GiB = 1,024 MiB."
    }
  ]
},
  "/privacy-policy": {
    path: "/privacy-policy",
    canonical: `${BASE_URL}/privacy-policy`,
    title: "Privacy Policy | Stiknex",
    h1: "Stiknex Privacy Policy",
    description: "Stiknex Privacy Policy: client-side processing, local storage by default, no data sales and optional encrypted multi-device sync.",
    keywords: "stiknex privacy policy, privacy, data protection, zero knowledge storage"
  },
  "/terms-of-service": {
    path: "/terms-of-service",
    canonical: `${BASE_URL}/terms-of-service`,
    title: "Terms of Service | Stiknex",
    h1: "Stiknex Terms of Service",
    description: "Review the Stiknex Terms of Service. Understand the conditions of using our free productivity tools, notebooks, canvas whiteboards, and shortener services.",
    keywords: "stiknex terms of service, terms and conditions, terms of use"
  },
  "/contact": {
    path: "/contact",
    canonical: `${BASE_URL}/contact`,
    title: "Contact Us – Feedback, Support & Bug Reports | Stiknex",
    h1: "Contact Stiknex Team",
    description: "Get in touch with the Stiknex team for support, feature suggestions, or security vulnerability disclosures. Direct email and fast feedback response.",
    keywords: "contact stiknex, support, feedback, help center"
  },
  "/url-shortener": {
    path: "/url-shortener",
    canonical: `${BASE_URL}/url-shortener`,
    title: "Free URL Shortener with Click Analytics & QR | Stiknex",
    h1: "Free URL Shortener & Live Click Tracking Analytics",
    description: "Shorten links and track real-time clicks, countries, referrers and UTM campaigns. Fast redirects, privacy-friendly, no sign-up.",
    primaryIntent: "free url shortener with analytics",
    secondaryIntents: ["link shortener click tracking", "custom url shortener", "utm link shortener", "qr code url shortener"],
    keywords: "url shortener, link shortener, click tracking, url analytics, utm campaign tracking, qr code generator, free link shortener with analytics",
    schemaType: "WebApplication",
    breadcrumbs: [
      { name: "Home", item: `${BASE_URL}/` },
      { name: "URL Shortener", item: `${BASE_URL}/url-shortener` }
    ],
    cluster: "SEO & Web Utilities",
    relatedTools: ["/tools", "/qr-code-generator", "/online-notebook"],
    faqs: [
      { q: "Is Stiknex URL Shortener free?", a: "Yes, Stiknex URL Shortener is 100% free with unlimited link creation and real-time click tracking." },
      { q: "Does Stiknex store my visitors' IP addresses?", a: "No. Raw IP addresses are never saved. Stiknex uses pseudonymous cryptographic hashing to estimate unique visitors while protecting privacy." },
      { q: "Can I use custom aliases and UTM campaign tracking?", a: "Yes, you can specify custom short aliases and build full UTM campaign tags for marketing attribution." }
    ]
  },
  "/": {
    path: "/",
    canonical: `${BASE_URL}/`,
    title: "Stiknex – Free Online Sticky Notes, Notepad & 200+ Tools",
    h1: "Free Online Productivity & Utility Tools",
    description: "Free online sticky notes, rich-text notebook, Excalidraw whiteboard, calculators, converters and more. No sign-up required.",
    keywords: "sticky notes, online sticky notes, free sticky notes app, online notebook, digital whiteboard, productivity tools, excalidraw, note taking app, free online tools"
  },
  "/sticky-notes": {
    path: "/sticky-notes",
    canonical: `${BASE_URL}/sticky-notes`,
    title: "Free Online Sticky Notes – No Login, Sync by QR | Stiknex",
    h1: "Free Online Sticky Notes Board",
    description: "Free online sticky notes board. Sync between phone and PC by QR code, encrypted, no login or account needed.",
    featureList: [
      "QR code device sync",
      "Client-side AES-256-GCM end-to-end encryption",
      "Works offline",
      "No login or account required"
    ],
    keywords: "online sticky notes, sticky notes online, digital sticky notes, free sticky notes, virtual sticky notes, note board online"
  },
  "/word-counter": {
    path: "/word-counter",
    canonical: `${BASE_URL}/word-counter`,
    title: "Free Word Counter – Words & Characters Live | Stiknex",
    h1: "Free Online Word Counter",
    description: "Count words, characters, sentences, and paragraphs in real time. Accurately calculate reading time, speaking time, and convert text case instantly.",
    keywords: "word counter, online word counter, count words, word count tool, free word counter, sentence counter, paragraph counter"
  },
  "/character-counter": {
    path: "/character-counter",
    canonical: `${BASE_URL}/character-counter`,
    title: "Character Counter – With & Without Spaces | Stiknex",
    h1: "Free Online Character Counter",
    description: "Measure exact character count with and without spaces for social media, SEO meta tags, essays, and text limits. Fast, free, and private.",
    keywords: "character counter, character count, online character counter, count characters, letter counter, text length checker"
  },
  "/reading-time-calculator": {
    path: "/reading-time-calculator",
    canonical: `${BASE_URL}/reading-time-calculator`,
    title: "Reading Time Calculator – Article & Speech | Stiknex",
    h1: "Free Reading Time Calculator",
    description: "Estimate how long it will take to read or speak your text. Based on standard 200 words-per-minute silent reading and 130 wpm speech delivery.",
    keywords: "reading time calculator, calculate reading time, speech time calculator, reading speed estimator, wpm calculator"
  },
  "/simple-calculator": {
    path: "/simple-calculator",
    canonical: `${BASE_URL}/simple-calculator`,
    title: "Simple Calculator Online – Quick Arithmetic & Math | Stiknex",
    h1: "Free Simple Online Calculator",
    description: "Perform quick everyday calculations with addition, subtraction, multiplication, division, and percentages. Clean, responsive, and easy to use.",
    keywords: "simple calculator, online calculator, basic calculator, math calculator, simple math tool"
  },
  "/scientific-calculator": {
    path: "/scientific-calculator",
    canonical: `${BASE_URL}/scientific-calculator`,
    title: "Online Scientific Calculator – Trig, Log & Powers | Stiknex",
    h1: "Free Online Scientific Calculator",
    description: "Advanced scientific calculator supporting trigonometry, logarithms, exponential powers, square roots, and parentheses for students and professionals.",
    keywords: "scientific calculator online, online scientific calculator, advanced math calculator, trigonometry calculator"
  },
  "/date-calculator": {
    path: "/date-calculator",
    canonical: `${BASE_URL}/date-calculator`,
    title: "Date Calculator – Days Between Dates & Age | Stiknex",
    h1: "Free Online Date & Time Calculator",
    description: "Calculate exact duration between two dates in days, weeks, and months. Add or subtract days, calculate age, or find target calendar milestones.",
    keywords: "date calculator, calculate days between dates, age calculator, days counter, calendar duration calculator"
  },
  "/currency-converter": {
    path: "/currency-converter",
    canonical: `${BASE_URL}/currency-converter`,
    title: "Currency Converter – Live Exchange Rates | Stiknex",
    h1: "Free Live Currency Converter",
    description: "Convert 150+ world currencies with up-to-date foreign exchange rates. Convert USD, EUR, INR, GBP, CAD, AUD, JPY and more instantly.",
    keywords: "currency converter, exchange rate calculator, live currency rates, money converter, forex converter, usd to inr, eur to usd"
  },
  "/unit-converter": {
    path: "/unit-converter",
    canonical: `${BASE_URL}/unit-converter`,
    title: "Unit Converter – Metric & Imperial, Free | Stiknex",
    h1: "Free Universal Unit Converter",
    description: "Convert length, area, volume, mass, temperature, speed, pressure, and power between metric and imperial standards with exact precision.",
    keywords: "unit converter, measurement converter, metric to imperial, conversion calculator, convert units"
  },
  "/length-converter": {
    path: "/length-converter",
    canonical: `${BASE_URL}/length-converter`,
    title: "Length Converter – Meters, Feet, Inches & Miles | Stiknex",
    h1: "Free Online Length Converter",
    description: "Convert length and distance units: millimeters, centimeters, meters, kilometers, inches, feet, yards, and miles accurately.",
    keywords: "length converter, distance converter, meters to feet, inches to cm, miles to km, unit converter length"
  },
  "/area-converter": {
    path: "/area-converter",
    canonical: `${BASE_URL}/area-converter`,
    title: "Area Converter – Sq Meters, Feet & Acres | Stiknex",
    h1: "Free Online Area Converter",
    description: "Convert area measurements: square meters, square feet, acres, hectares, square kilometers, and square miles with instant calculations.",
    keywords: "area converter, square feet to square meters, acres to hectares, land area converter"
  },
  "/volume-converter": {
    path: "/volume-converter",
    canonical: `${BASE_URL}/volume-converter`,
    title: "Volume Converter – Liters, Gallons & Cups | Stiknex",
    h1: "Free Online Volume Converter",
    description: "Convert volume and liquid capacity: liters, milliliters, US gallons, fluid ounces, cups, tablespoons, and cubic meters.",
    keywords: "volume converter, liters to gallons, cups to ml, fluid ounces to ml, liquid volume converter"
  },
  "/weight-converter": {
    path: "/weight-converter",
    canonical: `${BASE_URL}/weight-converter`,
    title: "Weight Converter – Kg, Pounds & Ounces | Stiknex",
    h1: "Free Online Weight & Mass Converter",
    description: "Convert weight and mass between kilograms, grams, pounds, ounces, stones, and metric tons with precise conversion formulas.",
    keywords: "weight converter, mass converter, kg to lbs, pounds to kg, ounces to grams, weight conversion calculator"
  },
  "/temperature-converter": {
    path: "/temperature-converter",
    canonical: `${BASE_URL}/temperature-converter`,
    title: "Temperature Converter – °C, °F & Kelvin | Stiknex",
    h1: "Free Online Temperature Converter",
    description: "Convert temperatures between Celsius (°C), Fahrenheit (°F), and Kelvin (K) instantly with accurate thermodynamic formulas.",
    keywords: "temperature converter, celsius to fahrenheit, fahrenheit to celsius, kelvin converter, temperature conversion formula"
  },
  "/speed-converter": {
    path: "/speed-converter",
    canonical: `${BASE_URL}/speed-converter`,
    title: "Speed Converter – MPH, KM/H & Knots | Stiknex",
    h1: "Free Online Speed Converter",
    description: "Convert speed and velocity units: miles per hour (mph), kilometers per hour (km/h), knots, and meters per second (m/s).",
    keywords: "speed converter, mph to kmh, kmh to mph, knots to kmh, meters per second converter"
  },
  "/pressure-converter": {
    path: "/pressure-converter",
    canonical: `${BASE_URL}/pressure-converter`,
    title: "Pressure Converter – PSI, Bar & Pascal | Stiknex",
    h1: "Free Online Pressure Converter",
    description: "Convert pressure units between Pascals, Kilopascals, Bar, PSI (Pounds per Square Inch), and standard Atmospheres (atm).",
    keywords: "pressure converter, psi to bar, bar to psi, pascal converter, atmospheres to psi"
  },
  "/power-converter": {
    path: "/power-converter",
    canonical: `${BASE_URL}/power-converter`,
    title: "Power Converter – Watts, kW & Horsepower | Stiknex",
    h1: "Free Online Power Converter",
    description: "Convert electrical and mechanical power: Watts (W), Kilowatts (kW), Megawatts, metric Horsepower (hp), and BTU/hour.",
    keywords: "power converter, watts to horsepower, kw to hp, horsepower to watts, energy rate converter"
  },
  "/qr-code-generator": {
    path: "/qr-code-generator",
    canonical: `${BASE_URL}/qr-code-generator`,
    title: "Free QR Code Generator – Custom Colors | Stiknex",
    h1: "Free Custom QR Code Generator",
    description: "Generate high-resolution QR codes for websites, WiFi networks, plain text, and contact links. Customize foreground colors and download as PNG free.",
    keywords: "qr code generator, free qr code maker, create qr code, custom qr code online, qr code creator"
  },
  "/password-generator": {
    path: "/password-generator",
    canonical: `${BASE_URL}/password-generator`,
    title: "Random Password Generator – Strong & Secure | Stiknex",
    h1: "Free Strong Random Password Generator",
    description: "Generate cryptographically secure, random passwords with custom lengths, numbers, symbols, and uppercase characters. 100% client-side privacy.",
    keywords: "password generator, strong password generator, random password maker, secure password tool, password creator"
  },
  "/color-picker": {
    path: "/color-picker",
    canonical: `${BASE_URL}/color-picker`,
    title: "Color Picker – HEX, RGB & HSL Converter | Stiknex",
    h1: "Free Online Color Picker & Converter",
    description: "Inspect colors, convert between HEX, RGB, and HSL color spaces, and copy CSS color values instantly. Interactive palette and eyedropper support.",
    keywords: "color picker, hex to rgb, rgb to hsl, color palette generator, css color picker, online color tool"
  },
  "/tools": {
    path: "/tools",
    canonical: `${BASE_URL}/tools`,
    title: "Free Online Tools – Calculators, Converters & More | Stiknex",
    h1: "Free Online Productivity & Utility Tools Directory",
    description: "Free online tools: calculators, unit converters, QR code and password generators, word counter and more. No sign-up, runs in your browser.",
    keywords: "free online tools, productivity tools, calculators, unit converters, qr code generator, password generator, color picker, online utilities"
  },
  "/blog": {
    path: "/blog",
    canonical: `${BASE_URL}/blog`,
    title: "Productivity, Typing & Writing Guides | Stiknex Blog",
    h1: "Stiknex Productivity & Technology Blog",
    description: "Read in-depth articles on productivity workflows, note-taking strategies, writing efficiency, math shortcuts, and modern digital utility guides.",
    keywords: "productivity blog, note taking tips, sticky notes guide, online tools blog, digital workspace tips, writing productivity"
  },
  "/about": {
    path: "/about",
    canonical: `${BASE_URL}/about`,
    title: "About Stiknex – Free Local-First Productivity Platform",
    h1: "About Stiknex",
    description: "Stiknex is a free, privacy-focused suite of online productivity tools built by Vishal Mall to help you write, calculate and create.",
    keywords: "about stiknex, stiknex developer, vishal mall, productivity app, free notes app story"
  },
  "/whiteboard": {
    path: "/whiteboard",
    canonical: `${BASE_URL}/whiteboard`,
    title: "Free Online Whiteboard – Infinite Sketchpad | Stiknex",
    h1: "Free Online Digital Whiteboard",
    description: "Free online whiteboard powered by Excalidraw. Sketch, diagram and brainstorm on an infinite canvas with shapes, arrows and freehand drawing.",
    keywords: "free online whiteboard, excalidraw, digital whiteboard, online drawing board, whiteboard app, free sketch tool"
  },
  "/buy-me-a-coffee": {
    path: "/buy-me-a-coffee",
    canonical: `${BASE_URL}/buy-me-a-coffee`,
    title: "Support Stiknex – Buy Me a Coffee | Vishal Mall",
    h1: "Support Stiknex Development",
    description: "Support the ongoing maintenance and development of Stiknex free productivity tools. Your support keeps Stiknex ad-light, free, and accessible for everyone.",
    keywords: "support stiknex, buy me a coffee, support developer, vishal mall, donate"
  },
  "/stiknex-typing": {
    path: "/typing-lab",
    canonical: `${BASE_URL}/stiknex-typing`,
    title: "Stiknex Typing Master – Touch Typing & WPM Test",
    h1: "Stiknex Typing Master",
    description: "Learn touch typing with 50 progressive lessons, a WPM speed test, typing games and developer code drills. Free, no sign-up.",
    keywords: "typing speed test, typing test online, wpm test, learn touch typing, typing practice, typing games, code typing challenge"
  }
};

// Augment with all 200 tools from ALL_TOOLS
ALL_TOOLS.forEach((t) => {
  const route = `/${t.slug}`;
  if (!seoConfig[route]) {
    seoConfig[route] = {
      path: route,
      canonical: `${BASE_URL}${route}`,
      title: fitTitle(t.title),
      h1: t.h1 || `Free Online ${t.title}`,
      description: t.tagline,
      primaryIntent: `${t.title.toLowerCase()} online / free ${t.title.toLowerCase()}`,
      secondaryIntents: [`browser ${t.title.toLowerCase()}`, `free online ${t.title.toLowerCase()}`],
      keywords: Array.isArray(t.keywords) ? t.keywords.join(", ") : t.keywords,
      schemaType: "WebApplication",
      breadcrumbs: [
        { name: "Home", item: `${BASE_URL}/` },
        { name: "Tools", item: `${BASE_URL}/tools` },
        { name: t.title, item: `${BASE_URL}${route}` }
      ],
      relatedTools: ALL_TOOLS.filter(ot => ot.category === t.category && ot.slug !== t.slug).slice(0, 4).map(ot => `/${ot.slug}`),
      faqs: [
        { q: `What is the Stiknex ${t.title}?`, a: `The Stiknex ${t.title} is a free, browser-based online utility designed for instant calculation, conversion, and formatting with zero server uploads.` },
        { q: `Is the ${t.title} free to use?`, a: "Yes, all tools on Stiknex are 100% free with no account creation, subscriptions, or hidden limits." },
        { q: `Does ${t.title} store my data?`, a: "No. All computations run 100% client-side in your device's browser memory. Your data is never transmitted to any external server." }
      ]
    };
  } else {
    // Enrich existing tool entry with FAQs, breadcrumbs and relatedTools if missing
    if (!seoConfig[route].faqs || seoConfig[route].faqs.length === 0) {
      seoConfig[route].faqs = [
        { q: `What is the Stiknex ${t.title}?`, a: `The Stiknex ${t.title} is a free, browser-based online utility designed for instant calculation, conversion, and formatting with zero server uploads.` },
        { q: `Is the ${t.title} free to use?`, a: "Yes, all tools on Stiknex are 100% free with no account creation, subscriptions, or hidden limits." },
        { q: `Does ${t.title} store my data?`, a: "No. All computations run 100% client-side in your device's browser memory. Your data is never transmitted to any external server." }
      ];
    }
    if (!seoConfig[route].breadcrumbs) {
      seoConfig[route].breadcrumbs = [
        { name: "Home", item: `${BASE_URL}/` },
        { name: "Tools", item: `${BASE_URL}/tools` },
        { name: t.title, item: `${BASE_URL}${route}` }
      ];
    }
    if (!seoConfig[route].relatedTools) {
      seoConfig[route].relatedTools = ALL_TOOLS.filter(ot => ot.category === t.category && ot.slug !== t.slug).slice(0, 4).map(ot => `/${ot.slug}`);
    }
  }
});

// Apply unique AEO/GEO FAQs & related tools for the 15 scoped routes only
for (const [route, content] of Object.entries(SCOPED_SEO_CONTENT)) {
  if (seoConfig[route]) {
    seoConfig[route].faqs = content.faqs;
    seoConfig[route].relatedTools = content.relatedTools.map(r => r.path);
  }
}

const TYPING_DUPLICATE_PATHS = [
  "/typing-accuracy-test",
  "/falling-words-game",
  "/word-rush-game",
  "/code-typing-challenge",
  "/keyboard-shortcut-finder",
  "/keyboard-key-tester",
  "/typing-error-analyzer",
  "/daily-typing-challenge"
];
for (const p of TYPING_DUPLICATE_PATHS) {
  if (seoConfig[p]) seoConfig[p].canonical = `${SITE_URL}/stiknex-typing`;
}

const TOOL_SEO_OVERRIDES = {
  "/merge-pdf": {
    title: "Merge PDF Online – Combine PDFs Free | Stiknex",
    description: "Combine multiple PDF files into one document. Free, no sign-up, and it runs right in your browser."
  },
  "/split-pdf": {
    title: "Split PDF – Extract Pages Online Free | Stiknex",
    description: "Extract specific pages or page ranges from a PDF into a new file. Free, no sign-up, works in your browser."
  },
  "/image-compressor": {
    title: "Image Compressor – Reduce JPG & PNG Size | Stiknex",
    description: "Compress JPG and PNG images online and cut file size without a visible quality loss. Free, no sign-up."
  },
  "/gst-calculator": {
    title: "GST Calculator – Add or Remove GST Online | Stiknex",
    description: "Calculate GST inclusive and exclusive prices and totals instantly. Free and no sign-up."
  },
  "/compound-interest-calculator": {
    title: "Compound Interest Calculator – Growth Over Time | Stiknex",
    description: "See how savings or investments grow with compound interest over time. Free online calculator, no sign-up."
  },
  "/discount-calculator": {
    title: "Discount Calculator – Sale Price & Savings | Stiknex",
    description: "Work out the sale price and how much you save after a percentage discount. Free and instant."
  },
  "/base64-encoder-decoder": {
    title: "Base64 Encoder & Decoder – Text to Base64 | Stiknex",
    description: "Encode text to Base64 or decode Base64 back to text in your browser. Free, fast and private."
  },
  "/regex-tester": {
    title: "Regex Tester – Test Regular Expressions Live | Stiknex",
    description: "Test and debug regular expressions with live match highlighting. Free online regex tester for developers."
  },
  "/markdown-editor": {
    title: "Markdown Editor – Live Preview Online | Stiknex",
    description: "Write Markdown and see the formatted result instantly. Free online editor, no sign-up."
  },
  "/text-diff-checker": {
    title: "Text Diff Checker – Compare Two Texts | Stiknex",
    description: "Paste two versions of a text and see the differences highlighted. Free online diff tool."
  },
  "/lorem-ipsum-generator": {
    title: "Lorem Ipsum Generator – Paragraphs & Words | Stiknex",
    description: "Generate placeholder lorem ipsum text by paragraphs, sentences or words. Free and instant."
  },
  "/jpg-to-png": {
    title: "JPG to PNG Converter – Free Online | Stiknex",
    description: "Convert JPG images to PNG online in your browser. Free, fast, no sign-up."
  },
  "/extract-pdf-text": {
    title: "Extract Text from PDF – Free Online | Stiknex",
    description: "Pull the text out of a PDF file and copy it. Free online tool, no sign-up."
  }
};
for (const [p, vals] of Object.entries(TOOL_SEO_OVERRIDES)) {
  if (seoConfig[p]) {
    seoConfig[p].title = vals.title;
    seoConfig[p].description = vals.description;
  }
}

export const seoAliases = {
  "/stopwatch": "/stopwatch-with-laps",
  "/online-clock": "/live-clock",
  "/clock": "/live-clock",
  "/typing": "/stiknex-typing",
  "/dataconverter": "/data-converter",
  "/tools/dataconverter": "/data-converter",
  "/tools/data-converter": "/data-converter",
  "/notes": "/sticky-notes",
  "/stickynotes": "/sticky-notes",
  "/typing-lab": "/stiknex-typing",
  "/typing-master": "/stiknex-typing",
  "/tools/notes": "/sticky-notes",
  "/notebook": "/online-notebook",
  "/notepad": "/online-notebook",
  "/tools/notebook": "/online-notebook",
  "/about-us": "/about",
  "/contact-us": "/contact",
  "/privacy": "/privacy-policy",
  "/terms": "/terms-of-service",
  "/termandservice": "/terms-of-service",
  "/tools/word-counter": "/word-counter",
  "/tools/character-counter": "/character-counter",
  "/tools/reading-time-calculator": "/reading-time-calculator",
  "/tools/simple-calculator": "/simple-calculator",
  "/tools/scientific-calculator": "/scientific-calculator",
  "/tools/date-calculator": "/date-calculator",
  "/tools/currency-converter": "/currency-converter",
  "/tools/unit-converter": "/unit-converter",
  "/tools/length-converter": "/length-converter",
  "/tools/area-converter": "/area-converter",
  "/tools/volume-converter": "/volume-converter",
  "/tools/weight-converter": "/weight-converter",
  "/tools/temperature-converter": "/temperature-converter",
  "/tools/speed-converter": "/speed-converter",
  "/tools/pressure-converter": "/pressure-converter",
  "/tools/power-converter": "/power-converter",
  "/tools/qr-generator": "/qr-code-generator",
  "/tools/qr-code-generator": "/qr-code-generator",
  "/tools/password-generator": "/password-generator",
  "/tools/color-picker": "/color-picker"
};

// Comprehensive index of all tool slugs, ids, and aliases from toolsRegistry
const knownToolSlugs = new Set([
  ...ALL_TOOLS.map(t => t.slug),
  ...ALL_TOOLS.filter(t => t.id).map(t => t.id),
  ...ALL_TOOLS.flatMap(t => t.aliases || [])
]);

// Explicit static known routes
const STATIC_KNOWN_ROUTES = new Set([
  "/",
  "/sitemap",
  "/sitemap.xml",
  "/robots.txt",
  "/circle",
  "/about",
  "/about/tool-details",
  "/tools",
  "/notebook",
  "/online-notebook",
  "/sticky-notes",
  "/stickynotes",
  "/notes",
  "/whiteboard",
  "/buy-me-a-coffee",
  "/blog",
  "/privacy-policy",
  "/terms-of-service",
  "/url-shortener",
  "/dashboard",
  "/profile",
  "/stiknex-typing"
]);

export const getSeoForPath = (path) => {
  let clean = path.startsWith("/") ? path : `/${path}`;
  if (clean.length > 1 && clean.endsWith("/")) {
    clean = clean.slice(0, -1);
  }
  if (seoConfig[clean]) return seoConfig[clean];
  const unaliased = seoAliases[clean] || (clean.startsWith("/tools/") ? clean.replace(/^\/tools\//, "/") : clean);
  if (seoConfig[unaliased]) return seoConfig[unaliased];

  // Specific high-value static pages
  if (clean === "/sitemap") {
    return {
      path: "/sitemap",
      canonical: `${SITE_URL}/sitemap`,
      title: `Visual HTML Sitemap — All ${ALL_TOOLS.length} Tools & Pages | Stiknex`,
      h1: "Stiknex HTML Sitemap Directory",
      description: `Explore the complete directory of ${ALL_TOOLS.length} local-first web utilities, calculators, converters, digital notebooks, sticky notes, and development tools on Stiknex.`,
      keywords: "stiknex sitemap, tools directory, all calculators, developer tools list",
      schemaType: "CollectionPage",
      cluster: "Platform",
      faqs: []
    };
  }

  // Dynamic tool fallback for any registered tool in ALL_TOOLS
  const toolSlug = clean.startsWith("/tools/") ? clean.slice(7) : clean.slice(1);
  const tool = ALL_TOOLS.find(t => t.slug === toolSlug || t.id === toolSlug || (t.aliases || []).includes(toolSlug));
  if (tool) {
    return {
      path: `/${tool.slug}`,
      canonical: `${SITE_URL}/${tool.slug}`,
      title: fitTitle(tool.title),
      h1: tool.h1 || `Free Online ${tool.title}`,
      description: tool.tagline || `Use the free, private, and instant ${tool.title} on Stiknex. 100% client-side in your browser.`,
      keywords: Array.isArray(tool.keywords) ? tool.keywords.join(", ") : (tool.keywords || `${tool.title}, online utility`),
      schemaType: "WebApplication",
      cluster: tool.category || "Utility",
      faqs: []
    };
  }

  return seoConfig["/"];
};

export const isKnownRoute = (path) => {
  if (!path) return false;
  let clean = path.startsWith("/") ? path : `/${path}`;
  if (clean.length > 1 && clean.endsWith("/")) {
    clean = clean.slice(0, -1);
  }
  if (STATIC_KNOWN_ROUTES.has(clean) || seoConfig[clean] || seoAliases[clean]) {
    return true;
  }
  if (clean.startsWith("/blog/") || clean.startsWith("/about/tool-details/") || clean.startsWith("/url-shortener/analytics/") || clean === "/icon" || clean.startsWith("/icon/") || clean === "/fonts" || clean.startsWith("/fonts/") || clean === "/classes" || clean.startsWith("/classes/")) {
    return true;
  }
  const toolSlug = clean.startsWith("/tools/") ? clean.slice(7) : clean.slice(1);
  if (knownToolSlugs.has(toolSlug)) {
    return true;
  }
  return false;
};
