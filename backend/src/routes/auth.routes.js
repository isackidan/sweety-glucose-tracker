import { Router } from "express";
import { rateLimit } from "express-rate-limit";

export function createAuthRouter(controller, authenticate) {
  const router = Router();
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
  });
  router.post("/register", loginLimit, controller.register);
  router.post("/login", loginLimit, controller.login);
  router.post(
    "/refresh",
    rateLimit({ windowMs: 60000, limit: 120 }),
    controller.refresh,
  );
  router.get("/me", authenticate, controller.me);
  router.post("/logout", authenticate, controller.logout);
  return router;
}
