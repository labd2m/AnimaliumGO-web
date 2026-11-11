import { Request, Response } from "express";
import { EventService } from "../services/EventService";

const eventService = new EventService();

export class EventController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const events = await eventService.getAllEvents();
      res.status(200).json(events);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar eventos.", details: error.message });
    }
  }

  async getActive(req: Request, res: Response): Promise<void> {
    try {
      const events = await eventService.getActiveEvents();
      res.status(200).json(events);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar eventos ativos.", details: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const event = await eventService.getEventById(id);

      if (!event) {
        res.status(404).json({ error: "Evento não encontrado." });
        return;
      }

      res.status(200).json(event);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao buscar evento.", details: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const newEvent = await eventService.createEvent(req.body);
      res.status(201).json(newEvent);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao criar evento.", details: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const updatedEvent = await eventService.updateEvent(id, req.body);
      res.status(200).json(updatedEvent);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao atualizar evento.", details: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await eventService.deleteEvent(id);
      res.status(204).send();
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao deletar evento.", details: error.message });
    }
  }
}
