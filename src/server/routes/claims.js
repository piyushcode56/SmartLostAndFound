import { Router } from 'express';
import * as claims from '../controllers/claimController.js';
import { requireAuth } from '../middleware/auth.js';
import { imageField } from '../middleware/upload.js';

export const claimRoutes = Router();
claimRoutes.use(requireAuth);
claimRoutes.get('/', claims.list);
claimRoutes.post('/', imageField('proof_image'), claims.create);
claimRoutes.get('/:id/proof', claims.proofImage);
claimRoutes.put('/:id/return', claims.markReturned);
claimRoutes.delete('/:id', claims.withdraw);
