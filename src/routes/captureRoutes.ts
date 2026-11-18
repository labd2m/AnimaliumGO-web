import { Router } from "express";
import { CaptureController } from "../controllers/CaptureController";
import { authMiddleware } from "../middlewares/authMiddleware";

export const captureRoutes = Router();
const captureController = new CaptureController();

captureRoutes.post(
  "/",
  authMiddleware,
  captureController.create.bind(captureController),
);

captureRoutes.get(
  "/me",
  authMiddleware,
  captureController.getMine.bind(captureController),
);
