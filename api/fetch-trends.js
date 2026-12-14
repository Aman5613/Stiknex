import connectToDatabase from './_utils/db.js';
import Trend from './_models/Trend.js';
import { verifyAdminToken } from './_utils/auth.js';
import redisClient from './_utils/redis.js';


const POSITIVE_KEYWORDS = [
    'sticky notes', 'notes', 'notebook', 'markdown', 'whiteboard',
    'excalidraw', 'productivity', 'todo', 'task', 'kanban',
    'journal', 'diary', 'offline app', 'pwa', 'drawing',
    'mindmap', 'planning', 'tools', 'calculator', 'workspace', 'study', 'focus',
    'word counter', 'character count', 'reading time', 'unit converter', 'qr code', 'password generator', 'color picker'
];
const NEGATIVE_KEYWORDS = [
    'movie', 'cricket', 'match', 'ipl', 'football', 'election',
    'murder', 'death', 'scandal', 'gossip', 'porn', 'sex',
    'nude', 'xxx', 'rape', 'kill', 'weather', 'stock', 'share price',
    'celebrity', 'actor', 'actress', 'music', 'song'
];

const INTENT_MAPPING = {
    Informational: ['how', 'what', 'why', 'ideas', 'meaning', 'tutorial', 'guide', 'best', 'top', 'tips', 'tricks'],
    Transactional: ['app', 'software', 'download', 'online', 'free', 'tool', 'maker', 'generator', 'template'],
    Navigational: ['stiknex', 'login', 'signup', 'dashboard']
};

function parseTraffic(trafficStr) {
    if (!trafficStr) return 0;
    let num = parseFloat(trafficStr.replace(/[^0-9.]/g, ''));
    if (trafficStr.toLowerCase().includes('k')) num *= 1000;
    if (trafficStr.toLowerCase().includes('m')) num *= 1000000;
    return num;
}

function processRelevanceEngine(keyword, trafficStr) {
    const lower = keyword.toLowerCase();

    // 1. Filter Irrelevant
    for (let term of NEGATIVE_KEYWORDS) {
        if (lower.includes(term)) return { status: 'ignored' };
    }

    // 2. Base Relevance Score
    let relevanceScore = 0;
    for (let term of POSITIVE_KEYWORDS) {
        if (lower.includes(term)) {
            relevanceScore += (term === 'sticky notes' || term === 'whiteboard' || term === 'productivity') ? 40 : 20;
        }
    }

    let status = 'pending';
    if (relevanceScore > 0) {
        status = 'relevant';
    } else {
        status = 'ignored'; // Reject irrelevant
    }

    // 3. Search Intent
    let searchIntent = 'Unknown';
    for (let intent in INTENT_MAPPING) {
        if (INTENT_MAPPING[intent].some(term => lower.includes(term))) {
            searchIntent = intent;
            break;
        }
    }

    // 4. Suggestion Type
    let suggestionType = 'None';
    if (status !== 'ignored') {
        if (searchIntent === 'Informational') suggestionType = 'Blog';
        else if (searchIntent === 'Transactional') {
            if (lower.includes('tool') || lower.includes('generator')) suggestionType = 'Tool Page';
            else suggestionType = 'Existing Content';
        } else {
            suggestionType = 'Blog';
        }
    }

    // 5. Trend Score
    const numericTraffic = parseTraffic(trafficStr);
    let trendScore = 0;
    if (numericTraffic > 0) {
        trendScore = Math.min(100, Math.round((Math.log10(numericTraffic) / 6) * 100));
    }

    return { status, relevanceScore, searchIntent, suggestionType, numericTraffic, trendScore };
}

async function fetchRssFeed(geo) {
    const url = `https://trends.google.com/trending/rss?geo=${geo}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.statusText}`);
    const xml = await response.text();

    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null) {
        const itemContent = match[1];

        const titleMatch = itemContent.match(/<title>([\s\S]*?)<\/title>/);
        const trafficMatch = itemContent.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/);
        const linkMatch = itemContent.match(/<ht:news_item_url>([\s\S]*?)<\/ht:news_item_url>/);

        if (titleMatch) {
            items.push({
                query: titleMatch[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim(),
                traffic: trafficMatch ? trafficMatch[1].trim() : "10K+",
                url: linkMatch ? linkMatch[1].trim() : ""
            });
        }
    }
    return items;
}

export default async function handler(req, res) {
    try {
        const authHeader = req.headers.authorization;
        const isCron = req.headers['x-vercel-cron'] === '1' ||
                       req.headers['user-agent']?.includes('vercel-cron') ||
                       (process.env.CRON_SECRET && authHeader === `Bearer ${process.env.CRON_SECRET}`);

        let isAuth = false;
        if (isCron) {
            isAuth = true;
        } else {
            const auth = verifyAdminToken(req);
            isAuth = auth.valid;
        }

        if (!isAuth) {
            return res.status(401).json({ success: false, message: 'Unauthorized fetch trigger' });
        }

        await connectToDatabase();

        // High-priority Geos fetched in parallel to guarantee execution well within Vercel's 15s limit
        const geos = ['US', 'IN', 'GB', 'CA', 'AU', 'DE', 'FR', 'SG'];

        let addedCount = 0;
        let totalProcessed = 0;
        let ignoredCount = 0;
        let errorGeos = [];

        const geoResults = await Promise.allSettled(
            geos.map(geo => fetchRssFeed(geo).then(trends => ({ geo, trends })))
        );

        for (const resItem of geoResults) {
            if (resItem.status === 'rejected') {
                errorGeos.push(resItem.reason?.message || 'unknown');
                continue;
            }

            const { geo, trends } = resItem.value;
            for (const search of trends) {
                totalProcessed++;
                const engineResult = processRelevanceEngine(search.query, search.traffic);

                if (engineResult.status === 'ignored') {
                    ignoredCount++;
                    continue;
                }

                try {
                    const result = await Trend.updateOne(
                        { keyword: search.query },
                        {
                            $setOnInsert: {
                                keyword: search.query,
                                traffic: search.traffic,
                                numericTraffic: engineResult.numericTraffic,
                                url: search.url,
                                date: new Date(),
                                status: engineResult.status,
                                trendScore: engineResult.trendScore,
                                relevanceScore: engineResult.relevanceScore,
                                searchIntent: engineResult.searchIntent,
                                suggestionType: engineResult.suggestionType
                            }
                        },
                        { upsert: true }
                    );
                    if (result.upsertedCount > 0 || (result.upserted && result.upserted.length > 0) || result.upsertedId) {
                        addedCount++;
                    }
                } catch (dbErr) {
                    // Ignore duplicate key errors during parallel race conditions
                }
            }
        }

        // ActiveSeoKeyword writes removed (PageSEO no longer fetches /api/dashboard-trends keywords)

        // Clear Redis SEO cache so next page load picks up fresh keywords
        try {
            if (redisClient && redisClient.del) {
                await redisClient.del('seo_meta_tags_html');
                await redisClient.del('seo_opportunities_all');
            }
        } catch (e) {}

        const responseJson = {
            success: true,
            metrics: {
                totalTrendsFetched: totalProcessed,
                ignoredCount: ignoredCount,
                newlyAddedToDB: addedCount,
                geosProcessed: geos.length - errorGeos.length,
                failedGeos: errorGeos
            },
            message: `Fetched ${totalProcessed} global trends. Ignored ${ignoredCount}. Added ${addedCount} new SEO keywords to DB.`
        };

        res.status(200).json(responseJson);

    } catch (error) {
        console.error('Critical Error fetching trends:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}
