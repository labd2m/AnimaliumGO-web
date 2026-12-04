import { describe, expect, it } from "vitest";
import {
  CORES_OVO,
  KM_PARA_CHOCAR,
  MAX_INCUBADOS,
  MAX_OVOS,
  OvoError,
  OvoService,
  sortearEspecieDoOvo,
} from "../../src/services/OvoService";
import { prismaMock } from "../mocks";
import { addUser } from "../helpers";

const service = new OvoService();

const ovo = (extra: Record<string, unknown> = {}) => ({
  idOvo: 1,
  usuarioId: "u1",
  cor: "verde",
  incubado: false,
  kmAndado: 0,
  chocado: false,
  idAnimal: null,
  dtObtido: new Date("2026-12-01T00:00:00Z"),
  dtChocado: null,
  ...extra,
});

const ovos = (n: number, extra: Record<string, unknown> = {}) =>
  Array.from({ length: n }, (_, i) => ovo({ idOvo: i + 1, ...extra }));

const tucano = { idAnimal: 7, nomePopular: "Tucano-toco", nomeCientifico: "Ramphastos toco", foto: "", classe: "Aves" };

describe("OvoService.pegarOvo", () => {
  it("cria um ovo com uma das cores do jogo", async () => {
    prismaMock.ovo.findMany.mockResolvedValue([]);
    prismaMock.ovo.create.mockImplementation(async ({ data }: any) => ovo(data));

    const criado = await service.pegarOvo("u1");

    const data = prismaMock.ovo.create.mock.calls[0]![0].data;
    expect(data.usuarioId).toBe("u1");
    expect(CORES_OVO).toContain(data.cor);
    expect(criado.cor).toBe(data.cor);
  });

  it(`recusa com 409 quando o jogador já tem ${MAX_OVOS} ovos`, async () => {
    prismaMock.ovo.findMany.mockResolvedValue(ovos(MAX_OVOS));

    const erro = await service.pegarOvo("u1").catch((e) => e);
    expect(erro).toBeInstanceOf(OvoError);
    expect(erro.status).toBe(409);
    expect(prismaMock.ovo.create).not.toHaveBeenCalled();
  });

  it("só considera os ovos ainda não chocados do próprio jogador", async () => {
    prismaMock.ovo.findMany.mockResolvedValue([]);
    prismaMock.ovo.create.mockResolvedValue(ovo());
    await service.pegarOvo("u1");
    expect(prismaMock.ovo.findMany.mock.calls[0]![0].where).toEqual({ usuarioId: "u1", chocado: false });
  });
});

describe("OvoService.incubar", () => {
  it("coloca o ovo na incubadora", async () => {
    prismaMock.ovo.findUnique.mockResolvedValue(ovo());
    prismaMock.ovo.findMany.mockResolvedValue([ovo()]);
    prismaMock.ovo.update.mockResolvedValue(ovo({ incubado: true }));

    await service.incubar("u1", 1);
    expect(prismaMock.ovo.update).toHaveBeenCalledWith({ where: { idOvo: 1 }, data: { incubado: true } });
  });

  it(`recusa com 409 quando já há ${MAX_INCUBADOS} ovos incubados`, async () => {
    prismaMock.ovo.findUnique.mockResolvedValue(ovo({ idOvo: 9 }));
    prismaMock.ovo.findMany.mockResolvedValue([...ovos(MAX_INCUBADOS, { incubado: true }), ovo({ idOvo: 9 })]);

    const erro = await service.incubar("u1", 9).catch((e) => e);
    expect(erro.status).toBe(409);
    expect(prismaMock.ovo.update).not.toHaveBeenCalled();
  });

  it.each([
    ["de outro jogador", ovo({ usuarioId: "u2" })],
    ["já chocado", ovo({ chocado: true })],
    ["inexistente", null],
  ])("ovo %s → 404", async (_label, encontrado) => {
    prismaMock.ovo.findUnique.mockResolvedValue(encontrado);
    const erro = await service.incubar("u1", 1).catch((e) => e);
    expect(erro.status).toBe(404);
    expect(prismaMock.ovo.update).not.toHaveBeenCalled();
  });
});

