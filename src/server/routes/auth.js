import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

export const authRoutes = Router();
authRoutes.post('/register', auth.register);
authRoutes.post('/login', auth.login);
authRoutes.get('/me', requireAuth, auth.me);
authRoutes.put('/profile', requireAuth, auth.updateProfile);
authRoutes.put('/password', requireAuth, auth.changePassword);
