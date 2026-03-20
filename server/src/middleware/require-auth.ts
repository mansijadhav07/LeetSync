import { Request, Response, NextFunction } from 'express';
import type { Session } from 'express-session';

type GitHubSession = Session & {
  githubToken?: string;
};

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const session = req.session as GitHubSession;
  if (session?.githubToken) {
    return next();
  }
  return res.status(401).json({ error: 'GitHub authentication required' });
};
