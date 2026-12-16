import { Router } from "express";

export function createReportRouter(controller) {
  const router = Router();
  router.get("/", controller.getReports);
  return router;
}