describe("OvoService.registrarCaminhada", () => {
  it("soma os km só nos ovos incubados", async () => {
    addUser({ id: "u1" });
    prismaMock.ovo.findMany.mockResolvedValue([
      ovo({ idOvo: 1, incubado: true, kmAndado: 1 }),
      ovo({ idOvo: 2, incubado: false, kmAndado: 0 }),
    ]);

    const resultado = await service.registrarCaminhada("u1", 0.5, -20.7, -42.8);

    expect(prismaMock.ovo.update).toHaveBeenCalledTimes(1);
    expect(prismaMock.ovo.update).toHaveBeenCalledWith({ where: { idOvo: 1 }, data: { kmAndado: 1.5 } });
    expect(resultado.chocados).toEqual([]);
    expect(resultado.kmParaChocar).toBe(KM_PARA_CHOCAR);
    expect(resultado.progresso).toBeUndefined();
  });

  it(`choca ao chegar a ${KM_PARA_CHOCAR} km: registra no Diário e dá +100 XP`, async () => {
    addUser({ id: "u1", xp: 0, nivel: 1 });
    prismaMock.ovo.findMany.mockResolvedValue([ovo({ idOvo: 3, incubado: true, kmAndado: 2.6 })]);
    prismaMock.animal.findMany.mockResolvedValue([tucano]);

    const resultado = await service.registrarCaminhada("u1", 0.5, -20.7, -42.8);

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    const marcado = prismaMock.ovo.update.mock.calls[0]![0];
    expect(marcado.where).toEqual({ idOvo: 3 });
    expect(marcado.data).toMatchObject({ chocado: true, idAnimal: 7, kmAndado: 3.1 });
    const registro = prismaMock.animalUsuario.create.mock.calls[0]![0].data;
    expect(registro).toMatchObject({ usuarioId: "u1", idAnimal: 7, latitude: -20.7, longitude: -42.8, origem: "ovo" });

    expect(resultado.chocados).toEqual([tucano]);
    expect(resultado.progresso).toEqual({ xp: 100, nivel: 1 });
  });

  it("o ovo sorteia só espécies da classe Aves", async () => {
    addUser({ id: "u1", xp: 0, nivel: 1 });
    prismaMock.ovo.findMany.mockResolvedValue([ovo({ idOvo: 3, incubado: true, kmAndado: 2.9 })]);
    prismaMock.animal.findMany.mockResolvedValue([tucano]);

    await service.registrarCaminhada("u1", 0.5, 0, 0);

    expect(prismaMock.animal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { classe: { equals: "Aves", mode: "insensitive" } } }),
    );
  });

  it("sem espécies cadastradas o ovo guarda a distância e espera", async () => {
    addUser({ id: "u1" });
    prismaMock.ovo.findMany.mockResolvedValue([ovo({ incubado: true, kmAndado: 2.9 })]);
    prismaMock.animal.findMany.mockResolvedValue([]);

    const resultado = await service.registrarCaminhada("u1", 1, 0, 0);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.ovo.update).toHaveBeenCalledWith({ where: { idOvo: 1 }, data: { kmAndado: 3.9 } });
    expect(resultado.chocados).toEqual([]);
  });

  it("km = 0 apenas consulta os ovos (sem gravar nada)", async () => {
    prismaMock.ovo.findMany.mockResolvedValue([ovo({ incubado: true, kmAndado: 1 })]);
    await service.registrarCaminhada("u1", 0, 0, 0);
    expect(prismaMock.ovo.update).not.toHaveBeenCalled();
  });

  it.each([-1, 51, "abc", undefined, Infinity])("km inválido (%j) → 400", async (km) => {
    const erro = await service.registrarCaminhada("u1", km, 0, 0).catch((e) => e);
    expect(erro).toBeInstanceOf(OvoError);
    expect(erro.status).toBe(400);
    expect(prismaMock.ovo.findMany).not.toHaveBeenCalled();
  });
});

describe("sortearEspecieDoOvo", () => {
  it("devolve null sem espécies e uma das espécies quando há", () => {
    expect(sortearEspecieDoOvo([])).toBeNull();
    expect([tucano]).toContain(sortearEspecieDoOvo([tucano]));
  });
});
