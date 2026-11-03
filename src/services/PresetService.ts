import { PresetRepository } from "../repositories/PresetRepository";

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

  private formatBounds(boundsArray: any[]) {
    if (!boundsArray || !Array.isArray(boundsArray)) return [];

    return boundsArray.map((bounds: number[][]) => {
      const sw = bounds[0];
      const ne = bounds[1];

      if (!sw || !ne) {
        throw new Error(
          "As coordenadas informadas para os retângulos do preset são inválidas.",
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
