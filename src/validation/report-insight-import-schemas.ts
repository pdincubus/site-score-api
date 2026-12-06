import { z } from 'zod';
import { pageSpeedStrategySchema } from './report-insights-schema.js';
import { publicHttpUrlSchema } from './url-schemas.js';

const reportInsightImportSchema = z.object({
    source: z.literal('PAGESPEED'),
    url: publicHttpUrlSchema.refine((value) => {
        if (!URL.canParse(value)) {
            return false;
        }

        const { username, password, hostname, port } = new URL(value);
        // Restrict outbound previews without invalidating existing project URLs.
        return !username && !password && !port && !hostname.startsWith('[') &&
            !/(^|\.)(localhost|local)\.$/i.test(hostname) &&
            !/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(hostname);
    }, 'Use a public website URL without credentials, IPv6 literals or non-standard ports'),
    strategy: pageSpeedStrategySchema
}).strict();

export { reportInsightImportSchema };
