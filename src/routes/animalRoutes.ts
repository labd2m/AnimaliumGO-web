import { Router } from "express";
import multer from "multer";
import { AnimalController } from "../controllers/AnimalController";
import { authMiddleware } from "../middlewares/authMiddleware";

export const animalRoutes = Router();
const animalController = new AnimalController();

const upload = multer({ storage: multer.memoryStorage() });

animalRoutes.get("/", animalController.getAll.bind(animalController));

animalRoutes.get("/:id", animalController.getById.bind(animalController));

animalRoutes.post(
  "/import",
  authMiddleware,
  upload.single("file"),
  animalController.importCsv.bind(animalController),
);

animalRoutes.post(
  "/",
  authMiddleware,
  animalController.create.bind(animalController),
);

animalRoutes.put(
  "/:id",
  authMiddleware,
  animalController.update.bind(animalController),
);

animalRoutes.delete(
  "/:id",
  authMiddleware,
  animalController.delete.bind(animalController),
);
