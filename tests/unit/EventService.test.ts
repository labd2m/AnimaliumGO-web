import { describe, expect, it } from "vitest";
import { EventService } from "../../src/services/EventService";
import { prismaMock } from "../mocks";

const service = new EventService();

const validEvent = () => ({
  nome: "Semana da Onça",
  dataInicio: "2026-11-01",
  dataFim: "2026-11-30",
  retangulos: [[[1, 2], [3, 4]]],
  animais: [{ idAnimal: 1, taxaAparicao: 150 }],
});

describe("EventService.createEvent", () => {
  it("converte datas e retângulos e grava", async () => {
    prismaMock.evento.create.mockResolvedValue({ idEvento: 1 });
    await service.createEvent(validEvent());

    const { data } = prismaMock.evento.create.mock.calls[0]![0];
    expect(data.dataInicio).toBeInstanceOf(Date);
    expect(data.dataFim).toBeInstanceOf(Date);
    expect(data.retangulos.create).toEqual([
      { lat_sw: 1, lng_sw: 2, lat_ne: 3, lng_ne: 4 },
    ]);
    expect(data.animais.create).toEqual([{ idAnimal: 1, taxaAparicao: 150 }]);
  });

  it("lista todos os campos obrigatórios ausentes", async () => {
    await expect(service.createEvent({})).rejects.toThrow(
      "Campos obrigatórios ausentes: nome, dataInicio, dataFim",
    );
    expect(prismaMock.evento.create).not.toHaveBeenCalled();
  });

  it("rejeita data inválida", async () => {
    await expect(
      service.createEvent({ ...validEvent(), dataInicio: "abc" }),
    ).rejects.toThrow("Data de início inválida.");
  });

  it.each([
    [{ idAnimal: 1 }],
    [{ idAnimal: "x", taxaAparicao: 10 }],
    [{ taxaAparicao: 10 }],
  ])("rejeita animal do evento inválido: %j", async (item) => {
    await expect(
      service.createEvent({ ...validEvent(), animais: [item] }),
    ).rejects.toThrow("idAnimal e taxaAparicao");
    expect(prismaMock.evento.create).not.toHaveBeenCalled();
  });

  it.each([99, 0, 10001, 50])("rejeita taxaAparicao fora de 100–10000: %i", async (taxa) => {
    await expect(
      service.createEvent({ ...validEvent(), animais: [{ idAnimal: 1, taxaAparicao: taxa }] }),
    ).rejects.toThrow("deve estar entre 100");
    expect(prismaMock.evento.create).not.toHaveBeenCalled();
  });

  it.each([100, 10000])("aceita os limites da taxaAparicao: %i", async (taxa) => {
    prismaMock.evento.create.mockResolvedValue({ idEvento: 1 });
    await expect(
      service.createEvent({ ...validEvent(), animais: [{ idAnimal: 1, taxaAparicao: taxa }] }),
    ).resolves.toBeDefined();
  });

  it("rejeita retângulo malformado", async () => {
    await expect(
      service.createEvent({ ...validEvent(), retangulos: [[[1, 2]]] }),
    ).rejects.toThrow("retângulos envolventes são inválidas");
  });
});

describe("EventService.updateEvent", () => {
  it("aceita edição parcial só com a dataFim (encerrar evento)", async () => {
    prismaMock.evento.update.mockResolvedValue({ idEvento: 1 });
    await service.updateEvent(1, { dataFim: "2026-11-16" });

    const { data } = prismaMock.evento.update.mock.calls[0]![0];
    expect(data.dataFim).toBeInstanceOf(Date);
    expect(data.nome).toBeUndefined();
  });

  it("rejeita nome vazio", async () => {
    await expect(service.updateEvent(1, { nome: "" })).rejects.toThrow(
      "Campos obrigatórios ausentes: nome",
    );
  });

  it("rejeita data inválida", async () => {
    await expect(service.updateEvent(1, { dataFim: "abc" })).rejects.toThrow(
      "Data de fim inválida.",
    );
  });

  it("rejeita ID NaN", async () => {
    await expect(service.updateEvent(NaN, {})).rejects.toThrow();
  });
});

describe("EventService — consultas e exclusão", () => {
  it("getActiveEvents consulta dataInicio <= agora <= dataFim", async () => {
    prismaMock.evento.findMany.mockResolvedValue([]);
    await service.getActiveEvents();

    const { where } = prismaMock.evento.findMany.mock.calls[0]![0];
    expect(where.dataInicio.lte).toBeInstanceOf(Date);
    expect(where.dataFim.gte).toBeInstanceOf(Date);
  });

  it("deleteEvent rejeita ID NaN", async () => {
    await expect(service.deleteEvent(NaN)).rejects.toThrow();
  });
});
