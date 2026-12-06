import { Router } from "express";
import { OvoController } from "../controllers/OvoController";
import { authMiddleware } from "../middlewares/authMiddleware";

// Ovos do jogador logado. Todas as rotas usam o usuário do token: ninguém mexe no ovo de outro.
export const ovoRoutes = Router();
const ovoController = new OvoController();

ovoRoutes.get("/me", authMiddleware, ovoController.getMine.bind(ovoController));

ovoRoutes.post("/", authMiddleware, ovoController.create.bind(ovoController));

ovoRoutes.patch("/:id/incubar", authMiddleware, ovoController.incubar.bind(ovoController));

// Body: { km, latitude, longitude }. Soma os km nos ovos incubados e choca os que completarem.
ovoRoutes.post("/caminhada", authMiddleware, ovoController.caminhada.bind(ovoController));
