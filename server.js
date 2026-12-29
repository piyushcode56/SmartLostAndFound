// The file that starts everything. Run with `npm run dev`.
// One server gives you both the website and the API (/api).
import 'dotenv/config';
import http from 'http';
import path from 'path';
import express from 'express';

import { initDb } from './src/server/config/db.js';
import { setup } from './src/server/config/setup.js';
import { createApp } from './src/server/app.js';

const isProduction = process.argv.includes('--production');
const PORT = Number(process.env.PORT) || 5050;

async function start() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');

  await initDb(); // create the database and tables
  await setup(); // first super admin + default categories

  const app = createApp();
  const server = http.createServer(app);

  if (isProduction) {
    // Serve the files made by `npm run build`
    const dist = path.resolve('dist');
    app.use(express.static(dist));
    app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    // Development: Vite compiles the React code on the fly
    const { createServer } = await import('vite');
    const vite = await createServer({ configLoader: 'native', server: { middlewareMode: true, ws: { server } }, appType: 'spa' });
    app.use(vite.middlewares);
  }

  server.listen(PORT, () => console.log(`FindBack is running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start:', err.message || err.code || err);
  process.exit(1);
});
