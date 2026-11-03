import { AnimalRepository } from "../repositories/AnimalRepository";
import { PresetRepository } from "../repositories/PresetRepository";
import { supabase } from "../integrations/supabase";
import { Readable } from "stream";
import * as xlsx from "xlsx";
import { prisma } from "../integrations/prisma";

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

  private formatSpawnAreas(spawnAreas: any[]) {
    if (!spawnAreas || !Array.isArray(spawnAreas)) return [];

    return spawnAreas.map((bounds: number[][]) => {
      const sw = bounds[0];
      const ne = bounds[1];

      if (!sw || !ne) {
        throw new Error(
          "As coordenadas informadas para os retângulos envolventes são inválidas.",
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

  async createAnimal(payload: any) {
    const { spawnAreas, ...data } = payload;

    if (!data.nomePopular || !data.nomeCientifico) {
      throw new Error("Nome popular e científico são necessários.");
    }

    const formattedSpawnAreas = this.formatSpawnAreas(spawnAreas);

    return this.repository.create(data, formattedSpawnAreas);
  }

  async updateAnimal(id: number, payload: any) {
    if (!id) {
      throw new Error("O ID do animal é obrigatório para atualização.");
    }

    const { spawnAreas, ...data } = payload;
    const formattedSpawnAreas = spawnAreas
      ? this.formatSpawnAreas(spawnAreas)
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

        let fotoUrl = "";
        if (row.Link_Foto) {
          let linkDownload = String(row.Link_Foto);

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
          const buffer = Buffer.from(arrayBuffer);

          const fileName = `fauna/import_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;

          const { error: uploadError } = await supabase.storage
            .from("animais-fotos")
            .upload(fileName, buffer, {
              contentType:
                imgResponse.headers.get("content-type") || "image/jpeg",
            });

          if (uploadError)
            throw new Error(
              `Erro ao salvar no Supabase: ${uploadError.message}`,
            );

          const { data: publicData } = supabase.storage
            .from("animais-fotos")
            .getPublicUrl(fileName);
          fotoUrl = publicData.publicUrl;
        }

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
          foto: fotoUrl,
        };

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
