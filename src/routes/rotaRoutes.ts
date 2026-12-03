import { Router } from "express";
import { RotaController } from "../controllers/RotaController";
import { authMiddleware } from "../middlewares/authMiddleware";

// Rota a pé até um animal ou UFVStop. Query: ?origem=lat,lng&destino=lat,lng
export const rotaRoutes = Router();
const rotaController = new RotaController();

rotaRoutes.get("/", authMiddleware, rotaController.getRota.bind(rotaController));
