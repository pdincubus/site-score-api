import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { reportInsightImportSchema } from '../validation/report-insight-import-schemas.js';
import { normalisePageSpeedResponse } from './pagespeed-normaliser.js';
import { clearPageSpeedImportCache, importReportInsights } from './report-insight-import-service.js';

const input = { url: 'https://example.org/', source: 'PAGESPEED', strategy: 'mobile' } as const;
const mode = env.nodeEnv;

afterEach(() => {
    env.nodeEnv = mode;
    vi.unstubAllGlobals();
    clearPageSpeedImportCache();
});

it.each(['production', 'staging', 'development'])('blocks uninvited registration in %s', async (name) => {
    env.nodeEnv = name;
    await request(app).post('/auth/register').send({}).expect(403);
});

it.each(['https://user:secret@example.org/', 'http://[::ffff:127.0.0.1]/', 'http://[fd00::2]/',
    'http://[fe80::1]/', 'http://100.64.0.1/', 'http://example.org:9000/'])('rejects unsafe previews %s', (url) => {
    expect(reportInsightImportSchema.safeParse({ ...input, url }).success).toBe(false);
});

it('rejects runtime failures and empty Lighthouse results even with HTTP success', () => {
    for (const lighthouseResult of [{}, { runtimeError: { code: 'FAILED' }, categories: { seo: { score: 1 } } }]) {
        expect(() => normalisePageSpeedResponse({ lighthouseResult }, {
            strategy: 'mobile', testedUrl: input.url, fetchedAt: new Date()
        })).toThrow('unusable');
    }
});

it('shares a pending preview and allows a retry after failure', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 }))
        .mockResolvedValue(Response.json({ lighthouseResult: { categories: { seo: { score: 1 } } } }));
    vi.stubGlobal('fetch', fetch);
    const results = await Promise.allSettled([importReportInsights(input), importReportInsights(input)]);
    expect(results.map(result => result.status)).toEqual(['rejected', 'rejected']);
    expect((await importReportInsights(input)).scores.seo).toEqual(100);
    await importReportInsights(input);
    expect(fetch).toHaveBeenCalledTimes(2);
});

it('normalises local suffixes before submitting to Google', () => {
    for (const url of ['https://localhost./', 'https://box.local./']) {
        expect(reportInsightImportSchema.safeParse({ ...input, url }).success).toBe(false);
    }
});

it('discards misleading negative display values', () => {
    const result = normalisePageSpeedResponse({
        lighthouseResult: { audits: { 'total-byte-weight': { numericValue: -1, displayValue: '-1 bytes' } } }
    }, { strategy: 'mobile', testedUrl: input.url, fetchedAt: new Date() });
    expect(result.metrics.pageWeight).toMatchObject({ value: null, displayValue: null });
});
