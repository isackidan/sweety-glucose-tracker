export function createAuthController(auth) {
  return {
    async register(req, res) {
      const session = await auth.register(req.body || {});
      res.status(201).json(session);
    },
    async login(req, res) {
      const session = await auth.login(req.body || {});
      res.json(session);
    },
  };
}
