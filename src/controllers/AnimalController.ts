import { Request, Response } from "express";
import { AnimalService } from "../services/AnimalService";

const animalService = new AnimalService();

export class AnimalController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const animals = await animalService.getAllAnimals(req.query);
      res.status(200).json(animals);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar animais.", details: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);

      if (isNaN(id)) {
        res.status(400).json({ error: "ID inválido fornecido na URL." });
        return;
      }

      const animal = await animalService.getAnimalById(id);

      if (!animal) {
        res.status(404).json({ error: "Animal não encontrado." });
        return;
      }

      res.status(200).json(animal);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar animal.", details: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const newAnimal = await animalService.createAnimal(req.body);
      res.status(201).json(newAnimal);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao criar animal.", details: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);

      if (isNaN(id)) {
        res.status(400).json({ error: "ID inválido fornecido na URL." });
        return;
      }

      const updatedAnimal = await animalService.updateAnimal(id, req.body);
      res.status(200).json(updatedAnimal);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao atualizar animal.", details: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);

      if (isNaN(id)) {
        res.status(400).json({ error: "ID inválido fornecido na URL." });
        return;
      }

      await animalService.deleteAnimal(id);
      res.status(204).send();
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao deletar animal.", details: error.message });
    }
  }

  async importCsv(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res
          .status(400)
          .json({ error: "Nenhum ficheiro anexado na requisição." });
        return;
      }

      const report = await animalService.importFromSpreadsheet(req.file.buffer);

      res.status(200).json({
        message: "Processamento de folha de cálculo finalizado.",
        relatorio: report,
      });
    } catch (error: any) {
      res.status(500).json({
        error: "Erro crítico ao processar o ficheiro.",
        details: error.message,
      });
    }
  }
}
