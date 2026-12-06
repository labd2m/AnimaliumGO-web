import { Router } from "express";
import { PresetController } from "../controllers/PresetController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

export const presetRoutes = Router();
const presetController = new PresetController();

presetRoutes.get("/", presetController.getAll.bind(presetController));

presetRoutes.get("/:id", presetController.getById.bind(presetController));

presetRoutes.post(
  "/",
  authMiddleware,
  adminMiddleware,
  presetController.create.bind(presetController),
);

presetRoutes.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  presetController.delete.bind(presetController),
);
