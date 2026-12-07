import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import type { Request, RequestHandler } from 'express';

type RateLimitEntry = {
    count: number;
    resetAt: number;
};

type RateLimitOptions = {
    windowMs: number;
    max: number;
    maxKeys?: number;
    message?: string;
    getKey?: (req: Request) => string;
    now?: () => number;
};

function networkKey(req: Request) {
    const address = req.ip || req.socket.remoteAddress || '';
    if (!isIP(address)) return 'unknown';

    // Drop the local interface zone before grouping IPv6 addresses by /64.
    const literal = address.split('%', 1)[0];
    // ipaddr.js 2 treats ::192.0.2.1 as mapped IPv4. Spell out the first zero
    // to keep it in the same IPv6 network as ::c000:201 and preserve ::ffff: mapping.
    const compatible = literal.startsWith('::') && isIP(literal.slice(2)) === 4;
    const ip = ipaddr.process(compatible ? '0' + literal : literal);
    return ip.kind() === 'ipv6' ? 'v6:' + ip.toByteArray().slice(0, 8).join('.') : ip.toString();
}

function createRateLimit(options: RateLimitOptions): RequestHandler {
    const hits = new Map<string, RateLimitEntry>();
    const maxKeys = options.maxKeys ?? 10_000;
    const message = options.message || 'Too many requests';
    const now = options.now || Date.now;
    const getKey = options.getKey || networkKey;

    return function rateLimit(req, res, next) {
        const currentTime = now();
        const key = getKey(req);
        // Fixed windows expire in insertion order. Never evict an active bucket
        // to accommodate a new key, which would let churn reset existing limits.
        for (const [storedKey, storedEntry] of hits) {
            if (storedEntry.resetAt > currentTime) {
                break;
            }
            hits.delete(storedKey);
        }

        const currentEntry = hits.get(key);
        const entry = currentEntry ?? { count: 0, resetAt: currentTime + options.windowMs };
        const atCapacity = !currentEntry && hits.size >= maxKeys;

        if (key.length > 128 || atCapacity || entry.count >= options.max) {
            const resetAt = atCapacity ? hits.values().next().value?.resetAt ?? entry.resetAt : entry.resetAt;
            const retryAfterSeconds = Math.ceil((resetAt - currentTime) / 1000);

            res.setHeader('RateLimit-Limit', String(options.max));
            res.setHeader('RateLimit-Remaining', '0');
            res.setHeader('RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
            res.setHeader('Retry-After', String(retryAfterSeconds));
            res.status(429).json({
                error: message
            });
            return;
        }

        entry.count += 1;
        hits.set(key, entry);

        res.setHeader('RateLimit-Limit', String(options.max));
        res.setHeader('RateLimit-Remaining', String(Math.max(options.max - entry.count, 0)));
        res.setHeader('RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

        next();
    };
}

export { createRateLimit };
