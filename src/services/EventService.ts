import { EventRepository } from "../repositories/EventRepository";

export class EventService {
  private repository: EventRepository;

  constructor() {
    this.repository = new EventRepository();
  }

  async getAllEvents() {
    return this.repository.findAll();
  }

  async getActiveEvents() {
    return this.repository.findActive(new Date());
  }

  async getEventById(id: number) {
    if (isNaN(id)) throw new Error("ID inválido.");
    return this.repository.findById(id);
  }

  private formatRectangles(rectangles: any[]) {
    if (!rectangles || !Array.isArray(rectangles)) return [];

    return rectangles.map((bounds: number[][]) => {
      const sw = bounds[0];
      const ne = bounds[1];

      if (!sw || !ne) {
        throw new Error(
          "As coordenadas informadas para os retângulos envolventes são inválidas.",
        );
      }

      return {
        lat_sw: sw[0],
        lng_sw: sw[1],
        lat_ne: ne[0],
        lng_ne: ne[1],
      };
    });
  }

  async createEvent(data: any) {
    if (!data.nome || !data.dataInicio || !data.dataFim) {
      throw new Error("Nome, data de início e data de fim são obrigatórios.");
    }

    const { retangulos, ...restData } = data;
    const formattedRectangles = this.formatRectangles(retangulos);

    const eventData = {
      ...restData,
      dataInicio: new Date(data.dataInicio),
      dataFim: new Date(data.dataFim),
      animais: data.animais || [],
      retangulos: formattedRectangles,
    };

    return this.repository.create(eventData);
  }

  async updateEvent(id: number, data: any) {
    if (isNaN(id))
      throw new Error("ID do evento é obrigatório para atualização.");

    const { retangulos, ...restData } = data;
    const updateData: any = { ...restData };

    if (updateData.dataInicio) {
      updateData.dataInicio = new Date(updateData.dataInicio);
    }
    if (updateData.dataFim) {
      updateData.dataFim = new Date(updateData.dataFim);
    }

    if (retangulos !== undefined) {
      updateData.retangulos = this.formatRectangles(retangulos);
    }

    return this.repository.update(id, updateData);
  }

  async deleteEvent(id: number) {
    if (isNaN(id)) throw new Error("ID do evento é obrigatório para deleção.");
    return this.repository.delete(id);
  }
}
