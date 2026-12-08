import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

// A tiny fake client build.
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'mot-dist-'));
fs.mkdirSync(path.join(dist, 'assets'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>Mini Online Test</title>');
fs.writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), `console.log("${'x'.repeat(2000)}");`);
fs.writeFileSync(path.join(dist, 'favicon.svg'), '<svg/>');
afterAll(() => fs.rmSync(dist, { recursive: true, force: true }));

const app = createApp({ clientDistDir: dist });

describe('serving the built client', () => {
  it('serves index.html at / without caching', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Mini Online Test</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it.each(['/results/123', '/admin/questions/abc/edit', '/history'])(
    'returns index.html for the client route %s (refresh works)',
    async (url) => {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
    },
  );

  it('caches hashed assets for a year and compresses them', async () => {
    const res = await request(app).get('/assets/app-abc123.js').set('Accept-Encoding', 'gzip');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toMatch(/max-age=31536000.*immutable/);
    expect(res.headers['content-encoding']).toBe('gzip');
  });

  it('returns a real 404 for a missing asset (not index.html)', async () => {
    const res = await request(app).get('/assets/missing.js');
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('<title>');
  });

  it('serves other static files', async () => {
    expect((await request(app).get('/favicon.svg')).status).toBe(200);
  });

  it('keeps JSON 404s for unknown API routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('still serves the API', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
  });

  it('refuses to start without a client build', () => {
    expect(() => createApp({ clientDistDir: path.join(dist, 'nope') })).toThrow(
      /Client build not found/,
    );
  });
});
