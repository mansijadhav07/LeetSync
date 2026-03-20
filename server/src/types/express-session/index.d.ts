import 'express-session';

declare module 'express-session' {
  interface SessionData {
    githubToken?: string;
    githubState?: string;
  }

  interface Session {
    githubToken?: string;
    githubState?: string;
  }
}
