import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';

/**
 * Serves the built React app from the same origin as the API.
 *
 * - /assets/* have content hashes in their names, so they can be cached for a
 *   year; a missing asset is a real 404 (not index.html, which would break JS).
 * - index.html is never cached, so a new deploy is picked up immediately.
 * - Any other non-API GET returns index.html so client-side routes like
 *   /results/123 work on refresh.
 */
export function serveClient(app: Express, distDir: string): void {
  const indexHtml = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`Client build not found at ${indexHtml}. Run "npm run build" first.`);
  }

  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y', index: false }),
    (_req, res) => {
      res.status(404).end();
    },
  );

  app.use(express.static(distDir, { index: false, maxAge: '1h' }));

  app.get(/^\/(?!api(\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}
