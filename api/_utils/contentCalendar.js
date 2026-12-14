import fs from 'fs';
import path from 'path';
import { seoConfig } from './seoConfig.js';

const CALENDAR_FILENAME = '90_day_content_calendar.csv';

// Two days per week (Tuesday = 2, Friday = 5 in UTC) reserved for calendar-driven SEO/AIO/GEO posts;
// the remaining 5 days continue using Google Trends / Evergreen topics as before.
export const CALENDAR_WEEKDAYS_UTC = [2, 5];

/**
 * Parses an RFC-4180 CSV string into an array of objects keyed by header names.
 */
export function parseCsv(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const ch = csvText[i];
        const next = csvText[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                currentField += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                currentField += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;
            } else if (ch === ',') {
                currentRow.push(currentField.trim());
                currentField = '';
            } else if (ch === '\r' && next === '\n') {
                currentRow.push(currentField.trim());
                rows.push(currentRow);
                currentRow = [];
                currentField = '';
                i++;
            } else if (ch === '\n' || ch === '\r') {
                currentRow.push(currentField.trim());
                rows.push(currentRow);
                currentRow = [];
                currentField = '';
            } else {
                currentField += ch;
            }
        }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
    }

    if (rows.length < 2) return [];
    const headers = rows[0].map(h => h.trim());

    return rows
        .slice(1)
        .filter(r => r.some(cell => cell.length > 0))
        .map(r => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = (r[idx] || '').trim();
            });
            return obj;
        });
}

/**
 * Extracts a clean blog slug from the CSV's `suggested_url` column.
 * Handles values like "/blog/my-slug" or "/privacy (page) + /blog/my-slug".
 */
