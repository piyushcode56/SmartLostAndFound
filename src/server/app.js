// The API. Routes are in ./routes, the logic in ./controllers.
import path from 'path';
import express from 'express';
import { errorHandler } from './middleware/error.js';
import { uploadRoot } from './middleware/upload.js';
import { authRoutes } from './routes/auth.js';
import { itemRoutes } from './routes/items.js';
import { claimRoutes } from './routes/claims.js';
import { generalRoutes } from './routes/general.js';
import { adminRoutes } from './routes/admin.js';
import { HttpError } from './utils/helpers.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Only item photos are public. Claim proofs are served through the API after a login check.
  app.use('/uploads/items', express.static(path.join(uploadRoot(), 'items'), {
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    req.body ||= {};
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/claims', claimRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', generalRoutes);
  app.use('/api', () => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);
  return app;
}
