import { Router } from "express";
import { EventController } from "../controllers/EventController";
import { authMiddleware } from "../middlewares/authMiddleware";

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
  eventController.create.bind(eventController),
);
eventRoutes.put(
  "/:id",
  authMiddleware,
  eventController.update.bind(eventController),
);
eventRoutes.delete(
  "/:id",
  authMiddleware,
  eventController.delete.bind(eventController),
);
