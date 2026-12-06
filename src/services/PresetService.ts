import { PresetRepository } from "../repositories/PresetRepository";
import { toRectangles } from "../utils/validation";

export class PresetService {
  private repository: PresetRepository;

  constructor() {
    this.repository = new PresetRepository();
  }

  async getAllPresets() {
    return this.repository.findAll();
  }

  async getPresetById(id: number) {
    if (isNaN(id)) throw new Error("ID inválido.");
    return this.repository.findById(id);
  }

  private formatBounds(boundsArray: any) {
    return toRectangles(
      boundsArray,
      "As coordenadas informadas para os retângulos do preset são inválidas.",
    );
  }

  async createPreset(payload: any) {
    const { name, bounds } = payload;

    if (!name) {
      throw new Error("O nome do preset é obrigatório.");
    }

    if (!bounds || bounds.length === 0) {
      throw new Error("Pelo menos uma área deve ser demarcada para o preset.");
    }

    const formattedBounds = this.formatBounds(bounds);

    const data = { nome: name };
    return this.repository.create(data, formattedBounds);
  }

  async deletePreset(id: number) {
    if (!id || isNaN(id)) {
      throw new Error("O ID do preset é obrigatório para deleção.");
    }
    return this.repository.delete(id);
  }
}
