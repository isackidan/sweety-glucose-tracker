import { Router } from "express";
import { rateLimit } from "express-rate-limit";

export function createAuthRouter(controller, authenticate) {
  const router = Router();
  router.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 30,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many attempts. Please try again later." },
    }),
  );
  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.get("/me", authenticate, controller.me);
  router.post("/logout", authenticate, controller.logout);
  return router;
}
