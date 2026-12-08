import type { RequestHandler } from 'express';
import * as attemptsService from './attempts.service.js';

type IdParams = { id: string };
type AnswerParams = { id: string; questionId: string };

// requireAuth runs before every handler here, so req.user is always set.
const uid = (req: Express.Request) => req.user!.id;

export const startOrResume: RequestHandler = async (req, res) => {
  const { attempt, created } = await attemptsService.startOrResume(uid(req));
  res.status(created ? 201 : 200).json({ attempt });
};

export const getActive: RequestHandler = async (req, res) => {
  res.json({ attempt: await attemptsService.getActive(uid(req)) });
};

export const saveAnswer: RequestHandler<AnswerParams> = async (req, res) => {
  const { id, questionId } = req.params;
  await attemptsService.saveAnswer(uid(req), id, questionId, req.body.selectedIndex);
  res.status(204).end();
};

export const submit: RequestHandler<IdParams> = async (req, res) => {
  res.json({ result: await attemptsService.submit(uid(req), req.params.id) });
};

export const getResult: RequestHandler<IdParams> = async (req, res) => {
  res.json({ result: await attemptsService.getResult(uid(req), req.params.id) });
};

export const history: RequestHandler = async (req, res) => {
  res.json({ attempts: await attemptsService.getHistory(uid(req)) });
};
