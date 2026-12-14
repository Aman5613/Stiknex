import connectToDatabase from './_utils/db.js';
import Trend from './_models/Trend.js';
import Blog from './_models/Blog.js';
import { verifyAdminToken } from './_utils/auth.js';
import { validateBlogArticle, countArticleWords, extractTableOfContents } from './_utils/blogValidator.js';
import {
    shouldUseContentCalendar,
    pickNextCalendarTopic,
    findCalendarEntry,
    buildCalendarPromptContext
} from './_utils/contentCalendar.js';

// Robust fetch helper with timeout, transient-only retries, exponential backoff and jitter
const fetchJson = async (url, options = {}, retries = 2) => {
    const timeoutMs = options.timeoutMs || 25000;
    for (let i = 0; i < retries; i++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const res = await fetch(url, { ...options, signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) return await res.json();
            const errBody = await res.text().catch(() => '');

            // Permanent errors: fail fast, do not retry
            if ([400, 401, 403, 404].includes(res.status)) {
                throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 180)}`);
            }

            // If last attempt on transient error (429, 503, etc.)
            if (i === retries - 1) {
                throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 180)}`);
            }

            // Exponential backoff with random jitter
            const jitter = Math.floor(Math.random() * 200);
            const backoff = (Math.pow(2, i) * 600) + jitter;
            await new Promise(r => setTimeout(r, backoff));
        } catch (err) {
            clearTimeout(timeoutId);
            if (err.name === 'AbortError') {
                throw new Error(`Request timed out after ${timeoutMs}ms`);
            }
            if (i === retries - 1) throw err;
            const jitter = Math.floor(Math.random() * 200);
            const backoff = (Math.pow(2, i) * 500) + jitter;
            await new Promise(r => setTimeout(r, backoff));
        }
    }
};

const CANDIDATE_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-flash-latest',
    'gemini-flash-lite-latest'
];

/**
 * Executes a Gemini prompt with automatic model fallback and retry logic.
 */
async function callGeminiWithFallback(prompt, isJson = false, maxTokens = 2200, timeoutMs = 12000) {
    let lastError = null;
    for (const model of CANDIDATE_MODELS) {
        try {
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
            const body = {
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: maxTokens
                }
            };
            if (isJson) {
                body.generationConfig.responseMimeType = "application/json";
            }

            const res = await fetchJson(geminiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                timeoutMs,
                body: JSON.stringify(body)
            }, 1);

            const text = res?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text && text.trim().length > 100) {
                return { text, model };
            }
        } catch (mErr) {
            console.warn(`Model ${model} failed for prompt (${mErr.message}), trying next candidate...`);
            lastError = mErr;
            // Brief backoff before next model to allow transient spikes to settle
            await new Promise(r => setTimeout(r, 1200));
        }
    }
    throw new Error(`All Gemini models failed. Last error: ${lastError?.message || 'No text content returned.'}`);
}

// Internal Stiknex tool dictionary for automatic contextual linking
const TOOL_LINK_MAP = [
    { regex: /\b(sticky notes?|digital sticky notes?|sticky note boards?|sticky canvas)\b/i, url: '/sticky-notes' },
    { regex: /\b(online notebook|digital notebook|notepad|rich text notebook|note taking app)\b/i, url: '/online-notebook' },
    { regex: /\b(whiteboards?|excalidraw whiteboard|digital whiteboard|mind maps?|sketching canvas)\b/i, url: '/whiteboard' },
    { regex: /\b(word counters?|character counters?|word count tool)\b/i, url: '/word-counter' },
    { regex: /\b(reading time|reading time calculator|estimate reading speed)\b/i, url: '/reading-time-calculator' },
    { regex: /\b(scientific calculators?|math calculator)\b/i, url: '/scientific-calculator' },
    { regex: /\b(unit converters?|metric conversion|convert units)\b/i, url: '/unit-converter' },
    { regex: /\b(qr code generators?|free qr code|create qr code)\b/i, url: '/qr-code-generator' },
    { regex: /\b(password generators?|secure passwords?|generate strong password)\b/i, url: '/password-generator' },
    { regex: /\b(color pickers?|hex color palette|color tools?)\b/i, url: '/color-picker' },
    { regex: /\b(free online tools|online utilities collection|productivity tools suite)\b/i, url: '/tools' },
];

/**
 * Injects natural, contextual links to Stiknex tools without corrupting headings,
 * table of contents, code blocks, existing links, or producing self-links.
 */
