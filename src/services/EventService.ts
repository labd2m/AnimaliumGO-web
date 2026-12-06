import { EventRepository } from "../repositories/EventRepository";
import { assertRequiredFields, toRectangles } from "../utils/validation";
import { TAXA_APARICAO_MAX, TAXA_APARICAO_MIN } from "./regrasAparicao";

const isValidNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value);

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

  private formatRectangles(rectangles: any) {
    return toRectangles(
      rectangles,
      "As coordenadas informadas para os retângulos envolventes são inválidas.",
    );
  }

  private toValidDate(value: any, label: string) {
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      throw new Error(`Data de ${label} inválida.`);
    }
    return date;
  }

  // Cada animal do evento precisa de idAnimal e taxaAparicao numéricos (obrigatórios no EventoAnimal).
  // taxaAparicao = % do peso normal nos tickets do sorteio: 100 (1×, sem aumento) a 10000 (100×).
  private validateAnimals(animais: any) {
    if (animais === undefined) return;
    if (!Array.isArray(animais)) {
      throw new Error("A lista de animais do evento é inválida.");
    }
    for (const animal of animais) {
      if (!isValidNumber(animal?.idAnimal) || !isValidNumber(animal?.taxaAparicao)) {
        throw new Error(
          "Cada animal do evento precisa de idAnimal e taxaAparicao numéricos.",
        );
      }
      if (
        animal.taxaAparicao < TAXA_APARICAO_MIN ||
        animal.taxaAparicao > TAXA_APARICAO_MAX
      ) {
        throw new Error(
          `A taxaAparicao de cada animal deve estar entre ${TAXA_APARICAO_MIN} ` +
            `(sem aumento) e ${TAXA_APARICAO_MAX} (100× os tickets).`,
        );
      }
    }
  }

  async createEvent(data: any) {
    assertRequiredFields(data, ["nome", "dataInicio", "dataFim"]);
    this.validateAnimals(data.animais);

    const { retangulos, ...restData } = data;
    const formattedRectangles = this.formatRectangles(retangulos);

    const eventData = {
      ...restData,
      dataInicio: this.toValidDate(data.dataInicio, "início"),
      dataFim: this.toValidDate(data.dataFim, "fim"),
      animais: data.animais || [],
      retangulos: formattedRectangles,
    };

    return this.repository.create(eventData);
  }

  async updateEvent(id: number, data: any) {
    if (isNaN(id))
      throw new Error("ID do evento é obrigatório para atualização.");

    // Edição parcial: só valida os campos enviados
    assertRequiredFields(
      data,
      ["nome", "dataInicio", "dataFim"].filter((field) => field in (data ?? {})),
    );
    this.validateAnimals(data.animais);

    const { retangulos, ...restData } = data;
    const updateData: any = { ...restData };

    if (updateData.dataInicio) {
      updateData.dataInicio = this.toValidDate(updateData.dataInicio, "início");
    }
    if (updateData.dataFim) {
      updateData.dataFim = this.toValidDate(updateData.dataFim, "fim");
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
