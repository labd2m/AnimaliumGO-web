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
  xlsxBufferComHiperlink,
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
    expect(data.fonte).toBeUndefined();
    expect(data.origem).toBeUndefined();
    expect(data).toMatchObject({ periculosidade: "Alta" });
  });

  it("aceita animal sem periculosidade (campo opcional)", async () => {
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });
    const { periculosidade, ...semPericulosidade } = validAnimal();

    await service.createAnimal(semPericulosidade);
    expect(prismaMock.animal.create).toHaveBeenCalledTimes(1);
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
  const presetVicosa = {
    nome: "Viçosa",
    retangulos: [
      { lat_sw: -20.986025, lng_sw: -43.6186251, lat_ne: -20.588964590104325, lng_ne: -42.5228447 },
    ],
  };

  const mockDb = (jaCadastrados: string[] = []) => {
    prismaMock.presetHabitat.findMany.mockResolvedValue([presetMata, presetVicosa]);
    prismaMock.animal.findMany.mockResolvedValue(
      jaCadastrados.map((nomeCientifico) => ({ nomeCientifico })),
    );
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });
  };

  const importRows = (rows: Record<string, unknown>[]) => {
    mockDb();
    return service.importFromSpreadsheet(xlsxBuffer(rows));
  };

  it("grava a linha completa com os retângulos do preset e a foto do storage", async () => {
    stubImageFetch();
    const report = await importRows([validSheetRow()]);

    expect(report).toEqual({ success: 1, failed: 0, skipped: 0, errors: [] });
    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.foto).toBe(PUBLIC_URL);
    expect(data.retangulos.create).toEqual(presetMata.retangulos);
    expect(data).toMatchObject({
      nomePopular: "Onça-pintada",
      nomeCientifico: "Panthera onca",
      subordem: "Feliformia",
      habito: "Noturno",
      tamanhoMedio: "1,8 m",
      pesoMedio: "90 kg",
      periculosidade: "Alta",
      statusIUCN: "nt",
    });
  });

  it("sobe a imagem como WebP para manter o fundo transparente", async () => {
    stubImageFetch();
    await importRows([validSheetRow()]);

    const [fileName, , options] = storageBucket.upload.mock.calls[0]!;
    expect(fileName).toMatch(/^fauna\/import_.+\.webp$/);
    expect(options).toMatchObject({ contentType: "image/webp" });
  });

  it("usa a Imagem Gerada IA e ignora Foto, Fonte, Origem e Mapa", async () => {
    const fetchMock = stubImageFetch();
    await importRows([validSheetRow()]);

    expect(fetchMock).toHaveBeenCalledWith("https://imagens.test/onca.png");
    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.fonte).toBeUndefined();
    expect(data.origem).toBeUndefined();
    expect(data.mapa).toBeUndefined();
  });

  it("lê a URL do hiperlink da célula Imagem Gerada IA", async () => {
    const fetchMock = stubImageFetch();
    mockDb();
    const row = {
      ...validSheetRow(),
      "Imagem Gerada IA": "https://drive.google.com/file/d/ABC123/view?usp=sharing",
    };

    const report = await service.importFromSpreadsheet(xlsxBufferComHiperlink([row]));

    expect(report.success).toBe(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://drive.google.com/uc?export=download&id=ABC123",
    );
  });

  it("importa todas as abas, aceitando Ordem no lugar de Subordem", async () => {
    stubImageFetch();
    mockDb();
    const { Subordem, ...semSubordem } = validSheetRow();
    const ave = {
      ...semSubordem,
      Ordem: "Anseriformes",
      "Nome popular": "irerê",
      "Nome científico": "Dendrocygna viduata",
    };
    const incompleta: any = { ...ave, "Nome popular": "Sem dieta", "Nome científico": "X y" };
    delete incompleta.Dieta;

    const report = await service.importFromSpreadsheet(
      xlsxBuffer([validSheetRow()], [ave, incompleta]),
    );

    expect(report.success).toBe(2);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Aba Aba2, linha 3 (Sem dieta)");
    expect(prismaMock.animal.create.mock.calls[1]![0].data.subordem).toBe("Anseriformes");
  });

  it("linha sem Imagem Gerada IA é ignorada sem baixar nada", async () => {
    const fetchMock = stubImageFetch();
    const row: any = validSheetRow();
    delete row["Imagem Gerada IA"];

    const report = await importRows([row]);
    expect(report).toEqual({ success: 0, failed: 0, skipped: 1, errors: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("espécie já cadastrada (ou repetida na planilha) é ignorada", async () => {
    stubImageFetch();
    mockDb(["PANTHERA ONCA"]);
    const outra = { ...validSheetRow(), "Nome científico": "Puma concolor" };

    const report = await service.importFromSpreadsheet(
      xlsxBuffer([validSheetRow(), outra, outra]),
    );

    expect(report).toEqual({ success: 1, failed: 0, skipped: 2, errors: [] });
    expect(prismaMock.animal.create).toHaveBeenCalledTimes(1);
  });

  it("Localização 'Viçosa' liga o animal ao retângulo de Viçosa (sem diferenciar acento)", async () => {
    stubImageFetch();
    const report = await importRows([{ ...validSheetRow(), Localização: "vicosa" }]);

    expect(report.success).toBe(1);
    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.retangulos.create).toEqual(presetVicosa.retangulos);
  });

  it("Localização desconhecida vira 'failed'", async () => {
    const fetchMock = stubImageFetch();
    const report = await importRows([{ ...validSheetRow(), Localização: "Marte" }]);

    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain('Localização "Marte" não está cadastrada');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("periculosidade vazia é aceita e IUCN vazio vira 'lc'", async () => {
    stubImageFetch();
    const row: any = validSheetRow();
    delete row.Periculosidade;
    delete row["Status IUCN"];

    const report = await importRows([row]);

    expect(report.success).toBe(1);
    const { data } = prismaMock.animal.create.mock.calls[0]![0];
    expect(data.periculosidade).toBeUndefined();
    expect(data.statusIUCN).toBe("lc");
  });

  it("linha sem campo obrigatório vira 'failed' sem baixar nem subir imagem", async () => {
    const fetchMock = stubImageFetch();
    const row: any = validSheetRow();
    delete row.Classe;

    const report = await importRows([row]);

    expect(report.success).toBe(0);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Aba Animais, linha 2 (Onça-pintada)");
    expect(report.errors[0]).toContain("Campos obrigatórios ausentes: classe");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(storageBucket.upload).not.toHaveBeenCalled();
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });

  it("uma linha inválida não impede as válidas", async () => {
    stubImageFetch();
    const invalid: any = {
      ...validSheetRow(),
      "Nome popular": "Sem Habitat",
      "Nome científico": "Sem habitat",
    };
    delete invalid.Habitat;

    const report = await importRows([validSheetRow(), invalid]);

    expect(report.success).toBe(1);
    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("linha 3 (Sem Habitat)");
    expect(prismaMock.animal.create).toHaveBeenCalledTimes(1);
  });

  it("ignora linhas sem nome popular e científico", async () => {
    stubImageFetch();
    const report = await importRows([{ Classe: "Mammalia" }]);
    expect(report).toEqual({ success: 0, failed: 0, skipped: 0, errors: [] });
  });

  it("link de foto quebrado vira 'failed'", async () => {
    stubImageFetch(false);
    const report = await importRows([validSheetRow()]);

    expect(report.failed).toBe(1);
    expect(report.errors[0]).toContain("Falha ao baixar imagem");
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });
});
