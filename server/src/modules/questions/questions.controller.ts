import type { RequestHandler } from 'express';
import * as questionsService from './questions.service.js';

type IdParams = { id: string };

export const list: RequestHandler = async (_req, res) => {
  res.json({ questions: await questionsService.listQuestions() });
};

export const get: RequestHandler<IdParams> = async (req, res) => {
  res.json({ question: await questionsService.getQuestion(req.params.id) });
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json({ question: await questionsService.createQuestion(req.body) });
};

export const update: RequestHandler<IdParams> = async (req, res) => {
  res.json({ question: await questionsService.updateQuestion(req.params.id, req.body) });
};

export const remove: RequestHandler<IdParams> = async (req, res) => {
  await questionsService.deleteQuestion(req.params.id);
  res.status(204).end();
};
