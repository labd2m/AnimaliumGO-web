import { describe, expect, it } from "vitest";
import { CaptureService } from "../../src/services/CaptureService";
import { getVgiDelta } from "../../src/services/SpawnService";
import { prismaMock } from "../mocks";
import { addUser } from "../helpers";

const service = new CaptureService();
const capture = { idAnimal: 5, latitude: -20.75, longitude: -42.88 };

describe("CaptureService.createCapture (anti-spoofing)", () => {
  it("aceita ponto dentro de um retângulo do animal e concede +20 XP", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const result: any = await service.createCapture("u1", capture);

    expect(result.progresso).toEqual({ xp: 20, nivel: 1 });
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    // O retângulo precisa ser DESTE animal
    expect(prismaMock.retanguloEnvolvente.count).toHaveBeenCalledWith({
      where: {
        idAnimal: 5,
        lat_sw: { lte: capture.latitude },
        lat_ne: { gte: capture.latitude },
        lng_sw: { lte: capture.longitude },
        lng_ne: { gte: capture.longitude },
      },
    });
  });

  it("aceita ponto fora do retângulo mas perto de um VGI aprovado da espécie", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(0);
    prismaMock.reportVGI.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue(capture);

    await service.createCapture("u1", capture);

    const { dLat, dLng } = getVgiDelta(capture.latitude);
    expect(prismaMock.reportVGI.count).toHaveBeenCalledWith({
      where: {
        idAnimalSugerido: 5,
        status: "Aprovado",
        latitude: { gte: capture.latitude - dLat, lte: capture.latitude + dLat },
        longitude: { gte: capture.longitude - dLng, lte: capture.longitude + dLng },
      },
    });
    expect(prismaMock.animalUsuario.create).toHaveBeenCalled();
  });

  it("bloqueia spoofing: fora do retângulo e sem VGI → erro, sem gravar e sem XP", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(0);
    prismaMock.reportVGI.count.mockResolvedValue(0);

    await expect(service.createCapture("u1", capture)).rejects.toThrow(
      "Localização fora da área de ocorrência deste animal.",
    );
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("origem 'ovo': grava sem checar a área e sem XP de captura", async () => {
    addUser({ id: "u1" });
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const result: any = await service.createCapture("u1", { ...capture, origem: "ovo" });

    expect(prismaMock.retanguloEnvolvente.count).not.toHaveBeenCalled();
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
    expect(result.progresso).toBeUndefined();
    // "origem" não é coluna do banco
    expect(prismaMock.animalUsuario.create.mock.calls[0]![0].data.origem).toBeUndefined();
  });

  it("exige o id do usuário", async () => {
    await expect(service.createCapture("", capture)).rejects.toThrow(
      "ID do usuário é obrigatório.",
    );
  });
});

describe("CaptureService.getMyCapturedAnimals", () => {
  it("busca os animais capturados pelo usuário", async () => {
    prismaMock.animal.findMany.mockResolvedValue([{ idAnimal: 1 }]);
    const result = await service.getMyCapturedAnimals("u1");

    expect(result).toEqual([{ idAnimal: 1 }]);
    expect(prismaMock.animal.findMany).toHaveBeenCalledWith({
      where: { capturas: { some: { usuarioId: "u1" } } },
      include: { retangulos: true },
    });
  });

  it("exige o id do usuário", async () => {
    await expect(service.getMyCapturedAnimals("")).rejects.toThrow();
  });
});
