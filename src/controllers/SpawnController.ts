import { Request, Response } from "express";
import { SpawnService, MAX_QUANTIDADE } from "../services/SpawnService";

const spawnService = new SpawnService();

export class SpawnController {
  async sortearAnimais(req: Request, res: Response): Promise<void> {
    try {
      const latitude = parseFloat(String(req.query.latitude));
      const longitude = parseFloat(String(req.query.longitude));
      const quantidade =
        req.query.quantidade !== undefined ? parseInt(String(req.query.quantidade), 10) : 1;

      if (
        isNaN(latitude) ||
        isNaN(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
      ) {
        res.status(400).json({ error: "Latitude e/ou longitude inválidas." });
        return;
      }

      if (isNaN(quantidade) || quantidade < 1 || quantidade > MAX_QUANTIDADE) {
        res
          .status(400)
          .json({ error: `Quantidade deve estar entre 1 e ${MAX_QUANTIDADE}.` });
        return;
      }

      // Hora manual (0-23.99) só é aceita para testes, com SPAWN_PERMITIR_HORA_MANUAL=true
      let horaManual: number | undefined;
      if (process.env.SPAWN_PERMITIR_HORA_MANUAL === "true" && req.query.hora !== undefined) {
        horaManual = parseFloat(String(req.query.hora));
        if (isNaN(horaManual) || horaManual < 0 || horaManual >= 24) {
          res.status(400).json({ error: "Hora deve estar entre 0 e 23." });
          return;
        }
      }

      const animais = await spawnService.sortearAnimais(latitude, longitude, quantidade, horaManual);
      res.status(200).json(animais);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao sortear animais.", details: error.message });
    }
  }
}
