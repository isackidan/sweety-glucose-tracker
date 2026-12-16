import {
  cookieName,
  refreshCookieName,
  readCookie,
  cookieOptions,
} from "../middleware/auth.middleware.js";
export function createAuthController(auth) {
  function sendSession(res, session, status = 200) {
    res.set("Cache-Control", "no-store");
    res.cookie(cookieName, session.token, {
      ...cookieOptions(),
      maxAge: 15 * 60 * 1000,
    });
    res.cookie(refreshCookieName, session.refreshToken, {
      ...cookieOptions(),
      path: "/api/auth",
      expires: new Date(session.expiresAt),
    });
    // Refresh credentials stay in HttpOnly cookies, never JSON or browser storage.
    res.status(status).json({ user: session.user, token: session.token });
  }
  return {
    async register(req, res) {
      sendSession(res, await auth.register(req.body || {}), 201);
    },
    async login(req, res) {
      sendSession(res, await auth.login(req.body || {}));
    },
    async refresh(req, res) {
      sendSession(res, await auth.refresh(readCookie(req, refreshCookieName)));
    },
    me(req, res) {
      res.set("Cache-Control", "no-store");
      res.json({ user: req.user });
    },
    async logout(req, res) {
      await auth.logout(req.sessionId);
      res.clearCookie(cookieName, cookieOptions());
      res.clearCookie(refreshCookieName, {
        ...cookieOptions(),
        path: "/api/auth",
      });
      res.status(204).end();
    },
  };
}
