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

// Mapa do Diário: pontos, datas e origem dos registros do jogador
captureRoutes.get(
  "/me/registros",
  authMiddleware,
  captureController.getMyRecords.bind(captureController),
);

captureRoutes.get(
  "/me",
  authMiddleware,
  captureController.getMine.bind(captureController),
);
