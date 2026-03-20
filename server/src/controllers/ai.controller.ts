import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/async-handler';
import { explainSolution, type AiProvider } from '../services/ai.service';

const explainSchema = z.object({
  title: z.string().min(1),
  code: z.string().min(1),
  tags: z.array(z.string()).default([]),
  difficulty: z.string().min(1),
  provider: z.enum(['openai', 'gemini']).default('openai'),
});

export const explain = asyncHandler(async (req: Request, res: Response) => {
  const parsed = explainSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const { provider, ...rest } = parsed.data;
  const explanation = await explainSolution(rest, provider as AiProvider);
  res.json(explanation);
});
