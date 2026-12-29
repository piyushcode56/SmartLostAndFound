import { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const adminRoutes = Router();
adminRoutes.use(requireAuth, requireRole('admin', 'superadmin'));

adminRoutes.get('/stats', admin.stats);

adminRoutes.get('/users', admin.users);
adminRoutes.put('/users/:id', admin.updateUser);
adminRoutes.delete('/users/:id', admin.deleteUser);

adminRoutes.post('/categories', admin.createCategory);
adminRoutes.put('/categories/:id', admin.updateCategory);
adminRoutes.delete('/categories/:id', admin.deleteCategory);

adminRoutes.get('/reports/:type', admin.reports);
adminRoutes.put('/reports/:type/:id', admin.reviewReport);
adminRoutes.delete('/reports/:type/:id', admin.deleteReport);

adminRoutes.get('/matches', admin.matches);
adminRoutes.post('/matches/rescan', admin.rescan);
adminRoutes.put('/matches/:id', admin.updateMatch);

adminRoutes.get('/claims', admin.claims);
adminRoutes.put('/claims/:id', admin.reviewClaim);

adminRoutes.get('/notifications', admin.notifications);
adminRoutes.post('/notifications', admin.sendNotification);
adminRoutes.delete('/notifications/:id', admin.deleteNotification);

adminRoutes.get('/returns', admin.returnedItems);
