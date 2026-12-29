// /api/items/lost/... and /api/items/found/...
import { Router } from 'express';
import * as items from '../controllers/itemController.js';
import { requireAuth } from '../middleware/auth.js';
import { imageField } from '../middleware/upload.js';

export const itemRoutes = Router();
itemRoutes.use(requireAuth);
itemRoutes.get('/:type', items.list);
itemRoutes.post('/:type', imageField('image'), items.create);
itemRoutes.get('/:type/mine', items.mine);
itemRoutes.get('/:type/:id', items.detail);
itemRoutes.put('/:type/:id', imageField('image'), items.update);
itemRoutes.delete('/:type/:id', items.remove);
