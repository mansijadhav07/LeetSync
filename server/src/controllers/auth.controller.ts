import { Request, Response } from 'express';
import type { Session } from 'express-session';
import crypto from 'crypto';
import { env } from '../config/env';
import { exchangeCodeForToken } from '../services/github.service';
import { logger } from '../utils/logger';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';

type GitHubSession = Session & {
  githubToken?: string;
  githubState?: string;
};

export const login = (req: Request, res: Response) => {
  const state = crypto.randomBytes(16).toString('hex');
  (req.session as GitHubSession).githubState = state;

  const authUrl = new URL(GITHUB_AUTHORIZE_URL);
  authUrl.searchParams.append('client_id', env.githubClientId);
  authUrl.searchParams.append('redirect_uri', env.githubRedirectUri);
  authUrl.searchParams.append('scope', 'repo');
  authUrl.searchParams.append('state', state);

  res.redirect(authUrl.toString());
};

export const callback = async (req: Request, res: Response) => {
  const { code, state } = req.query;

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Missing OAuth code' });
  }

  const session = req.session as GitHubSession;

  if (!state || typeof state !== 'string' || state !== session.githubState) {
    return res.status(400).json({ error: 'Invalid OAuth state' });
  }

  try {
    const token = await exchangeCodeForToken(code);
    session.githubToken = token;
    session.githubState = undefined;

    res.send(`<!doctype html>
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 3rem;">
          <h2>GitHub connected ✅</h2>
          <p>You can close this tab and return to the extension.</p>
          <script>window.close();</script>
        </body>
      </html>`);
  } catch (error) {
    logger.error('GitHub OAuth callback failed', error);
    const detail = error instanceof Error ? error.message : 'Unknown OAuth error';
    res.status(500).json({
      error: 'GitHub authentication failed',
      ...(env.nodeEnv === 'production' ? {} : { detail }),
    });
  }
};
