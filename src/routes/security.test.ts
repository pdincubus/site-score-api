import bcrypt from 'bcrypt';
import request from 'supertest';
import { inspect } from 'node:util';
import { afterEach, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { getSessionCookieOptions } from '../config/cookies.js';
import { clearTables } from '../test/test-db.js';
import { loginUser, registerUser } from '../test/test-helpers.js';

const local = 'http://localhost:5173';
const production = 'https://site-score.crayonsandco.de';
const original = { ...env };

afterEach(() => {
    Object.assign(env, original);
    vi.restoreAllMocks();
});

it('only grants production credentials to the exact UI origin', async () => {
    env.nodeEnv = 'production';
    env.isProduction = true;
    expect(getSessionCookieOptions()).toMatchObject({ sameSite: 'lax', secure: true, httpOnly: true });
    for (const origin of [local, 'null', production + '.example.org']) {
        for (const call of [request(app).options('/auth/logout'), request(app).post('/auth/logout')]) {
            const response = await call.set('Origin', origin);
            expect(response.status).toBe(403);
            expect(response.headers['access-control-allow-origin']).toBeUndefined();
            expect(response.headers['set-cookie']).toBeUndefined();
        }
    }
    await request(app).options('/auth/logout').set('Origin', production)
        .expect('Access-Control-Allow-Origin', production).expect('Access-Control-Allow-Credentials', 'true').expect(204);
    await request(app).post('/auth/logout').set('Origin', production).expect(204);
    await request(app).get('/').expect(200);
    env.nodeEnv = 'development';
    env.isProduction = false;
    await request(app).options('/auth/logout').set('Origin', local).expect('Access-Control-Allow-Origin', local).expect(204);
});

it('keeps malformed bodies and request parameters out of diagnostics', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const logs = vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await request(app).post('/auth/login').type('json').send('{"password":"private-marker",');
    await request(app).get('/projects/private-marker?token=private-marker');
    expect(inspect([errors.mock.calls, logs.mock.calls], { depth: 8 })).not.toContain('private-marker');
    expect(response.status).toBe(400);
    expect(response.text).not.toContain('private-marker');
    await request(app).post('/auth/login').send({ payload: 'x'.repeat(102401) }).expect(413);
});

it('does one cost-matched comparison on both invalid login paths and never accepts the dummy password', async () => {
    await clearTables();
    await registerUser({ name: 'Example', email: 'known@example.org' });
    const compare = vi.spyOn(bcrypt, 'compare');
    for (const email of ['known@example.org', 'absent@example.org', 'other@example.org']) {
        const response = await loginUser({ email, password: 'dummy-password' });
        expect(response.status).toBe(401);
        expect(response.body).toEqual({ error: 'Invalid email or password' });
        expect(response.headers['set-cookie']).toBeUndefined();
        expect(compare).toHaveBeenCalledTimes(1);
        expect(bcrypt.getRounds(compare.mock.calls[0][1])).toBe(12);
        compare.mockClear();
    }
    expect((await loginUser({ email: 'known@example.org' })).status).toBe(200);
});
