import { Request, Response } from "express";
import { PresetService } from "../services/PresetService";

const presetService = new PresetService();

export class PresetController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const presets = await presetService.getAllPresets();
      res.status(200).json(presets);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar presets.", details: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);

      if (isNaN(id)) {
        res.status(400).json({ error: "ID inválido fornecido na URL." });
        return;
      }

      const preset = await presetService.getPresetById(id);

      if (!preset) {
        res.status(404).json({ error: "Preset não encontrado." });
        return;
      }

      res.status(200).json(preset);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar preset.", details: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const newPreset = await presetService.createPreset(req.body);
      res.status(201).json(newPreset);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao criar preset.", details: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);

      if (isNaN(id)) {
        res.status(400).json({ error: "ID inválido fornecido na URL." });
        return;
      }

      await presetService.deletePreset(id);
      res.status(204).send();
    } catch (error: any) {
      // P2025: registro não encontrado (já foi excluído ou nunca existiu)
      if (error?.code === "P2025") {
        res.status(404).json({ error: "Preset não encontrado." });
        return;
      }
      res
        .status(400)
        .json({ error: "Erro ao deletar preset.", details: error.message });
    }
  }
}
