import { Router } from "express";

export function createReadingRouter(controller) {
  const router = Router();
  router.get("/", controller.list);
  router.post("/", controller.create);
  router.put("/:id", controller.update);
  router.delete("/:id", controller.remove);
  return router;
}
