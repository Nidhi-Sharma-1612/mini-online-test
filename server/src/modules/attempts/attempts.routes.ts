import { saveAnswerSchema } from '@mot/shared';
import { Router } from 'express';
import { z } from 'zod';
import { idParamsSchema, objectIdSchema } from '../../lib/objectId.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as attempts from './attempts.controller.js';

const answerParamsSchema = z.object({ id: objectIdSchema, questionId: objectIdSchema });

/**
 * Mounted at /api/attempts. Every query is scoped to the logged-in user.
 * Tests are for students only: admins can see the answer key, so a test
 * taken by an admin would be meaningless.
 */
export function attemptsRouter() {
  const router = Router();
  router.use(requireAuth, requireRole('student'));

  router.get('/', attempts.history);
  router.post('/', attempts.startOrResume);
  router.get('/active', attempts.getActive);
  router.put(
    '/:id/answers/:questionId',
    validate({ params: answerParamsSchema, body: saveAnswerSchema }),
    attempts.saveAnswer,
  );
  router.post('/:id/submit', validate({ params: idParamsSchema }), attempts.submit);
  router.get('/:id/result', validate({ params: idParamsSchema }), attempts.getResult);

  return router;
}
