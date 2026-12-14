import { describe, expect, it } from "vitest";
import { ReportVgiError, ReportVgiService } from "../../src/services/ReportVgiService";
import { prismaMock, storageBucket, PUBLIC_URL } from "../mocks";
import { addUser } from "../helpers";

const service = new ReportVgiService();

const file = {
  originalname: "onca.png",
  buffer: Buffer.from("img"),
  mimetype: "image/png",
} as Express.Multer.File;

describe("ReportVgiService.createReport", () => {
  it("exige a foto e não faz upload sem ela", async () => {
    await expect(
      service.createReport("u1", { idAnimalSugerido: 1, latitude: 1, longitude: 1 }),
    ).rejects.toThrow("A foto do animal é obrigatória");
    expect(storageBucket.upload).not.toHaveBeenCalled();
  });

  it("espécie que o usuário não obteve → 422, sem upload e sem gravar", async () => {
    prismaMock.animalUsuario.count.mockResolvedValue(0);

    const erro = await service
      .createReport("u1", { idAnimalSugerido: 999, latitude: 1, longitude: 1 }, file)
      .catch((e) => e);

    expect(erro).toBeInstanceOf(ReportVgiError);
    expect(erro.status).toBe(422);
    expect(prismaMock.animalUsuario.count).toHaveBeenCalledWith({
      where: { usuarioId: "u1", idAnimal: 999 },
    });
    expect(storageBucket.upload).not.toHaveBeenCalled();
    expect(prismaMock.reportVGI.create).not.toHaveBeenCalled();
  });

  it("grava o relato como Pendente com a URL da foto", async () => {
    addUser({ id: "u1", nivel: 9, xp: 8900 });
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.reportVGI.create.mockResolvedValue({ idReport: 1 });
    await service.createReport(
      "u1",
      { idAnimalSugerido: 2, latitude: -20, longitude: -42 },
      file,
    );

    expect(prismaMock.reportVGI.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          usuarioId: "u1",
          idAnimalSugerido: 2,
          fotoReal: PUBLIC_URL,
          status: "Pendente",
          aprovadoAutomaticamente: false,
        }),
      }),
    );
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("autor nível 10+ → relato já nasce Aprovado (automático) e dá +200 XP", async () => {
    addUser({ id: "u1", nivel: 10, xp: 100 });
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.reportVGI.create.mockResolvedValue({ idReport: 1, status: "Aprovado" });

    await service.createReport(
      "u1",
      { idAnimalSugerido: 2, latitude: -20, longitude: -42 },
      file,
    );

    expect(prismaMock.reportVGI.create.mock.calls[0]![0].data).toMatchObject({
      status: "Aprovado",
      aprovadoAutomaticamente: true,
    });
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { xp: 300, nivel: 10 },
    });
  });
});

describe("ReportVgiService.validateReport", () => {
  const report = (status: string) => ({ idReport: 1, usuarioId: "autor", status });

  it("Pendente → Aprovado concede +200 XP ao AUTOR do relato", async () => {
    addUser({ id: "autor", xp: 0, nivel: 1 });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Pendente"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.validateReport(1, "Aprovado");

    expect(result.status).toBe("Aprovado");
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: "autor" },
      data: { xp: 200, nivel: 1 },
    });
  });

  it("a atualização é condicionada ao status lido (atômica) e tira a marca de automático", async () => {
    addUser({ id: "autor" });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Pendente"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    await service.validateReport(1, "Rejeitado");

    expect(prismaMock.reportVGI.updateMany).toHaveBeenCalledWith({
      where: { idReport: 1, status: "Pendente" },
      data: { status: "Rejeitado", aprovadoAutomaticamente: false },
    });
  });

  it.each(["Aprovado", "Rejeitado"])(
    "relato já %s recebendo o mesmo status → 409 sem atualizar nem mexer no XP",
    async (atual) => {
      addUser({ id: "autor" });
      prismaMock.reportVGI.findUnique.mockResolvedValue(report(atual));

      const erro = await service.validateReport(1, atual).catch((e) => e);

      expect(erro).toBeInstanceOf(ReportVgiError);
      expect(erro.status).toBe(409);
      expect(prismaMock.reportVGI.updateMany).not.toHaveBeenCalled();
      expect(prismaMock.usuario.update).not.toHaveBeenCalled();
    },
  );

  it("corrida: status mudou entre a leitura e o UPDATE → 409 e nenhum XP", async () => {
    addUser({ id: "autor" });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Pendente"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 0 });

    const erro = await service.validateReport(1, "Aprovado").catch((e) => e);

    expect(erro).toBeInstanceOf(ReportVgiError);
    expect(erro.status).toBe(409);
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("Aprovado → Rejeitado tira 400 XP (desfaz a aprovação e aplica a rejeição)", async () => {
    addUser({ id: "autor", xp: 300, nivel: 10 });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Aprovado"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.validateReport(1, "Rejeitado");

    expect(result).toMatchObject({ status: "Rejeitado", aprovadoAutomaticamente: false });
    expect(prismaMock.reportVGI.updateMany).toHaveBeenCalledWith({
      where: { idReport: 1, status: "Aprovado" },
      data: { status: "Rejeitado", aprovadoAutomaticamente: false },
    });
    expect(prismaMock.usuario.update.mock.calls[0]![0].data).toEqual({ xp: 8900, nivel: 9 });
  });

  it("Rejeitado → Aprovado devolve 400 XP", async () => {
    addUser({ id: "autor", xp: 8900, nivel: 9 });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Rejeitado"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    await service.validateReport(1, "Aprovado");

    expect(prismaMock.usuario.update.mock.calls[0]![0].data).toEqual({ xp: 300, nivel: 10 });
  });

  it("rejeitar tira 200 XP do autor", async () => {
    addUser({ id: "autor", xp: 500, nivel: 2 });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Pendente"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    await service.validateReport(1, "Rejeitado");
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: "autor" },
      data: { xp: 300, nivel: 2 },
    });
  });

  it("rejeitar pode baixar o nível do autor", async () => {
    addUser({ id: "autor", xp: 100, nivel: 10 });
    prismaMock.reportVGI.findUnique.mockResolvedValue(report("Pendente"));
    prismaMock.reportVGI.updateMany.mockResolvedValue({ count: 1 });

    await service.validateReport(1, "Rejeitado");
    expect(prismaMock.usuario.update.mock.calls[0]![0].data).toEqual({ xp: 8900, nivel: 9 });
  });

  it("rejeita status inválido", async () => {
    await expect(service.validateReport(1, "Talvez")).rejects.toThrow(
      "Status inválido",
    );
  });

  it("rejeita ID NaN", async () => {
    await expect(service.validateReport(NaN, "Aprovado")).rejects.toThrow(
      "ID inválido.",
    );
  });

  it("rejeita relato inexistente sem atualizar nada", async () => {
    prismaMock.reportVGI.findUnique.mockResolvedValue(null);
    await expect(service.validateReport(99, "Aprovado")).rejects.toThrow(
      "Relato não encontrado.",
    );
    expect(prismaMock.reportVGI.updateMany).not.toHaveBeenCalled();
  });
});
