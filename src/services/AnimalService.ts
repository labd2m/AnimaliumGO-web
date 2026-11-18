import { AnimalRepository } from "../repositories/AnimalRepository";
import { PresetRepository } from "../repositories/PresetRepository";
import { supabase } from "../integrations/supabase";
import { Readable } from "stream";
import * as xlsx from "xlsx";
import { prisma } from "../integrations/prisma";
import { assertRequiredFields, toRectangles } from "../utils/validation";
import { comprimirImagem } from "../utils/imagem";

const MAX_LADO_FOTO_ESPECIE = 1024;

export const ANIMAL_REQUIRED_FIELDS = [
  "classe",
  "subordem",
  "familia",
  "nomePopular",
  "nomeCientifico",
  "foto",
  "habitat",
  "periculosidade",
  "statusIUCN",
  "habito",
  "dieta",
  "tamanhoMedio",
  "pesoMedio",
] as const;

const ANIMAL_OPTIONAL_FIELDS = ["fonte", "origem", "mapa", "idAnimalBase"];
const ANIMAL_FIELDS = [...ANIMAL_REQUIRED_FIELDS, ...ANIMAL_OPTIONAL_FIELDS];

export class AnimalService {
  private repository: AnimalRepository;
  private presetRepository: PresetRepository;

  constructor() {
    this.repository = new AnimalRepository();
    this.presetRepository = new PresetRepository();
  }

  async getAllAnimals(queryParams: any) {
    const filters: any = {};

    if (queryParams.nomePopular) {
      filters.nomePopular = {
        contains: queryParams.nomePopular,
        mode: "insensitive",
      };
    }

    return this.repository.findAll(filters);
  }

  async getAnimalById(id: number) {
    if (isNaN(id)) throw new Error("ID inválido.");
    return this.repository.findById(id);
  }

  private formatSpawnAreas(spawnAreas: any) {
    return toRectangles(
      spawnAreas,
      "As coordenadas informadas para os retângulos envolventes são inválidas.",
    );
  }

  // Copia do body apenas os campos que existem no model Animal (descarta idAnimal, retangulos etc.)
  private pickAnimalFields(payload: any) {
    const data: any = {};
    for (const field of ANIMAL_FIELDS) {
      if (payload?.[field] !== undefined) data[field] = payload[field];
    }
    return data;
  }

  async createAnimal(payload: any) {
    const data = this.pickAnimalFields(payload);
    assertRequiredFields(data, ANIMAL_REQUIRED_FIELDS);

    const formattedSpawnAreas = this.formatSpawnAreas(payload?.spawnAreas);

    return this.repository.create(data, formattedSpawnAreas);
  }

  async updateAnimal(id: number, payload: any) {
    if (!id) {
      throw new Error("O ID do animal é obrigatório para atualização.");
    }

    const data = this.pickAnimalFields(payload);
    assertRequiredFields(
      data,
      ANIMAL_REQUIRED_FIELDS.filter((field) => field in data),
    );

    const formattedSpawnAreas = payload?.spawnAreas
      ? this.formatSpawnAreas(payload.spawnAreas)
      : undefined;

    return this.repository.update(id, data, formattedSpawnAreas);
  }

  async deleteAnimal(id: number) {
    if (!id) {
      throw new Error("O ID do animal é obrigatório para deleção.");
    }
    return this.repository.delete(id);
  }

  async importFromSpreadsheet(fileBuffer: Buffer) {
    const workbook = xlsx.read(fileBuffer, { type: "buffer" });

    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      throw new Error(
        "O arquivo anexado está vazio ou não possui abas válidas.",
      );
    }

    const worksheet = workbook.Sheets[firstSheetName];

    if (!worksheet) {
      throw new Error("Não foi possível ler os dados da aba da planilha.");
    }

    const results: any[] = xlsx.utils.sheet_to_json(worksheet);

    const presetsDb = await this.presetRepository.findAll();

    const report = { success: 0, failed: 0, errors: [] as string[] };

    for (let i = 0; i < results.length; i++) {
      const row = results[i];

      if (!row["Nome Popular"] && !row["Nome Científico"]) continue;

      try {
        const regions = row.Regiao_Preset
          ? String(row.Regiao_Preset)
              .split(",")
              .map((r: string) => r.trim())
          : [];

        const spawnAreas: any[] = [];

        regions.forEach((regionName: string) => {
          const preset = presetsDb.find(
            (p) => p.nome.toLowerCase() === regionName.toLowerCase(),
          );
          if (preset) {
            preset.retangulos.forEach((r) => {
              spawnAreas.push({
                lat_sw: r.lat_sw,
                lng_sw: r.lng_sw,
                lat_ne: r.lat_ne,
                lng_ne: r.lng_ne,
              });
            });
          }
        });

        const payload = {
          nomePopular: row["Nome Popular"] || "",
          nomeCientifico: row["Nome Científico"] || "",
          classe: row["Classe"] || "",
          subordem: row["Subordem"] || "",
          familia: row["Família"] || "",
          tamanhoMedio: row["Tamanho"] || "",
          pesoMedio: row["Peso"] || "",
          dieta: row["Dieta"] || "",
          habito: row["Hábitos"] || "",
          habitat: row["Habitat"] || "",
          statusIUCN: row["Status IUCN"] || "lc",
          periculosidade: row["Periculosidade"] || "",
          // Por enquanto guarda o link; vira a URL do storage após o upload
          foto: row.Link_Foto ? String(row.Link_Foto) : "",
        };

        // Valida antes de baixar a imagem, para não deixar foto órfã no storage
        assertRequiredFields(payload, ANIMAL_REQUIRED_FIELDS);

        let linkDownload = payload.foto;

        if (linkDownload.includes("drive.google.com/file/d/")) {
          const match = linkDownload.match(/\/d\/([a-zA-Z0-9_-]+)/);
          if (match && match[1]) {
            const fileId = match[1];
            linkDownload = `https://drive.google.com/uc?export=download&id=${fileId}`;
          }
        }

        const imgResponse = await fetch(linkDownload);
        if (!imgResponse.ok)
          throw new Error(
            `Falha ao baixar imagem: Link inacessível ou privado.`,
          );

        const arrayBuffer = await imgResponse.arrayBuffer();
        const buffer = await comprimirImagem(
          Buffer.from(arrayBuffer),
          MAX_LADO_FOTO_ESPECIE,
        );

        const fileName = `fauna/import_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from("animais-fotos")
          .upload(fileName, buffer, {
            contentType: "image/jpeg",
          });

        if (uploadError)
          throw new Error(`Erro ao salvar no Supabase: ${uploadError.message}`);

        const { data: publicData } = supabase.storage
          .from("animais-fotos")
          .getPublicUrl(fileName);
        payload.foto = publicData.publicUrl;

        await this.repository.create(payload, spawnAreas);
        report.success++;
      } catch (err: any) {
        report.failed++;
        report.errors.push(
          `Linha ${i + 2} (${row["Nome Popular"] || "Desconhecido"}): ${err.message}`,
        );
      }
    }

    return report;
  }
}
