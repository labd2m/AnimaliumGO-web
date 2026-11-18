import { describe, expect, it } from "vitest";
import { PresetService } from "../../src/services/PresetService";
import { prismaMock } from "../mocks";

const service = new PresetService();

describe("PresetService.createPreset", () => {
  it("grava o preset com as áreas convertidas", async () => {
    prismaMock.presetHabitat.create.mockResolvedValue({ idPreset: 1 });
    await service.createPreset({ name: "Mata", bounds: [[[1, 2], [3, 4]]] });

    expect(prismaMock.presetHabitat.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          nome: "Mata",
          retangulos: { create: [{ lat_sw: 1, lng_sw: 2, lat_ne: 3, lng_ne: 4 }] },
        },
      }),
    );
  });

  it("exige o nome", async () => {
    await expect(
      service.createPreset({ bounds: [[[1, 2], [3, 4]]] }),
    ).rejects.toThrow("O nome do preset é obrigatório.");
  });

  it("exige pelo menos uma área", async () => {
    await expect(service.createPreset({ name: "Mata", bounds: [] })).rejects.toThrow(
      "Pelo menos uma área",
    );
  });

  it("rejeita coordenada não numérica", async () => {
    await expect(
      service.createPreset({ name: "Mata", bounds: [[[1, "a"], [3, 4]]] }),
    ).rejects.toThrow("retângulos do preset são inválidas");
    expect(prismaMock.presetHabitat.create).not.toHaveBeenCalled();
  });
});

describe("PresetService.deletePreset", () => {
  it.each([0, NaN])("rejeita ID inválido (%s)", async (id) => {
    await expect(service.deletePreset(id)).rejects.toThrow();
  });
});
