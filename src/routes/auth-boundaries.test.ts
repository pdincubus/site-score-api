import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { app } from '../app.js';
import { createRateLimit } from '../middleware/rate-limit.js';

it('counts only JSON login attempts towards the sign-in allowance', async () => {
    await request(app).get('/auth/login').expect(404).expect(res => {
        expect(res.headers['ratelimit-remaining']).toBeUndefined();
    });
    await request(app).post('/auth/login/extra').send({}).expect(404).expect(res => {
        expect(res.headers['ratelimit-remaining']).toBeUndefined();
    });
    await request(app).post('/auth/login').type('form').send('example=value').expect(res => {
        expect(res.headers['ratelimit-remaining']).toBeUndefined();
    });
    await request(app).post('/auth/register').send({}).expect(400);
    await request(app).post('/auth/login').send({}).expect(400).expect('RateLimit-Remaining', '999');
});

it('shares one IPv6 network budget and recognises mapped IPv4', async () => {
    const local = express();
    local.set('trust proxy', 1);
    local.use(createRateLimit({ windowMs: 60_000, max: 1 }));
    local.use((_req, res) => res.sendStatus(200));
    const hit = (address: string) => request(local).get('/').set('X-Forwarded-For', address);
    await hit('2001:db8:beef:2::1').expect(200);
    await hit('2001:0db8:beef:0002:ffff:ffff:ffff:ffff').expect(429);
    await hit('2001:db8:beef:3::1').expect(200);
    await hit('::ffff:192.0.2.1').expect(200);
    await hit('192.0.2.1').expect(429);
    await hit('192.0.2.2').expect(200);
    await hit('::192.0.2.1').expect(200);
    await hit('::c000:201').expect(429);
    await hit('64:ff9b::192.0.2.1').expect(200);
    await hit('64:ff9b::c000:202').expect(429);
    await hit('fe80::1%en-0').expect(200);
    await hit('fe80::2').expect(429);
});