function injectInternalLinks(content, currentSlug = '') {
    if (!content || typeof content !== 'string') return content;

    const lines = content.split('\n');
    const linkedTools = new Set();
    let inCodeBlock = false;
    let inTOC = false;

    const updatedLines = lines.map(line => {
        const trimmed = line.trim();

        // 1. Skip code blocks
        if (trimmed.startsWith('```')) {
            inCodeBlock = !inCodeBlock;
            return line;
        }
        if (inCodeBlock) return line;

        // 2. Skip Table of Contents block
        if (/^##\s+Table of Contents/i.test(trimmed)) {
            inTOC = true;
            return line;
        }
        if (inTOC && /^##\s+/i.test(trimmed) && !/^##\s+Table of Contents/i.test(trimmed)) {
            inTOC = false;
        }
        if (inTOC) return line;

        // 3. Skip headings, list links in TOC, blockquotes, and table structure
        if (/^#{1,6}\s+/.test(trimmed) || /^\s*[-*]\s+\[/.test(trimmed) || trimmed.startsWith('|')) {
            return line;
        }

        let updatedLine = line;

        for (const tool of TOOL_LINK_MAP) {
            // Strictly at most 1 link per tool across the entire article
            if (linkedTools.has(tool.url)) continue;

            // Avoid self-linking to current article
            const cleanToolSlug = tool.url.replace(/^\//, '');
            if (currentSlug && (currentSlug.includes(cleanToolSlug) || cleanToolSlug.includes(currentSlug))) {
                continue;
            }

            tool.regex.lastIndex = 0;
            if (tool.regex.test(updatedLine)) {
                let replaced = false;
                updatedLine = updatedLine.replace(tool.regex, (match, p1, offset, fullStr) => {
                    if (replaced) return match;
                    const before = fullStr.slice(0, offset);
                    const after = fullStr.slice(offset + match.length);

                    // Ensure not already inside Markdown link syntax [text](url)
                    const openBrackets = (before.match(/\[/g) || []).length;
                    const closeBrackets = (before.match(/\]/g) || []).length;
                    if (openBrackets > closeBrackets) return match;

                    const openParens = (before.match(/\(/g) || []).length;
                    const closeParens = (before.match(/\)/g) || []).length;
                    if (openParens > closeParens) return match;

                    replaced = true;
                    linkedTools.add(tool.url);
                    // Use natural written anchor text from author
                    return `[${match}](${tool.url})`;
                });
            }
        }

        return updatedLine;
    });

    return updatedLines.join('\n');
}

// Evergreen topics library for automatic fallback when trending keywords are exhausted
const EVERGREEN_TOPICS = [
    "The Science of Visual Thinking: How Sticky Notes Boost Creative Problem Solving",
    "Digital Minimalism in 2026: Streamlining Your Workspace for Deep Focus",
    "How to Build a Second Brain: Note-Taking Architecture and Knowledge Management",
    "The Feynman Technique: Mastering Any Subject with Structured Explanations",
    "Digital Whiteboarding for Remote Teams: Collaborative Ideation and Systems Design",
    "Time Blocking vs Pomodoro Technique: Cognitive Science Behind Flow States",
    "The Psychology of Cognitive Offloading: Why Writing Things Down Reduces Anxiety",
    "Markdown for Thinkers: Why Plain Text Outlasts Every Proprietary App",
    "The Eisenhower Matrix in Action: Ruthlessly Prioritizing What Truly Matters",
    "Analog Intuition meets Digital Speed: The Future of Hybrid Productivity",
    "How Leonardo da Vinci and Thomas Edison Kept Notebooks: Historical Workflows",
    "Combating Information Overload: Curating Input to Maximize Creative Output",
    "Kanban for Personal Life: Visualizing Workflows from Concept to Completion",
    "The Cognitive Benefits of Sketching and Mind Mapping for Memory Retention",
    "Building Atomic Habits Through Daily Reflection and Micro-Journals",
    "The Deep Work Blueprint: Protecting Uninterrupted Time in a Distracted World",
    "Speed vs Comprehension: Calculating Reading Time and Optimizing Information Intake",
    "Mastering Unit Conversions and Scientific Accuracy in Everyday Engineering",
    "Cryptographic Password Security in 2026: Protecting Your Digital Identity",
    "QR Codes and Physical-to-Digital Workflows: Frictionless Sharing Systems"
];

const EXTRA_PRODUCTIVITY_TOPICS = [
    "Why Online Sticky Notes Outperform Paper Pads for Remote Brainstorming",
    "Zero-Login Note-Taking: Privacy Benefits of Local-First Browser Notepads",
    "End-to-End Encrypted Device Sync: Sharing Notes Between Phone and Laptop via QR",
    "Infinite Canvas Whiteboarding: Visual System Design Without Heavy Software",
    "Excalidraw Workflows for Engineers: Architecture Diagrams in Seconds",
    "Word Count and Reading Time Benchmarks for Essays, Blogs, and Speeches",
    "Character Limits Explained: Crafting Better Titles, Meta Descriptions, and Posts",
    "Client-Side PDF Merging and Splitting: Keeping Sensitive Documents Off Cloud Servers",
    "JSON Formatting and Validation Best Practices for API Developers",
    "Regex Testing Techniques: Debugging Pattern Matching in the Browser",
    "Scientific Calculator Tips for Students: Trigonometry, Logs, and Exponents",
    "Percentage Change, Discounts, and Ratio Math for Everyday Decisions",
    "EMI and Loan Amortization: Planning Personal Finance Without Spreadsheets",
    "SIP Compounding Explained: Long-Term Wealth Estimation with Online Calculators",
    "Metric vs Imperial Unit Conversions: Avoiding Costly Measurement Mistakes",
    "Data Storage Units Demystified: Binary KiB/MiB vs Decimal KB/MB Standards",
    "Live Currency Conversion Strategies for Freelancers and International Teams",
    "Touch Typing Mastery: Building 80+ WPM Speed with Home-Row Drills",
    "Code Typing Practice for Developers: Reducing Syntax Friction and Typos",
    "Color Theory for Web Designers: Working Across HEX, RGB, and HSL Spaces",
    "Image Compression Without Quality Loss: Faster Web Pages in the Browser",
    "Base64 Encoding and Image-to-Data-URI Workflows for Frontend Engineers",
    "UUID Generation and Hash Verification: Client-Side Security Utilities",
    "JWT Decoding Explained: Inspecting Auth Tokens Safely in Your Browser",
    "Unix Timestamp and Time Zone Conversion for Distributed Engineering Teams",
    "Pomodoro Focus Intervals and Countdown Timers for Deep Study Sessions",
    "Digital Checklists and Priority Matrices for Daily Task Execution",
    "Markdown to HTML Workflows: Publishing Clean Documentation Faster",
    "Text Diff Comparison: Spotting Subtle Edits in Drafts and Config Files",
    "URL Shorteners with Privacy-Friendly Click Analytics for Creators",
    "Invoice and Receipt Generation for Solo Freelancers Without Subscriptions",
    "Keyboard Shortcuts and Command Palettes: Saving Hours Every Week"
];

const ALL_EVERGREEN_TOPICS = [...EVERGREEN_TOPICS, ...EXTRA_PRODUCTIVITY_TOPICS];

/**
 * Selects the next blog topic:
 * - Uses 90_day_content_calendar.csv 2 days/week (Tue & Fri UTC) or when `?source=calendar` is passed.
 * - Falls back to Google Trends (and then ALL_EVERGREEN_TOPICS) on all other days or when calendar items are exhausted.
 */
async function selectNextBlogTopic(query = {}, body = {}) {
    let keyword = (query.keyword || body.keyword || '').trim();
    let trendScore = 85;
    let calendarEntry = null;
    let sourceMode = 'trend';

    if (keyword) {
        calendarEntry = findCalendarEntry('', keyword);
        if (calendarEntry) sourceMode = 'calendar';
        return { keyword, trendScore, calendarEntry, sourceMode };
    }

    const existingBlogs = await Blog.find({}, { slug: 1, trendKeyword: 1, title: 1, published: 1 }).lean();

    if (shouldUseContentCalendar({ query, body })) {
        const publishedBlogs = existingBlogs.filter(b => b.published);
        const nextCalendar = pickNextCalendarTopic(publishedBlogs);
        if (nextCalendar) {
            return {
                keyword: nextCalendar.target_keyword,
                trendScore: 95,
                calendarEntry: nextCalendar,
                sourceMode: 'calendar'
            };
        }
    }

    const usedKeywords = new Set(existingBlogs.map(b => (b.trendKeyword || '').toLowerCase().trim()).filter(Boolean));
    const usedTitles = new Set(existingBlogs.map(b => (b.title || '').toLowerCase().trim()).filter(Boolean));

    const topTrend = await Trend.findOne({
        status: { $ne: 'ignored' },
        keyword: { $nin: Array.from(usedKeywords) }
    }).sort({ relevanceScore: -1, trendScore: -1 });

    if (topTrend) {
        keyword = topTrend.keyword;
        trendScore = topTrend.trendScore || 90;
        topTrend.status = 'covered';
        await topTrend.save();
    } else {
        const availableEvergreens = ALL_EVERGREEN_TOPICS.filter(
            t => !usedTitles.has(t.toLowerCase()) && !usedKeywords.has(t.toLowerCase())
        );
        keyword = availableEvergreens.length > 0
            ? availableEvergreens[Math.floor(Math.random() * availableEvergreens.length)]
            : ALL_EVERGREEN_TOPICS[Math.floor(Math.random() * ALL_EVERGREEN_TOPICS.length)];
        trendScore = 80;
        sourceMode = 'evergreen';
    }

    return { keyword, trendScore, calendarEntry: null, sourceMode };
}

function buildPart1Prompt(keyword, wikiExtract, calendarEntry = null) {
    const calCtx = buildCalendarPromptContext(calendarEntry);
    const defaultTitle = calendarEntry?.h1 || calendarEntry?.seo_title || 'Authoritative Masterclass Title';
    const defaultSlug = calendarEntry?.slug || 'url-friendly-slug';
    const defaultMetaTitle = calendarEntry?.seo_title ? calendarEntry.seo_title.slice(0, 60) : 'SEO title under 60 chars';
    const defaultKeywords = calendarEntry
        ? [calendarEntry.target_keyword, ...calendarEntry.supportingKeywords].slice(0, 6).join(', ')
        : 'keyword1, keyword2, keyword3, keyword4, keyword5';

    return `
You are a friendly expert writer for "Stiknex" (a privacy-first productivity and online tools site), writing for everyday readers.
Write PART 1 of a clear, in-depth guide on "${keyword}".
Reference: ${wikiExtract ? wikiExtract.slice(0, 1500) : 'Authoritative knowledge.'}
${calCtx ? `\n${calCtx.part1Guidance}\n` : ''}
SECTIONS TO WRITE (Target 1000 to 1200 words):
# [${defaultTitle}]
## 1. What It Is and Why It Matters
Explore foundational definitions, the current cultural and technological landscape, why this matters today, and the core pain points addressed.${calendarEntry ? ' Begin with a crisp 45-65 word Quick Answer paragraph directly answering the primary query for AI Overviews (AIO/GEO).' : ''}
## 2. A Quick History
Document the evolutionary timeline, pivotal discoveries, historical pioneers, and paradigm shifts.
## 3. The Core Ideas You Need to Know
Examine the underlying mechanisms, cognitive psychology models, neuroscience principles, and theoretical frameworks.


WRITING STYLE RULES (apply to every section, always):
- Write for a smart but busy reader with NO expert background. Explain any technical term the moment you use it, in one simple clause.
- Avoid stiff, academic, or "corporate-speak" words (e.g. do NOT use words like "myriad", "leverage", "paradigm", "robust", "holistic", "furthermore", "utilize", "delve"). Use everyday words instead.
- Short paragraphs: 2-4 sentences each. Short sentences. One idea per paragraph.
- Use bullet lists for anything list-like; use a real Markdown table (header row, separator row \`---\`, data rows with \`|\`) wherever you compare 2+ things, list specs, or show steps vs outcomes - never describe a table in prose.
- Add at least one callout box per part using this exact syntax, each on its own line: \`> 💡 **Tip:** ...\` or \`> ⚠️ **Note:** ...\` or \`> ✅ **Takeaway:** ...\` - use these to highlight the single most useful sentence in a section.
- If the topic is technical/software-related, include at least one fenced code example using triple backticks with a language tag (e.g. \`\`\`javascript ... \`\`\`); otherwise skip code blocks entirely.
- Never write a filler sentence just to hit a word count. Every sentence must teach the reader something real.

RULES: Output STRICTLY as valid JSON with NO markdown backticks around the json:
{
  "title": "${defaultTitle.replace(/"/g, '\\"')}",
  "slug": "${defaultSlug}",
  "excerpt": "Detailed 150-160 character summary...",
  "metaTitle": "${defaultMetaTitle.replace(/"/g, '\\"')}",
  "metaDescription": "SEO description under 160 chars",
  "category": "Productivity",
  "keywords": "${defaultKeywords.replace(/"/g, '\\"')}",
  "imagePrompt": "A specific, literal visual description of a real scene that directly illustrates '${keyword}' (concrete objects, setting, people or actions the reader would expect to see for this exact topic - NOT an abstract or generic 'conceptual' scene), photorealistic, 4k",
  "content": "# Title\\n\\n## 1. What It Is and Why It Matters...\\n\\n## 2. A Quick History...\\n\\n## 3. The Core Ideas You Need to Know..."
}
`;
}

function buildPart2Prompt(topic, calendarEntry = null) {
    const calCtx = buildCalendarPromptContext(calendarEntry);
    return `
Write PART 2 of the same in-depth guide on "${topic}".
${calCtx ? `\n${calCtx.part2Guidance}\n` : ''}
SECTIONS TO WRITE (Target 1000 to 1200 words):
## 4. How It Works: Frameworks and Models
Deeply explain the core systems, mental models, and structured methodologies.
## 5. Step-by-Step Guide
Provide an actionable, step-by-step implementation blueprint that readers can execute immediately.
## 6. Comparison Table: Old Way vs New Way
Include a comprehensive Markdown comparison table evaluating traditional vs modern approaches, tradeoffs, and performance metrics.
## 7. Real Examples and Case Studies
Deconstruct two concrete real-world case studies with background, challenges, interventions, and documented outcomes.


WRITING STYLE RULES (apply to every section, always):
- Write for a smart but busy reader with NO expert background. Explain any technical term the moment you use it, in one simple clause.
- Avoid stiff, academic, or "corporate-speak" words (e.g. do NOT use words like "myriad", "leverage", "paradigm", "robust", "holistic", "furthermore", "utilize", "delve"). Use everyday words instead.
- Short paragraphs: 2-4 sentences each. Short sentences. One idea per paragraph.
- Use bullet lists for anything list-like; use a real Markdown table (header row, separator row \`---\`, data rows with \`|\`) wherever you compare 2+ things, list specs, or show steps vs outcomes - never describe a table in prose.
- Add at least one callout box per part using this exact syntax, each on its own line: \`> 💡 **Tip:** ...\` or \`> ⚠️ **Note:** ...\` or \`> ✅ **Takeaway:** ...\` - use these to highlight the single most useful sentence in a section.
- If the topic is technical/software-related, include at least one fenced code example using triple backticks with a language tag (e.g. \`\`\`javascript ... \`\`\`); otherwise skip code blocks entirely.
- Never write a filler sentence just to hit a word count. Every sentence must teach the reader something real.

RULES: Highly descriptive, multi-paragraph sections. Output directly in clean Markdown without backticks.
`;
}

function buildPart3Prompt(topic, calendarEntry = null) {
    const calCtx = buildCalendarPromptContext(calendarEntry);
    return `
Write PART 3 of the same in-depth guide on "${topic}".
${calCtx ? `\n${calCtx.part3Guidance}\n` : ''}
SECTIONS TO WRITE (Target 1000 to 1200 words):
## 8. Common Mistakes (and How to Avoid Them)
Analyze nuanced pitfalls, cognitive biases, and exact mitigation tactics.
## 9. Tools and Workflows That Help
Explain how to integrate visual artifacts, digital notes, and thinking systems into daily workflows.
## 10. Frequently Asked Questions (FAQ)
Provide 4-5 thorough, multi-paragraph answers addressing the most critical reader questions (use \`### Question?\` H3 headings for each question).
## 11. Key Takeaways
Deliver a powerful, actionable summary synthesizing the major takeaways.
## 12. Sources and Further Reading
List 3-5 real, verified citations in format: - [Title](https://...) (using Wikipedia, research papers, or educational resources).


WRITING STYLE RULES (apply to every section, always):
- Write for a smart but busy reader with NO expert background. Explain any technical term the moment you use it, in one simple clause.
- Avoid stiff, academic, or "corporate-speak" words (e.g. do NOT use words like "myriad", "leverage", "paradigm", "robust", "holistic", "furthermore", "utilize", "delve"). Use everyday words instead.
- Short paragraphs: 2-4 sentences each. Short sentences. One idea per paragraph.
- Use bullet lists for anything list-like; use a real Markdown table (header row, separator row \`---\`, data rows with \`|\`) wherever you compare 2+ things, list specs, or show steps vs outcomes - never describe a table in prose.
- Add at least one callout box per part using this exact syntax, each on its own line: \`> 💡 **Tip:** ...\` or \`> ⚠️ **Note:** ...\` or \`> ✅ **Takeaway:** ...\` - use these to highlight the single most useful sentence in a section.
- If the topic is technical/software-related, include at least one fenced code example using triple backticks with a language tag (e.g. \`\`\`javascript ... \`\`\`); otherwise skip code blocks entirely.
- Never write a filler sentence just to hit a word count. Every sentence must teach the reader something real.

RULES: Highly descriptive, authoritative paragraphs. Output directly in clean Markdown without backticks.
`;
}

export default async function handler(req, res) {
    // 1. Auth check: support Vercel Cron, CRON_SECRET, and Admin Bearer token
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    const isVercelCron = req.headers['x-vercel-cron'] === '1' ||
                         req.headers['user-agent']?.includes('vercel-cron') ||
                         (process.env.CRON_SECRET && token === process.env.CRON_SECRET);
    const tokenAuth = verifyAdminToken({ headers: { authorization: authHeader } });
    const isAdmin = tokenAuth.valid;

    // Allow auto-generation via cron or authenticated admin
    if (!isVercelCron && !isAdmin) {
        return res.status(401).json({ error: 'Unauthorized: Admin authentication or cron trigger required.' });
    }

    try {
        await connectToDatabase();

        const query = req.query || {};
        const body = req.body || {};
        const step = parseInt(query.step || body.step || '0', 10);
        const reqSlug = (query.slug || body.slug || '').trim();

        // -----------------------------------------------------------------
        // STEP-BASED RESUMABLE PIPELINE (Designed for Vercel 15s Timeout)
        // -----------------------------------------------------------------

        if (step === 1) {
            // STEP 1: Title, Slug, Metadata, Excerpt, Image & Foundations (Part 1: ~1,000 words)
            const { keyword, trendScore, calendarEntry, sourceMode } = await selectNextBlogTopic(query, body);

            // Fetch Wikipedia grounding
            let wikiExtract = "";
            let wikiImageUrl = "";
            try {
                const wikiRes = await fetchJson(
                    `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro&piprop=original|thumbnail&pithumbsize=1200&titles=${encodeURIComponent(keyword)}&format=json`,
                    { timeoutMs: 4000 }
                );
                if (wikiRes?.query?.pages) {
                    const pages = wikiRes.query.pages;
                    const pageId = Object.keys(pages)[0];
                    if (pageId !== '-1') {
                        const pageData = pages[pageId];
                        if (pageData.extract) wikiExtract = pageData.extract.replace(/<[^>]*>?/gm, '');
                        if (pageData.original?.source) wikiImageUrl = pageData.original.source;
                        else if (pageData.thumbnail?.source) wikiImageUrl = pageData.thumbnail.source;
                    }
                }
            } catch (_) {}

            const promptPart1 = buildPart1Prompt(keyword, wikiExtract, calendarEntry);
            const p1Res = await callGeminiWithFallback(promptPart1, true, 2200, 12000);

            let p1Data = {
                title: calendarEntry?.h1 || calendarEntry?.seo_title || keyword,
                slug: calendarEntry?.slug || keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                excerpt: `A clear, practical guide to ${keyword}.`,
                metaTitle: (calendarEntry?.seo_title || `${keyword} Masterclass | Stiknex`).slice(0, 60),
                metaDescription: `Comprehensive guide, practical frameworks, and strategies for ${keyword}.`,
                category: "Productivity",
                keywords: calendarEntry
                    ? [calendarEntry.target_keyword, ...calendarEntry.supportingKeywords].join(', ')
                    : `${keyword}, productivity, tools, stiknex`,
                content: p1Res.text
            };

            try {
                const parsed = JSON.parse(p1Res.text);
                Object.assign(p1Data, parsed);
            } catch (_) {
                const titleMatch = p1Res.text.match(/^#\s+(.+)$/m);
                if (titleMatch) p1Data.title = titleMatch[1].replace(/[*_#]/g, '').trim();
                const jsonMatch = p1Res.text.match(/\{[\s\S]*"title"[\s\S]*\}/);
                if (jsonMatch) {
                    try { Object.assign(p1Data, JSON.parse(jsonMatch[0])); } catch (__) {}
                }
            }

            // Prevent overwriting already published articles
            let cleanSlug = (calendarEntry?.slug || p1Data.slug || keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '');
            const existingPublished = await Blog.findOne({ slug: cleanSlug, published: true });
            if (existingPublished) {
                cleanSlug = `${cleanSlug}-${Date.now().toString().slice(-4)}`;
            }

            let finalImageUrl = wikiImageUrl;
            if (!finalImageUrl || finalImageUrl.includes('.svg')) {
                const cleanPrompt = (p1Data.imagePrompt || `${keyword} conceptual creative scene modern illustration`).replace(/["'\n\r]/g, ' ').slice(0, 180);
                const seed = Math.floor(Math.random() * 90000) + 10000;
                finalImageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=1200&height=630&nologo=true&model=flux&seed=${seed}`;
            }

            let initialContent = p1Data.content;
            if (!initialContent.startsWith('# ')) {
                initialContent = `# ${p1Data.title}\n\n${initialContent}`;
            }

            const draftWords = countArticleWords(initialContent);

            const draftDoc = await Blog.findOneAndUpdate(
                { slug: cleanSlug },
                {
                    title: p1Data.title,
                    slug: cleanSlug,
                    excerpt: p1Data.excerpt,
                    content: initialContent,
                    metaTitle: p1Data.metaTitle || p1Data.title,
                    metaDescription: p1Data.metaDescription || p1Data.excerpt,
                    category: p1Data.category || "Productivity",
                    keywords: p1Data.keywords || `${keyword}, productivity, stiknex`,
                    trendKeyword: keyword,
                    trendScore: trendScore,
                    sourceResearch: calendarEntry
                        ? "90-Day Content Calendar (SEO/AIO/GEO) + Gemini Analysis"
                        : (wikiExtract ? "Wikipedia + Gemini Analysis" : "Gemini Research"),
                    imageUrl: finalImageUrl,
                    imageAlt: p1Data.title,
                    wordCount: draftWords,
                    validationStatus: 'pending',
                    validationError: 'Draft in progress: Step 1 of 4 completed.',
                    published: false,
                    updatedAt: new Date()
                },
                { upsert: true, returnDocument: 'after' }
            );

            return res.status(200).json({
                success: true,
                step: 1,
                nextStep: 2,
                sourceMode,
                slug: draftDoc.slug,
                title: draftDoc.title,
                wordCount: draftWords,
                published: false,
                message: `Step 1/4 completed (${sourceMode}): Architecture initialized with ${draftWords} words.`
            });
        }

        if (step === 2) {
            // STEP 2: Frameworks, Implementation Blueprint, Comparison Table & Case Studies (Part 2: ~1,100 words)
            if (!reqSlug) return res.status(400).json({ error: "Slug required for Step 2." });
            const draft = await Blog.findOne({ slug: reqSlug });
            if (!draft) return res.status(404).json({ error: `Draft not found for slug: ${reqSlug}` });
            if (draft.published) return res.status(400).json({ error: "Cannot modify already published article." });

            const calendarEntry = findCalendarEntry(draft.slug, draft.trendKeyword);
            const promptPart2 = buildPart2Prompt(draft.trendKeyword || draft.title, calendarEntry);
            const p2Res = await callGeminiWithFallback(promptPart2, false, 2200, 12000);
            const p2Text = p2Res.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();

            let updatedContent = draft.content;
            if (updatedContent.includes('## 4. How It Works')) {
                const splitIndex = updatedContent.indexOf('## 4. How It Works');
                updatedContent = `${updatedContent.slice(0, splitIndex).trim()}\n\n${p2Text}`;
            } else {
                updatedContent = `${updatedContent}\n\n${p2Text}`;
            }
            const updatedWords = countArticleWords(updatedContent);

            await Blog.findByIdAndUpdate(draft._id, {
                content: updatedContent,
                wordCount: updatedWords,
                validationError: 'Draft in progress: Step 2 of 4 completed.',
                updatedAt: new Date()
            });

            return res.status(200).json({
                success: true,
                step: 2,
                nextStep: 3,
                slug: draft.slug,
                wordCount: updatedWords,
                published: false,
                message: `Step 2/4 completed: Core frameworks added. Total words: ${updatedWords}.`
            });
        }

        if (step === 3) {
            // STEP 3: Traps, Tool Integration, Comprehensive FAQ, Conclusion & References (Part 3: ~1,100 words)
            if (!reqSlug) return res.status(400).json({ error: "Slug required for Step 3." });
            const draft = await Blog.findOne({ slug: reqSlug });
            if (!draft) return res.status(404).json({ error: `Draft not found for slug: ${reqSlug}` });
            if (draft.published) return res.status(400).json({ error: "Cannot modify already published article." });

            const calendarEntry = findCalendarEntry(draft.slug, draft.trendKeyword);
            const promptPart3 = buildPart3Prompt(draft.trendKeyword || draft.title, calendarEntry);
            const p3Res = await callGeminiWithFallback(promptPart3, false, 2200, 12000);
            const p3Text = p3Res.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();

            let updatedContent = draft.content;
            if (updatedContent.includes('## 8. Common Traps')) {
                const splitIndex = updatedContent.indexOf('## 8. Common Traps');
                updatedContent = `${updatedContent.slice(0, splitIndex).trim()}\n\n${p3Text}`;
            } else {
                updatedContent = `${updatedContent}\n\n${p3Text}`;
            }
            const updatedWords = countArticleWords(updatedContent);

            await Blog.findByIdAndUpdate(draft._id, {
                content: updatedContent,
                wordCount: updatedWords,
                validationError: 'Draft in progress: Step 3 of 4 completed.',
                updatedAt: new Date()
            });

            return res.status(200).json({
                success: true,
                step: 3,
                nextStep: 4,
                slug: draft.slug,
                wordCount: updatedWords,
                published: false,
                message: `Step 3/4 completed: Traps, FAQ, and references added. Total words: ${updatedWords}.`
            });
        }

        if (step === 4) {
            // STEP 4: Table of Contents, Internal Linking, Word Count Validation Gate & Publication
            if (!reqSlug) return res.status(400).json({ error: "Slug required for Step 4." });
            const draft = await Blog.findOne({ slug: reqSlug });
            if (!draft) return res.status(404).json({ error: `Draft not found for slug: ${reqSlug}` });
            if (draft.published) {
                return res.status(200).json({
                    success: true,
                    published: true,
                    complete: true,
                    id: draft._id.toString(),
                    blog: draft.slug,
                    title: draft.title,
                    wordCount: draft.wordCount,
                    message: "Article already published."
                });
            }

            let finalContent = draft.content;

            // Insert Table of Contents if missing
            if (!finalContent.includes('## Table of Contents')) {
                const tocMarkdown = `
## Table of Contents
- [1. What It Is and Why It Matters](#what-it-is-and-why-it-matters)
- [2. A Quick History](#a-quick-history)
- [3. The Core Ideas You Need to Know](#the-core-ideas-you-need-to-know)
- [4. How It Works: Frameworks and Models](#how-it-works-frameworks-and-models)
- [5. Step-by-Step Guide](#step-by-step-guide)
- [6. Comparison Table: Old Way vs New Way](#comparison-table-old-way-vs-new-way)
- [7. Real Examples and Case Studies](#real-examples-and-case-studies)
- [8. Common Mistakes (and How to Avoid Them)](#common-mistakes-and-how-to-avoid-them)
- [9. Tools and Workflows That Help](#tools-and-workflows-that-help)
- [10. Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
- [11. Key Takeaways](#key-takeaways)
- [12. Sources and Further Reading](#sources-and-further-reading)
`;
                if (finalContent.includes('## 1.')) {
                    finalContent = finalContent.replace('## 1.', `${tocMarkdown}\n\n## 1.`);
                } else {
                    finalContent = `${finalContent}\n\n${tocMarkdown}`;
                }
            }

            // Inject smart contextual links to Stiknex tools without self-linking
            finalContent = injectInternalLinks(finalContent, draft.slug);

            // Bounded Continuation if below 3,000 words
            let currentWords = countArticleWords(finalContent);
            if (currentWords < 3000) {
                console.log(`[BlogEngine] Step 4 expansion required: ${currentWords} words < 3000.`);
                const continuationPrompt = `
You are adding more useful, easy-to-read content to an in-depth guide on "${draft.trendKeyword || draft.title}".
The article is currently at ${currentWords} words and needs an in-depth expansion.

GENERATE AN EXTENDED DEEP EXPANSION SECTION (Target 900 to 1200 words):
## 7.1 More Real Scenarios
Walk through 2 concrete situations a reader might actually face: what went wrong, exactly what to check, and what the fix looked like.
## 7.2 Tricky Edge Cases
Cover the less obvious situations that trip people up, and the simple fix for each one.


WRITING STYLE RULES (apply to every section, always):
- Write for a smart but busy reader with NO expert background. Explain any technical term the moment you use it, in one simple clause.
- Avoid stiff, academic, or "corporate-speak" words (e.g. do NOT use words like "myriad", "leverage", "paradigm", "robust", "holistic", "furthermore", "utilize", "delve"). Use everyday words instead.
- Short paragraphs: 2-4 sentences each. Short sentences. One idea per paragraph.
- Use bullet lists for anything list-like; use a real Markdown table (header row, separator row \`---\`, data rows with \`|\`) wherever you compare 2+ things, list specs, or show steps vs outcomes - never describe a table in prose.
- Add at least one callout box per part using this exact syntax, each on its own line: \`> 💡 **Tip:** ...\` or \`> ⚠️ **Note:** ...\` or \`> ✅ **Takeaway:** ...\` - use these to highlight the single most useful sentence in a section.
- If the topic is technical/software-related, include at least one fenced code example using triple backticks with a language tag (e.g. \`\`\`javascript ... \`\`\`); otherwise skip code blocks entirely.
- Never write a filler sentence just to hit a word count. Every sentence must teach the reader something real.

RULES: Rich, highly descriptive paragraphs. DO NOT repeat existing paragraphs. Format in clean Markdown without backticks.
`;
                try {
                    const contRes = await callGeminiWithFallback(continuationPrompt, false, 2000, 12000);
                    const contText = contRes.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();
                    if (finalContent.includes('## 8.')) {
                        finalContent = finalContent.replace('## 8.', `${contText}\n\n## 8.`);
                    } else {
                        finalContent = `${finalContent}\n\n${contText}`;
                    }
                    currentWords = countArticleWords(finalContent);
                } catch (cErr) {
                    console.warn('[BlogEngine] Step 4 expansion error:', cErr.message);
                }
            }

            // Validate entire article
            const articleData = {
                title: draft.title,
                slug: draft.slug,
                excerpt: draft.excerpt,
                metaTitle: draft.metaTitle,
                metaDescription: draft.metaDescription,
                content: finalContent
            };
            const validation = validateBlogArticle(articleData);

            const isValid = validation.valid && validation.wordCount >= 3000;
            const validationStatus = isValid ? 'passed' : 'failed';
            const validationError = validation.errors.join('; ');

            const updatedBlog = await Blog.findByIdAndUpdate(
                draft._id,
                {
                    content: finalContent,
                    wordCount: validation.wordCount,
                    validationStatus,
                    validationError,
                    tableOfContents: validation.tableOfContents,
                    sources: validation.sources,
                    // Save as draft (published: false) for admin review via BlogManager
                    published: false,
                    updatedAt: new Date()
                },
                { returnDocument: 'after' }
            );

            return res.status(isValid ? 200 : 202).json({
                success: isValid,
                published: updatedBlog.published,
                step: 4,
                complete: true,
                id: updatedBlog._id.toString(),
                blog: updatedBlog.slug,
                title: updatedBlog.title,
                wordCount: updatedBlog.wordCount,
                validationStatus: updatedBlog.validationStatus,
                validationError: updatedBlog.validationError,
                tableOfContentsCount: updatedBlog.tableOfContents?.length || 0,
                sourcesCount: updatedBlog.sources?.length || 0,
                message: isPublished
                    ? `Article validated and published with ${updatedBlog.wordCount} verified words!`
                    : `Article saved as draft (${updatedBlog.wordCount} words). Validation notice: ${validationError}`
            });
        }

        // -----------------------------------------------------------------
        // ALL-IN-ONE MODE (For Cron, CLI Scripts & Local Test Runs)
        // -----------------------------------------------------------------

        const { keyword, trendScore, calendarEntry, sourceMode } = await selectNextBlogTopic(query, body);

        let wikiExtract = "";
        let wikiImageUrl = "";
        try {
            const wikiRes = await fetchJson(
                `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro&piprop=original|thumbnail&pithumbsize=1200&titles=${encodeURIComponent(keyword)}&format=json`,
                { timeoutMs: 2500 }
            );
            if (wikiRes?.query?.pages) {
                const pages = wikiRes.query.pages;
                const pageId = Object.keys(pages)[0];
                if (pageId !== '-1') {
                    const pageData = pages[pageId];
                    if (pageData.extract) wikiExtract = pageData.extract.replace(/<[^>]*>?/gm, '');
                    if (pageData.original?.source) wikiImageUrl = pageData.original.source;
                    else if (pageData.thumbnail?.source) wikiImageUrl = pageData.thumbnail.source;
                }
            }
        } catch (_) {}

        const promptPart1 = buildPart1Prompt(keyword, wikiExtract, calendarEntry);
        const promptPart2 = buildPart2Prompt(keyword, calendarEntry);
        const promptPart3 = buildPart3Prompt(keyword, calendarEntry);

        console.log(`[BlogEngine] Initiating parallel generation (${sourceMode}) for "${keyword}"...`);
        const startTime = Date.now();

        const p1Promise = callGeminiWithFallback(promptPart1, true, 1800, 13000);
        const p2Promise = callGeminiWithFallback(promptPart2, false, 1800, 13000);
        const p3Promise = callGeminiWithFallback(promptPart3, false, 1800, 13000);

        const [p1Res, p2Res, p3Res] = await Promise.all([p1Promise, p2Promise, p3Promise]);

        console.log(`[BlogEngine] Parallel parts completed in ${((Date.now() - startTime) / 1000).toFixed(2)}s`);

        let articleData = {
            title: calendarEntry?.h1 || calendarEntry?.seo_title || keyword,
            slug: calendarEntry?.slug || keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
            excerpt: `A clear, practical guide to ${keyword}, with steps you can use today.`,
            metaTitle: (calendarEntry?.seo_title || `${keyword} Masterclass | Stiknex`).slice(0, 60),
            metaDescription: `Comprehensive guide, practical frameworks, and strategies for ${keyword}.`,
            category: "Productivity",
            keywords: calendarEntry
                ? [calendarEntry.target_keyword, ...calendarEntry.supportingKeywords].join(', ')
                : `${keyword}, productivity, tools, stiknex`,
            content: p1Res.text
        };

        try {
            const parsed = JSON.parse(p1Res.text);
            Object.assign(articleData, parsed);
        } catch (_) {
            const titleMatch = p1Res.text.match(/^#\s+(.+)$/m);
            if (titleMatch) articleData.title = titleMatch[1].replace(/[*_#]/g, '').trim();
            const jsonMatch = p1Res.text.match(/\{[\s\S]*"title"[\s\S]*\}/);
            if (jsonMatch) {
                try { Object.assign(articleData, JSON.parse(jsonMatch[0])); } catch (__) {}
            }
        }

        let p1Content = articleData.content;
        if (!p1Content.startsWith('# ')) {
            p1Content = `# ${articleData.title}\n\n${p1Content}`;
        }
        const p2Content = p2Res.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();
        const p3Content = p3Res.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();

        const tocMarkdown = `
## Table of Contents
- [1. What It Is and Why It Matters](#what-it-is-and-why-it-matters)
- [2. A Quick History](#a-quick-history)
- [3. The Core Ideas You Need to Know](#the-core-ideas-you-need-to-know)
- [4. How It Works: Frameworks and Models](#how-it-works-frameworks-and-models)
- [5. Step-by-Step Guide](#step-by-step-guide)
- [6. Comparison Table: Old Way vs New Way](#comparison-table-old-way-vs-new-way)
- [7. Real Examples and Case Studies](#real-examples-and-case-studies)
- [8. Common Mistakes (and How to Avoid Them)](#common-mistakes-and-how-to-avoid-them)
- [9. Tools and Workflows That Help](#tools-and-workflows-that-help)
- [10. Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
- [11. Key Takeaways](#key-takeaways)
- [12. Sources and Further Reading](#sources-and-further-reading)
`;

        const cleanSlug = (calendarEntry?.slug || articleData.slug || keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '');
        let combinedContent = `${p1Content}\n\n${tocMarkdown}\n\n${p2Content}\n\n${p3Content}`;
        combinedContent = injectInternalLinks(combinedContent, cleanSlug);

        // Bounded Continuation if below 3,000 words (guarded by 11s execution budget)
        let currentWords = countArticleWords(combinedContent);
        let continuationAttempts = 0;
        const MAX_CONTINUATIONS = 2;

        while (currentWords < 3000 && continuationAttempts < MAX_CONTINUATIONS && (Date.now() - startTime) < 11000) {
            continuationAttempts++;
            console.log(`[BlogEngine] Article at ${currentWords} words (< 3000). Triggering continuation attempt ${continuationAttempts}...`);

            const continuationPrompt = `
You are adding more useful, easy-to-read content to an in-depth guide on "${keyword}".
The current article is at ${currentWords} words.

GENERATE AN EXTENDED DEEP EXPANSION SECTION (Target 900 to 1200 words):
## 7.1 More Real Scenarios
Walk through 2 concrete situations a reader might actually face: what went wrong, exactly what to check, and what the fix looked like.
## 7.2 Tricky Edge Cases
Cover the less obvious situations that trip people up, and the simple fix for each one.


WRITING STYLE RULES (apply to every section, always):
- Write for a smart but busy reader with NO expert background. Explain any technical term the moment you use it, in one simple clause.
- Avoid stiff, academic, or "corporate-speak" words (e.g. do NOT use words like "myriad", "leverage", "paradigm", "robust", "holistic", "furthermore", "utilize", "delve"). Use everyday words instead.
- Short paragraphs: 2-4 sentences each. Short sentences. One idea per paragraph.
- Use bullet lists for anything list-like; use a real Markdown table (header row, separator row \`---\`, data rows with \`|\`) wherever you compare 2+ things, list specs, or show steps vs outcomes - never describe a table in prose.
- Add at least one callout box per part using this exact syntax, each on its own line: \`> 💡 **Tip:** ...\` or \`> ⚠️ **Note:** ...\` or \`> ✅ **Takeaway:** ...\` - use these to highlight the single most useful sentence in a section.
- If the topic is technical/software-related, include at least one fenced code example using triple backticks with a language tag (e.g. \`\`\`javascript ... \`\`\`); otherwise skip code blocks entirely.
- Never write a filler sentence just to hit a word count. Every sentence must teach the reader something real.

RULES: Rich, highly descriptive paragraphs. DO NOT repeat existing paragraphs. Format in clean Markdown without backticks.
`;
            try {
                const continuationRes = await callGeminiWithFallback(continuationPrompt, false, 2000, 15000);
                const contText = continuationRes.text.replace(/^```markdown/gi, '').replace(/^```/g, '').trim();

                if (combinedContent.includes('## 8.')) {
                    combinedContent = combinedContent.replace('## 8.', `${contText}\n\n## 8.`);
                } else {
                    combinedContent = `${combinedContent}\n\n${contText}`;
                }
                currentWords = countArticleWords(combinedContent);
                console.log(`[BlogEngine] Continuation ${continuationAttempts} merged. New word count: ${currentWords}`);
            } catch (cErr) {
                console.warn(`[BlogEngine] Continuation attempt ${continuationAttempts} failed:`, cErr.message);
                break;
            }
        }

        let finalImageUrl = wikiImageUrl;
        if (!finalImageUrl || finalImageUrl.includes('.svg')) {
            const cleanPrompt = (articleData.imagePrompt || `${keyword} conceptual creative scene modern illustration`).replace(/["'\n\r]/g, ' ').slice(0, 180);
            const seed = Math.floor(Math.random() * 90000) + 10000;
            finalImageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=1200&height=630&nologo=true&model=flux&seed=${seed}`;
        }

        articleData.content = combinedContent;
        const validation = validateBlogArticle(articleData);

        const isPublished = validation.valid && validation.wordCount >= 3000;
        const validationStatus = isPublished ? 'passed' : 'failed';
        const validationError = validation.errors.join('; ');

        // Prevent overwriting existing published articles
        let targetSlug = cleanSlug;
        const existingPublished = await Blog.findOne({ slug: cleanSlug, published: true });
        if (existingPublished) {
            targetSlug = `${cleanSlug}-${Date.now().toString().slice(-4)}`;
        }

        const savedBlog = await Blog.findOneAndUpdate(
            { slug: targetSlug },
            {
                title: articleData.title,
                slug: cleanSlug,
                excerpt: articleData.excerpt,
                content: combinedContent,
                metaTitle: articleData.metaTitle || articleData.title,
                metaDescription: articleData.metaDescription || articleData.excerpt,
                category: articleData.category || "Productivity",
                keywords: articleData.keywords || `${keyword}, productivity, stiknex`,
                trendKeyword: keyword,
                trendScore: trendScore,
                sourceResearch: calendarEntry
                    ? "90-Day Content Calendar (SEO/AIO/GEO) + Gemini Analysis"
                    : (wikiExtract ? "Wikipedia + Gemini Analysis" : "Gemini Research"),
                imageUrl: finalImageUrl,
                imageAlt: articleData.title,
                imageSource: wikiImageUrl ? "Wikimedia Commons" : "Pollinations AI (Flux)",
                wordCount: validation.wordCount,
                validationStatus,
                validationError,
                tableOfContents: validation.tableOfContents,
                sources: validation.sources,
                published: false,
                updatedAt: new Date()
            },
            { upsert: true, returnDocument: 'after' }
        );

        const verifiedDoc = await Blog.findById(savedBlog._id).lean();
        if (!verifiedDoc) {
            throw new Error(`Failed to verify persisted blog in MongoDB with ID ${savedBlog._id}`);
        }

        return res.status(isPublished ? 200 : 202).json({
            success: isPublished,
            sourceMode,
            published: verifiedDoc.published,
            validationStatus: verifiedDoc.validationStatus,
            validationError: verifiedDoc.validationError,
            id: verifiedDoc._id.toString(),
            blog: verifiedDoc.slug,
            title: verifiedDoc.title,
            wordCount: verifiedDoc.wordCount,
            tableOfContentsCount: verifiedDoc.tableOfContents?.length || 0,
            sourcesCount: verifiedDoc.sources?.length || 0,
            imageUrl: finalImageUrl,
            message: isPublished
                ? `Article successfully generated and published with ${verifiedDoc.wordCount} verified words!`
                : `Article saved as draft (${verifiedDoc.wordCount} words). Validation failed: ${validationError}`
        });

    } catch (error) {
        console.error('Generate Blog Error:', error);
        return res.status(500).json({ error: error.message || 'Failed to generate blog.' });
    }
}
