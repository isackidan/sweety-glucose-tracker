import { cookieName, cookieOptions } from "../middleware/auth.middleware.js";
export function createAuthController(auth) {
  function sendSession(res, session, status = 200) {
    res.cookie(cookieName, session.token, {
      ...cookieOptions(),
      maxAge: 8 * 60 * 60 * 1000,
    });
    // Bearer token response is retained for non-browser API clients.
    res.status(status).json(session);
  }
  return {
    async register(req, res) {
      sendSession(res, await auth.register(req.body || {}), 201);
    },
    async login(req, res) {
      sendSession(res, await auth.login(req.body || {}));
    },
    me(req, res) {
      res.json({ user: req.user });
    },
    async logout(req, res) {
      await auth.logout(req.sessionId);
      res.clearCookie(cookieName, cookieOptions());
      res.status(204).end();
    },
  };
}
