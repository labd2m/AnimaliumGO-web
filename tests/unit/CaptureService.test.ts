import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CaptureService } from "../../src/services/CaptureService";
import { getVgiDelta } from "../../src/services/regrasAparicao";
import { prismaMock } from "../mocks";
import { addUser } from "../helpers";

const service = new CaptureService();
const capture = { idAnimal: 5, latitude: -20.75, longitude: -42.88 };

// Por padrão o animal vale para qualquer horário: os testes de área não dependem do relógio
beforeEach(() => {
  prismaMock.animal.findUnique.mockResolvedValue({ habito: "Diurno/Noturno/Crepuscular" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CaptureService.createCapture (hábito x horário)", () => {
  // Longitude 0: a hora solar é a própria hora UTC
  const noPonto = { ...capture, longitude: 0 };

  const capturarAs = async (horaUtc: string, habito: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`2026-11-24T${horaUtc}:00Z`));
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animal.findUnique.mockResolvedValue({ habito });
    prismaMock.animalUsuario.create.mockResolvedValue({ ...noPonto, usuarioId: "u1" });
    return service.createCapture("u1", noPonto);
  };

  it("diurno à noite → erro, sem gravar e sem XP", async () => {
    await expect(capturarAs("22:00", "Diurno")).rejects.toThrow(
      "Este animal não está ativo neste horário.",
    );
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("noturno de dia → erro", async () => {
    await expect(capturarAs("12:00", "Noturno")).rejects.toThrow("não está ativo");
  });

  it("diurno de dia → aceito", async () => {
    await expect(capturarAs("12:00", "Diurno")).resolves.toBeDefined();
  });

  it("tolerância: diurno às 17h10 (entardecer, mas era dia há 30 min) → aceito", async () => {
    await expect(capturarAs("17:10", "Diurno")).resolves.toBeDefined();
  });

  it("fim da tolerância: diurno às 17h40 → erro", async () => {
    await expect(capturarAs("17:40", "Diurno")).rejects.toThrow("não está ativo");
  });

  it("animal inexistente → erro, sem gravar", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animal.findUnique.mockResolvedValue(null);

    await expect(service.createCapture("u1", capture)).rejects.toThrow("Animal não encontrado.");
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
  });

  it("origem 'troca' não checa o horário", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-24T22:00:00Z"));
    addUser({ id: "u1" });
    prismaMock.animal.findUnique.mockResolvedValue({ habito: "Diurno" });
    prismaMock.animalUsuario.count.mockResolvedValue(1); // o parceiro tem a espécie
    prismaMock.animalUsuario.create.mockResolvedValue({ ...noPonto, usuarioId: "u1" });

    await service.createCapture("u1", { ...noPonto, origem: "troca", idUsuarioParceiro: "u2" });

    expect(prismaMock.animal.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.animalUsuario.create).toHaveBeenCalled();
  });
});

