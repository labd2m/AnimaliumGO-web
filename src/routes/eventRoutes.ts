import { Router } from "express";
import { EventController } from "../controllers/EventController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

export const eventRoutes = Router();
const eventController = new EventController();

eventRoutes.get(
  "/",
  authMiddleware,
  eventController.getAll.bind(eventController),
);
eventRoutes.get(
  "/ativos",
  authMiddleware,
  eventController.getActive.bind(eventController),
);
eventRoutes.get(
  "/:id",
  authMiddleware,
  eventController.getById.bind(eventController),
);
eventRoutes.post(
  "/",
  authMiddleware,
  adminMiddleware,
  eventController.create.bind(eventController),
);
eventRoutes.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  eventController.update.bind(eventController),
);
eventRoutes.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  eventController.delete.bind(eventController),
);
