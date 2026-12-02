import { Router } from "express";
import { ReportVgiController } from "../controllers/ReportVgiController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { uploadMiddleware } from "../middlewares/uploadMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

export const reportVgiRoutes = Router();
const reportVgiController = new ReportVgiController();

reportVgiRoutes.post(
  "/",
  authMiddleware,
  uploadMiddleware.single("foto"),
  reportVgiController.create.bind(reportVgiController),
);

// Todos os relatos (foto, coordenadas e autor): só para a página de validação do Administrador.
// O jogador usa /me (os próprios) e o app usa /aprovados (resumo para o sorteio).
reportVgiRoutes.get(
  "/",
  authMiddleware,
  adminMiddleware,
  reportVgiController.getAll.bind(reportVgiController),
);

reportVgiRoutes.get(
  "/aprovados",
  authMiddleware,
  reportVgiController.getAprovados.bind(reportVgiController),
);

reportVgiRoutes.get(
  "/me",
  authMiddleware,
  reportVgiController.getMine.bind(reportVgiController),
);

reportVgiRoutes.patch(
  "/:id/status",
  authMiddleware,
  adminMiddleware,
  reportVgiController.updateStatus.bind(reportVgiController),
);