describe("CaptureService.createCapture (anti-spoofing)", () => {
  it("aceita ponto dentro de um retângulo do animal e concede +20 XP", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const result: any = await service.createCapture("u1", capture);

    expect(result.progresso).toEqual({ xp: 20, nivel: 1 });
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    expect(prismaMock.animalUsuario.create.mock.calls[0]![0].data.origem).toBe("catalogacao");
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

  it("origem 'troca': grava sem checar a área e sem XP", async () => {
    addUser({ id: "u1" });
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const result: any = await service.createCapture("u1", {
      ...capture,
      origem: "troca",
      idUsuarioParceiro: "u2",
    });

    expect(prismaMock.animalUsuario.count).toHaveBeenCalledWith({
      where: { usuarioId: "u2", idAnimal: capture.idAnimal },
    });
    expect(prismaMock.retanguloEnvolvente.count).not.toHaveBeenCalled();
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
    expect(result.progresso).toBeUndefined();
    // A origem fica gravada (Mapa do Diário); o parceiro não é coluna do banco
    const gravado = prismaMock.animalUsuario.create.mock.calls[0]![0].data;
    expect(gravado.origem).toBe("troca");
    expect(gravado.idUsuarioParceiro).toBeUndefined();
  });

  it("troca recusada quando o parceiro não tem a espécie", async () => {
    addUser({ id: "u1" });
    prismaMock.animalUsuario.count.mockResolvedValue(0);

    await expect(
      service.createCapture("u1", { ...capture, origem: "troca", idUsuarioParceiro: "u2" }),
    ).rejects.toThrow("o parceiro não possui esta espécie");
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
  });

  it.each([undefined, "u1"])("troca recusada com parceiro %j (ausente ou o próprio jogador)", async (parceiro) => {
    addUser({ id: "u1" });
    prismaMock.animalUsuario.count.mockResolvedValue(1);

    await expect(
      service.createCapture("u1", { ...capture, origem: "troca", idUsuarioParceiro: parceiro }),
    ).rejects.toThrow("informe outro jogador");
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
  });

  it("exige o id do usuário", async () => {
    await expect(service.createCapture("", capture)).rejects.toThrow(
      "ID do usuário é obrigatório.",
    );
  });
});

describe("CaptureService.createCapture (evento dinâmico)", () => {
  it("espécie de evento ativo no ponto: aceita fora do habitat e fora do horário", async () => {
    addUser({ id: "u1" });
    prismaMock.eventoAnimal.count.mockResolvedValue(1);
    prismaMock.animal.findUnique.mockResolvedValue({ habito: "Noturno" });
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    await expect(service.createCapture("u1", capture)).resolves.toBeDefined();
    expect(prismaMock.retanguloEnvolvente.count).not.toHaveBeenCalled();
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).toHaveBeenCalled(); // XP normal de captura
  });

  it("consulta o evento pelo animal e ponto, com tolerância no fim", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-24T12:00:00Z"));
    addUser({ id: "u1" });
    prismaMock.eventoAnimal.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });
    await service.createCapture("u1", capture);

    const where = prismaMock.eventoAnimal.count.mock.calls[0]![0].where;
    expect(where.idAnimal).toBe(5);
    expect(where.evento.dataInicio.lte).toEqual(new Date("2026-11-24T12:00:00Z"));
    expect(where.evento.dataFim.gte).toEqual(new Date("2026-11-24T11:30:00Z"));
  });

  it("sem evento: continua exigindo a área de ocorrência", async () => {
    addUser({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(0);
    prismaMock.reportVGI.count.mockResolvedValue(0);
    await expect(service.createCapture("u1", capture)).rejects.toThrow("fora da área");
  });

  it("troca não consulta evento", async () => {
    addUser({ id: "u1" });
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });
    await service.createCapture("u1", { ...capture, origem: "troca", idUsuarioParceiro: "u2" });
    expect(prismaMock.eventoAnimal.count).not.toHaveBeenCalled();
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

describe("CaptureService.getMeusRegistros", () => {
  it("busca os registros do usuário com ponto, data e origem, do mais recente ao mais antigo", async () => {
    const registro = {
      idAnimal: 5,
      latitude: -20.75,
      longitude: -42.88,
      dtCaptura: new Date("2026-11-20T12:00:00Z"),
      origem: "catalogacao",
      animal: { idAnimal: 5, nomePopular: "Tucano", nomeCientifico: "Ramphastos toco", foto: "t.png" },
    };
    prismaMock.animalUsuario.findMany.mockResolvedValue([registro]);

    const result = await service.getMeusRegistros("u1");

    expect(result).toEqual([registro]);
    const consulta = prismaMock.animalUsuario.findMany.mock.calls[0]![0];
    expect(consulta.where).toEqual({ usuarioId: "u1" });
    expect(consulta.select).toMatchObject({ latitude: true, longitude: true, dtCaptura: true, origem: true });
    expect(consulta.orderBy).toEqual({ dtCaptura: "desc" });
  });

  it("exige o id do usuário", async () => {
    await expect(service.getMeusRegistros("")).rejects.toThrow();
  });
});
