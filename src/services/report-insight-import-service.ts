import type { PageSpeedStrategy, ReportInsights } from '../types/report-insights.js';
import { fetchPageSpeedInsights } from './pagespeed-client.js';

type ImportReportInsightsInput = {
    source: 'PAGESPEED';
    url: string;
    strategy: PageSpeedStrategy;
};

type ImportCacheEntry = {
    expiresAt: number;
    insights: ReportInsights;
};

const importCache = new Map<string, ImportCacheEntry>();
const pending = new Map<string, Promise<ReportInsights>>();
const cacheLimit = 100;
const cacheTtlMs = 10 * 60 * 1000;

function getCacheKey(input: ImportReportInsightsInput): string {
    return `${input.source}:${input.strategy}:${input.url}`;
}

function clearPageSpeedImportCache() {
    importCache.clear();
}

async function importReportInsights(input: ImportReportInsightsInput): Promise<ReportInsights> {
    const now = Date.now();
    const cacheKey = getCacheKey(input);
    const cached = importCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
        return cached.insights;
    }

    const running = pending.get(cacheKey);
    if (running) {
        return running;
    }

    const request = fetchPageSpeedInsights({ url: input.url, strategy: input.strategy });
    pending.set(cacheKey, request);

    try {
        const insights = await request;
        const completedAt = Date.now();

        for (const [key, entry] of importCache) {
            if (entry.expiresAt <= completedAt || importCache.size >= cacheLimit) {
                importCache.delete(key);
            }
        }

        importCache.set(cacheKey, { expiresAt: completedAt + cacheTtlMs, insights });
        return insights;
    } finally {
        pending.delete(cacheKey);
    }
}

export { clearPageSpeedImportCache, importReportInsights };
