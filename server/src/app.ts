import express from 'express';
import session from 'express-session';
import cors from 'cors';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import githubRoutes from './routes/github.routes';
import aiRoutes from './routes/ai.routes';
import { logger } from './utils/logger';

const app = express();

app.use(cors({
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
  if (!origin) return callback(null, true);
  callback(null, true);
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));

const isProduction = env.nodeEnv === 'production';
app.use(
  session({
    name: 'leetcode_sync_sid',
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
    },
  }),
);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/auth/github', authRoutes);
app.use('/github', githubRoutes);
app.use('/ai', aiRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

export default app;
