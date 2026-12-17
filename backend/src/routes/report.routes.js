import { Router } from "express";

export function createReportRouter(controller) {
  const router = Router();
  router.get("/", controller.getReports);
  router.get("/history", controller.getHistory);
  return router;
}
