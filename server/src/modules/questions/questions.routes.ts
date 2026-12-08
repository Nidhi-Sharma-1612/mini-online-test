import { questionInputSchema } from '@mot/shared';
import { Router } from 'express';
import { idParamsSchema } from '../../lib/objectId.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as questions from './questions.controller.js';

/** Admin-only question management. Mounted at /api/admin/questions. */
export function adminQuestionsRouter() {
  const router = Router();

  router.use(requireAuth, requireRole('admin'));

  router.get('/', questions.list);
  router.post('/', validate({ body: questionInputSchema }), questions.create);
  router.get('/:id', validate({ params: idParamsSchema }), questions.get);
  router.put(
    '/:id',
    validate({ params: idParamsSchema, body: questionInputSchema }),
    questions.update,
  );
  router.delete('/:id', validate({ params: idParamsSchema }), questions.remove);

  return router;
}
