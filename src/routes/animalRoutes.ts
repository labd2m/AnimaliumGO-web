import { Router } from "express";
import multer from "multer";
import { AnimalController } from "../controllers/AnimalController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

export const animalRoutes = Router();
const animalController = new AnimalController();

const upload = multer({ storage: multer.memoryStorage() });

animalRoutes.get("/", animalController.getAll.bind(animalController));

animalRoutes.get("/:id", animalController.getById.bind(animalController));

animalRoutes.post(
  "/import",
  authMiddleware,
  adminMiddleware,
  upload.single("file"),
  animalController.importCsv.bind(animalController),
);

animalRoutes.post(
  "/",
  authMiddleware,
  adminMiddleware,
  animalController.create.bind(animalController),
);

animalRoutes.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  animalController.update.bind(animalController),
);

animalRoutes.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  animalController.delete.bind(animalController),
);