export function extractBlogSlug(suggestedUrl = '', fallbackTitle = '') {
    const blogMatch = suggestedUrl.match(/\/blog\/([a-z0-9-]+)/i);
    if (blogMatch && blogMatch[1]) {
        return blogMatch[1].toLowerCase().replace(/^-|-$/g, '');
    }
    return fallbackTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

/**
 * Extracts valid Stiknex internal routes from semicolon/comma-separated tool/link fields,
 * filtering out "(proposed)" or non-existent routes so blogValidator never rejects them.
 */
export function extractValidInternalRoutes(rawField = '') {
    if (!rawField) return [];
    const validRoutes = new Set(Object.keys(seoConfig));
    const matches = rawField.match(/\/[a-z0-9-]+/gi) || [];
    const results = [];

    for (const route of matches) {
        const clean = route.toLowerCase();
        // Skip routes marked as "(proposed)" right next to them
        const proposedPattern = new RegExp(`${clean.replace('/', '\\/')}\\s*\\(proposed\\)`, 'i');
        if (proposedPattern.test(rawField)) continue;

        if (validRoutes.has(clean) || clean === '/blog') {
            if (!results.includes(clean)) results.push(clean);
        }
    }
    return results;
}

/**
 * Checks whether a calendar row's prerequisite blocks automatic generation
 * (e.g. a proposed tool that does not exist in seoConfig yet, or an explicit skip notice).
 */
function hasUnmetPrerequisite(row) {
    const prereq = (row.prerequisite || '').toLowerCase();
    const related = (row.related_tool || '').toLowerCase();

    if (prereq.includes('skip if not feasible') || prereq.includes('requires opt-in analytics')) {
        return true;
    }

    if (related.includes('(proposed)') || prereq.includes('must exist first')) {
        const validRoutes = new Set(Object.keys(seoConfig));
        const toolRoutes = (row.related_tool || '').match(/\/[a-z0-9-]+/gi) || [];
        const hasAnyLiveTool = toolRoutes.some(r => validRoutes.has(r.toLowerCase()));
        if (!hasAnyLiveTool) return true;
    }

    return false;
}

/**
 * Loads and normalizes all rows from 90_day_content_calendar.csv.
 */
export function loadContentCalendar() {
    const candidatePaths = [
        path.join(process.cwd(), CALENDAR_FILENAME),
        path.resolve(CALENDAR_FILENAME)
    ];

    let csvText = '';
    for (const p of candidatePaths) {
        try {
            if (fs.existsSync(p)) {
                csvText = fs.readFileSync(p, 'utf8');
                break;
            }
        } catch (_) {
            // Try next path
        }
    }

    if (!csvText) return [];

    return parseCsv(csvText).map(row => {
        const slug = extractBlogSlug(row.suggested_url, row.h1 || row.seo_title || row.target_keyword);
        const faqs = (row.faqs || '')
            .split('|')
            .map(q => q.trim())
            .filter(Boolean);
        const supportingKeywords = (row.supporting_keywords || '')
            .split(';')
            .map(k => k.trim())
            .filter(Boolean);
        const validRoutes = Array.from(new Set([
            ...extractValidInternalRoutes(row.related_tool),
            ...extractValidInternalRoutes(row.internal_links)
        ]));

        return {
            ...row,
            weekNum: parseInt(row.week, 10) || 999,
            slug,
            faqs,
            supportingKeywords,
            validRoutes,
            unmetPrerequisite: hasUnmetPrerequisite(row)
        };
    });
}

/**
 * Determines whether the current run should generate from 90_day_content_calendar.csv
 * instead of Google Trends.
 * - Explicit `?source=calendar` or `?source=trend` overrides schedule.
 * - Otherwise runs 2 days/week (Tuesday & Friday UTC).
 */
export function shouldUseContentCalendar({ query = {}, body = {}, now = new Date() } = {}) {
    const explicitSource = String(query.source || body.source || '').trim().toLowerCase();
    if (explicitSource === 'calendar') return true;
    if (explicitSource === 'trend') return false;

    const utcDay = now.getUTCDay();
    return CALENDAR_WEEKDAYS_UTC.includes(utcDay);
}

/**
 * Selects the next eligible, unpublished topic from 90_day_content_calendar.csv.
 */
export function pickNextCalendarTopic(publishedBlogs = []) {
    const entries = loadContentCalendar();
    if (entries.length === 0) return null;

    const usedSlugs = new Set(
        publishedBlogs.map(b => (b.slug || '').toLowerCase().trim()).filter(Boolean)
    );
    const usedKeywords = new Set(
        publishedBlogs.map(b => (b.trendKeyword || '').toLowerCase().trim()).filter(Boolean)
    );
    const usedTitles = new Set(
        publishedBlogs.map(b => (b.title || '').toLowerCase().trim()).filter(Boolean)
    );

    const eligible = entries
        .filter(entry => {
            if (entry.unmetPrerequisite) return false;
            if (!entry.target_keyword || !entry.slug) return false;
            if (usedSlugs.has(entry.slug.toLowerCase())) return false;
            if (usedKeywords.has(entry.target_keyword.toLowerCase())) return false;
            if (entry.h1 && usedTitles.has(entry.h1.toLowerCase())) return false;
            if (entry.seo_title && usedTitles.has(entry.seo_title.toLowerCase())) return false;
            return true;
        })
        .sort((a, b) => a.weekNum - b.weekNum);

    return eligible[0] || null;
}

/**
 * Looks up a calendar entry by slug or target keyword (used by step 2 & step 3).
 */
export function findCalendarEntry(slug = '', keyword = '') {
    const entries = loadContentCalendar();
    const cleanSlug = slug.toLowerCase().trim();
    const cleanKw = keyword.toLowerCase().trim();

    return entries.find(e =>
        (cleanSlug && e.slug.toLowerCase() === cleanSlug) ||
        (cleanKw && e.target_keyword.toLowerCase() === cleanKw)
    ) || null;
}

/**
 * Builds SEO + AIO + GEO + GIO optimized prompt instructions for a calendar entry.
 */
export function buildCalendarPromptContext(entry) {
    if (!entry) return null;

    const routesText = entry.validRoutes.length > 0
        ? entry.validRoutes.join(', ')
        : '/tools, /blog';

    const faqListText = entry.faqs.length > 0
        ? entry.faqs.map((q, idx) => `${idx + 1}. ${q}`).join('\n')
        : 'Provide 4-5 concise, high-intent reader questions as H3 headings.';

    return {
        part1Guidance: `
CONTENT CALENDAR SEO / AIO / GEO / GIO BRIEF (Week ${entry.week}):
- Primary Target Keyword: "${entry.target_keyword}"
- Supporting Keywords: ${entry.supportingKeywords.join(', ') || 'None'}
- Search Intent: ${entry.search_intent || 'Informational'}
- Required H1 Title: "${entry.h1 || entry.seo_title}"
- Required SEO Meta Title (<= 60 chars): "${(entry.seo_title || entry.h1).slice(0, 60)}"
- Required Canonical Slug: "${entry.slug}"
- Planned Section Outline: ${entry.h2_h3_structure || 'Follow the 12-section masterclass flow'}
- Unique Information Advantage (E-E-A-T): ${entry.unique_information_competitors_lack || 'Concrete worked examples and verified facts'}
- Why This Page Deserves to Rank: ${entry.why_it_deserves_to_rank || 'Clear, honest, verifiable guidance'}
- Valid Stiknex Internal Routes to Link Naturally: ${routesText} (ONLY link to these valid routes or /blog; NEVER invent unverified /routes)

AIO / GEO / GIO OPTIMIZATION RULES FOR PART 1:
1. Directly under "## 1. What It Is and Why It Matters", start with a crisp **Quick Answer** paragraph (45-65 words) that directly and factually answers "${entry.target_keyword}" in plain words, so AI Overviews (AIO), ChatGPT, Perplexity, and Gemini can extract and cite it verbatim.
2. Incorporate "${entry.target_keyword}" and supporting keywords naturally without keyword stuffing.
3. Preserve honest, verifiable claims—never fabricate statistics, rates, or unverified tool features.`,

        part2Guidance: `
CONTENT CALENDAR SEO / AIO / GEO / GIO BRIEF (PART 2):
- Primary Keyword: "${entry.target_keyword}"
- Planned Structure Guidance: ${entry.h2_h3_structure || 'How it works, step-by-step guide, comparison table, case studies'}
- Unique Angle to Deliver: ${entry.unique_information_competitors_lack || 'Include worked examples, formulas, or honest trade-offs'}
- Valid Stiknex Internal Routes to Link Naturally: ${routesText}

AIO / GEO / GIO OPTIMIZATION RULES FOR PART 2:
1. Include concrete worked examples, exact formulas, or step-by-step procedures with clear subheadings (### H3).
2. In "## 6. Comparison Table: Old Way vs New Way", build a clean, easy-to-scan Markdown table (real pipe-table syntax, header row + separator row) comparing approaches, edge cases, and honest limitations (including Stiknex's own limits where relevant).
3. Use quotable, entity-rich statements (named standards, tools, formulas, and clear definitions) that generative engines can cite accurately, written in plain sentences a non-expert can follow.`,

        part3Guidance: `
CONTENT CALENDAR SEO / AIO / GEO / GIO BRIEF (PART 3):
- Primary Keyword: "${entry.target_keyword}"
- Valid Stiknex Internal Routes to Link Naturally: ${routesText}
- MANDATORY FAQ QUESTIONS (include EVERY question below as an exact \`### Question?\` H3 heading under \`## 10. Frequently Asked Questions (FAQ)\` so FAQPage JSON-LD schema matches):
${faqListText}

AIO / GEO / GIO OPTIMIZATION RULES FOR PART 3:
1. For each \`### Question?\` in Section 10, start with a clear, self-contained 1-2 sentence direct answer in plain words (ideal for Google AI Overviews & voice/AI citations), followed by supporting detail.
2. In Section 12 ("Sources and Further Reading"), cite 3-5 real, verifiable external URLs (Wikipedia, NIST, official documentation, or academic sources—never placeholder domains).`
    };
}
