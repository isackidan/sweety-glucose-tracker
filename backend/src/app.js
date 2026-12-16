import { allowedOrigins } from "./config/origins.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { today } from "./utils/glucose.js";
import { createSessionRepository } from "./repositories/session.repository.js";
import { authenticate, protectWrites } from "./middleware/auth.middleware.js";
import { errorHandler, notFound } from "./middleware/error.middleware.js";
import { createUserRepository } from "./repositories/user.repository.js";
import { createReadingRepository } from "./repositories/reading.repository.js";
import { createReportRepository } from "./repositories/report.repository.js";
import { createAuthService } from "./services/auth.service.js";
import { createReadingService } from "./services/reading.service.js";
import { createReportService } from "./services/report.service.js";
import { createAuthController } from "./controllers/auth.controller.js";
import { createReadingController } from "./controllers/reading.controller.js";
import { createReportController } from "./controllers/report.controller.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createReadingRouter } from "./routes/reading.routes.js";
import { createReportRouter } from "./routes/report.routes.js";

// Compose dependencies here; importing this app never opens a database or HTTP port.
export function createApp(db, secret) {
  const app = express();
  const sessions = createSessionRepository(db);
  const requireAuth = authenticate(secret, sessions);
  const auth = createAuthService(createUserRepository(db), secret, sessions);
  const readings = createReadingService(createReadingRepository(db));
  const reports = createReportService(createReportRepository(db));

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins(),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "10kb" }));
  app.get("/api/health", (_req, res) =>
    res.json({ status: "ok", today: today() }),
  );
  app.use("/api", protectWrites);
  app.use(
    "/api/auth",
    createAuthRouter(createAuthController(auth), requireAuth),
  );
  app.use("/api", requireAuth);
  app.use(
    "/api/readings",
    createReadingRouter(createReadingController(readings)),
  );
  app.use("/api/reports", createReportRouter(createReportController(reports)));
  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}
