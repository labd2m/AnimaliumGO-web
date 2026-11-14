import { Router } from "express";
import { SpawnController } from "../controllers/SpawnController";
import { authMiddleware } from "../middlewares/authMiddleware";

export const spawnRoutes = Router();
const spawnController = new SpawnController();

spawnRoutes.get(
  "/animais",
  authMiddleware,
  spawnController.sortearAnimais.bind(spawnController),
);
