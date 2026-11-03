import { Router } from "express";
import { ReportVgiController } from "../controllers/ReportVgiController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { uploadMiddleware } from "../middlewares/uploadMiddleware";

export const reportVgiRoutes = Router();
const reportVgiController = new ReportVgiController();

reportVgiRoutes.post(
  "/",
  authMiddleware,
  uploadMiddleware.single("foto"),
  reportVgiController.create.bind(reportVgiController),
);

reportVgiRoutes.get(
  "/",
  authMiddleware,
  reportVgiController.getAll.bind(reportVgiController),
);
