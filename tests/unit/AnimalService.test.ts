import { describe, expect, it } from "vitest";
import {
  AnimalService,
  ANIMAL_REQUIRED_FIELDS,
} from "../../src/services/AnimalService";
import { prismaMock, storageBucket, PUBLIC_URL } from "../mocks";
import {
  stubImageFetch,
  validAnimal,
  validSheetRow,
  xlsxBuffer,
} from "../helpers";

const service = new AnimalService();

describe("AnimalService.createAnimal", () => {
  it("grava o payload completo com os retângulos convertidos", async () => {
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });
    await service.createAnimal({ ...validAnimal(), spawnAreas: [[[1, 2], [3, 4]]] });

    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data).toMatchObject(validAnimal());
    expect(data.retangulos).toEqual({
      create: [{ lat_sw: 1, lng_sw: 2, lat_ne: 3, lng_ne: 4 }],
    });
  });

  it.each(ANIMAL_REQUIRED_FIELDS)(
    "rejeita quando falta o campo obrigatório '%s'",
    async (field) => {
      const payload: any = validAnimal();
      delete payload[field];

      await expect(service.createAnimal(payload)).rejects.toThrow(
        `Campos obrigatórios ausentes: ${field}`,
      );
      expect(prismaMock.animal.create).not.toHaveBeenCalled();
    },
  );

  it.each(ANIMAL_REQUIRED_FIELDS)(
    "rejeita quando o campo obrigatório '%s' está vazio",
    async (field) => {
      await expect(
        service.createAnimal({ ...validAnimal(), [field]: "   " }),
      ).rejects.toThrow(field);
      expect(prismaMock.animal.create).not.toHaveBeenCalled();
    },
  );

  it("descarta campos que não existem no model e mantém os opcionais", async () => {
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });
    await service.createAnimal({
      ...validAnimal(),
      idAnimal: 99,
      capturas: [],
      campoInventado: "x",
      fonte: "ICMBio",
      origem: "Nativa",
    });

    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.idAnimal).toBeUndefined();
    expect(data.capturas).toBeUndefined();
    expect(data.campoInventado).toBeUndefined();
    expect(data).toMatchObject({ fonte: "ICMBio", origem: "Nativa" });
  });

  it("rejeita área de aparição malformada", async () => {
    await expect(
      service.createAnimal({ ...validAnimal(), spawnAreas: [[["abc", 2], [3, 4]]] }),
    ).rejects.toThrow("retângulos envolventes são inválidas");
  });
});

describe("AnimalService.updateAnimal", () => {
  it("aceita edição parcial", async () => {
    prismaMock.animal.update.mockResolvedValue({ idAnimal: 1 });
    await service.updateAnimal(1, { nomePopular: "Novo nome" });

    expect(prismaMock.animal.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { nomePopular: "Novo nome" } }),
    );
  });

  it.each(["habitat", "foto"])(
    "rejeita o campo obrigatório '%s' enviado vazio",
    async (field) => {
      await expect(service.updateAnimal(1, { [field]: "" })).rejects.toThrow(field);
      expect(prismaMock.animal.update).not.toHaveBeenCalled();
    },
  );

  it("descarta idAnimal e campos desconhecidos do body", async () => {
    prismaMock.animal.update.mockResolvedValue({ idAnimal: 1 });
    await service.updateAnimal(1, { idAnimal: 1, newPhotoFile: {}, dieta: "Onívoro" });

    const { data } = prismaMock.animal.update.mock.calls[0]![0];
    expect(data).toEqual({ dieta: "Onívoro" });
  });

  it("exige o ID", async () => {
    await expect(service.updateAnimal(0, {})).rejects.toThrow(
      "O ID do animal é obrigatório",
    );
  });
});

describe("AnimalService — consultas e exclusão", () => {
  it("deleteAnimal exige o ID", async () => {
    await expect(service.deleteAnimal(0)).rejects.toThrow();
  });

  it("getAllAnimals monta filtro insensível a maiúsculas", async () => {
    prismaMock.animal.findMany.mockResolvedValue([]);
    await service.getAllAnimals({ nomePopular: "onça" });

    expect(prismaMock.animal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { nomePopular: { contains: "onça", mode: "insensitive" } },
      }),
    );
  });
});

describe("AnimalService.importFromSpreadsheet", () => {
  const presetMata = {
    nome: "Mata",
    retangulos: [{ lat_sw: 1, lng_sw: 2, lat_ne: 3, lng_ne: 4 }],
  };

  const importRows = (rows: Record<string, unknown>[]) => {
    prismaMock.presetHabitat.findMany.mockResolvedValue([presetMata]);
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });
    return service.importFromSpreadsheet(xlsxBuffer(rows));
  };

  it("grava a linha completa com os retângulos do preset e a foto do storage", async () => {
    stubImageFetch();
    const report = await importRows([validSheetRow()]);

    expect(report).toEqual({ success: 1, failed: 0, errors: [] });
    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.foto).toBe(PUBLIC_URL);
    expect(data.retangulos.create).toEqual(presetMata.retangulos);
  });

  it("linha sem campo obrigatório vira 'failed' sem baixar nem subir imagem", async () => {
    const fetchMock = stubImageFetch();
    const row: any = validSheetRow();
    delete row.Classe;

    const report = await importRows([row]);

    expect(report.success).toBe(0);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Linha 2 (Onça-pintada)");
    expect(report.errors[0]).toContain("Campos obrigatórios ausentes: classe");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(storageBucket.upload).not.toHaveBeenCalled();
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });

  it("linha sem Link_Foto vira 'failed' (foto é obrigatória)", async () => {
    stubImageFetch();
    const row: any = validSheetRow();
    delete row.Link_Foto;

    const report = await importRows([row]);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("foto");
  });

  it("uma linha inválida não impede as válidas", async () => {
    stubImageFetch();
    const invalid: any = { ...validSheetRow(), "Nome Popular": "Sem Habitat" };
    delete invalid.Habitat;

    const report = await importRows([validSheetRow(), invalid]);

    expect(report.success).toBe(1);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Linha 3 (Sem Habitat)");
    expect(prismaMock.animal.create).toHaveBeenCalledTimes(1);
  });

  it("ignora linhas sem nome popular e científico", async () => {
    stubImageFetch();
    const report = await importRows([{ Classe: "Mammalia" }]);
    expect(report).toEqual({ success: 0, failed: 0, errors: [] });
  });

  it("link de foto quebrado vira 'failed'", async () => {
    stubImageFetch(false);
    const report = await importRows([validSheetRow()]);

    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Falha ao baixar imagem");
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });
});
