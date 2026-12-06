import { Pool } from 'pg';
import { env } from '../../config/env.js';
import { describe, expect, it, vi } from 'vitest';
import { assertDestructiveSeedAllowed, runSeed } from './run-seed.js';

describe('assertDestructiveSeedAllowed', () => {
    it('allows local development seeds without an override URL', () => {
        expect(() => assertDestructiveSeedAllowed({
            nodeEnv: 'development',
            connectionString: 'postgresql://localhost:5432/site_score_api',
            seedDatabaseUrl: '',
            allowDestructiveSeed: false
        })).not.toThrow();
    });

    it('blocks production seeds without explicit approval', () => {
        expect(() => assertDestructiveSeedAllowed({
            nodeEnv: 'production',
            connectionString: 'postgresql://localhost:5432/site_score_api',
            seedDatabaseUrl: '',
            allowDestructiveSeed: false
        })).toThrow('Destructive seed blocked');
    });

    it('blocks development seeds when DATABASE_URL points at a remote database', () => {
        expect(() => assertDestructiveSeedAllowed({
            nodeEnv: 'development',
            connectionString: 'postgresql://db.example.com/site_score_api',
            seedDatabaseUrl: '',
            allowDestructiveSeed: false
        })).toThrow('Destructive seed blocked');
    });

    it('blocks override database seeds without explicit approval', () => {
        expect(() => assertDestructiveSeedAllowed({
            nodeEnv: 'development',
            connectionString: 'postgresql://example.com/site_score_api',
            seedDatabaseUrl: 'postgresql://example.com/site_score_api',
            allowDestructiveSeed: false
        })).toThrow('Destructive seed blocked');
    });

    it('allows destructive seeds with explicit approval', () => {
        expect(() => assertDestructiveSeedAllowed({
            nodeEnv: 'production',
            connectionString: 'postgresql://example.com/site_score_api',
            seedDatabaseUrl: 'postgresql://example.com/site_score_api',
            allowDestructiveSeed: true
        })).not.toThrow();
    });
});

it('refuses a missing password before connecting even for test data', async () => {
    const original = { ...env };
    env.seedDatabaseUrl = '';
    env.databaseTestUrl = 'postgresql://localhost:5432/unused';
    env.seedUserPassword = '';
    const pool = new Pool({ connectionString: 'postgresql://127.0.0.1:1/unused' });
    const query = vi.spyOn(pool, 'query').mockRejectedValue(new Error('Unexpected query'));
    try {
        await expect(runSeed(pool, 'test')).rejects.toThrow('SEED_USER_PASSWORD');
        expect(query).not.toHaveBeenCalled();
    } finally {
        query.mockRestore();
        Object.assign(env, original);
        await pool.end();
    }
});
