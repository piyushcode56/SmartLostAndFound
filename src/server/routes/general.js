import { Router } from 'express';
import { categories, summary } from '../controllers/dashboardController.js';
import { myMatches } from '../controllers/matchController.js';
import * as notifications from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';

export const generalRoutes = Router();
generalRoutes.get('/categories', requireAuth, categories);
generalRoutes.get('/dashboard', requireAuth, summary);
generalRoutes.get('/matches', requireAuth, myMatches);
generalRoutes.get('/notifications', requireAuth, notifications.list);
generalRoutes.put('/notifications/read-all', requireAuth, notifications.readAll);
generalRoutes.put('/notifications/:id/read', requireAuth, notifications.read);
generalRoutes.delete('/notifications/:id', requireAuth, notifications.remove);
