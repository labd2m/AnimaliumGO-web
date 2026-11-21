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
  "statusIUCN",
  "habito",
  "dieta",
  "tamanhoMedio",
  "pesoMedio",
] as const;

const ANIMAL_OPTIONAL_FIELDS = [
  "periculosidade",
  "fonte",
  "origem",
  "mapa",
  "idAnimalBase",
];
const ANIMAL_FIELDS = [...ANIMAL_REQUIRED_FIELDS, ...ANIMAL_OPTIONAL_FIELDS];

// Cabeçalho da coluna com a imagem oficial do animal (normalizado; o link fica no hiperlink da célula).
const COLUNA_IMAGEM = "imagem gerada ia";

// Minúsculas e sem acentos: "Viçosa" casa com "vicosa".
const normalizar = (texto: unknown) =>
  String(texto ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// "LC (Pouco preocupante)" → "lc" (mesmos códigos do select do painel).
const codigoIucn = (status: string) => {
  const match = status.match(/^(lc|nt|vu|en|cr|dd|ew|ex)\b/i);
  return match ? match[1]!.toLowerCase() : status;
};

type LinhaPlanilha = { linha: number; dados: Record<string, string> };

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

  // Lê uma aba como { linha, dados }, com cabeçalhos normalizados ("Imagem Gerada IA" e
  // "Imagem gerada IA" viram a mesma chave). Na coluna da imagem vale o hiperlink da célula.
  private lerAba(worksheet: xlsx.WorkSheet): LinhaPlanilha[] {
    if (!worksheet["!ref"]) return [];
    const range = xlsx.utils.decode_range(worksheet["!ref"]);
    const celula = (r: number, c: number) =>
      worksheet[xlsx.utils.encode_cell({ r, c })];

    const cabecalhos: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      cabecalhos[c] = normalizar(celula(range.s.r, c)?.v);
    }

    const linhas: LinhaPlanilha[] = [];
    for (let r = range.s.r + 1; r <= range.e.r; r++) {
      const dados: Record<string, string> = {};
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cell = celula(r, c);
        const coluna = cabecalhos[c];
        if (!cell || !coluna) continue;

        const texto = String(cell.v ?? "").trim();
        if (coluna === COLUNA_IMAGEM) {
          dados[coluna] =
            cell.l?.Target ?? (/^https?:\/\//i.test(texto) ? texto : "");
        } else {
          dados[coluna] = texto;
        }
      }
      linhas.push({ linha: r + 1, dados });
    }
    return linhas;
  }

  // Lê TODAS as abas. Colunas fora do mapeamento (Foto, Fonte, Origem, Mapa...) são ignoradas.
  async importFromSpreadsheet(fileBuffer: Buffer) {
    const workbook = xlsx.read(fileBuffer, { type: "buffer" });

    if (workbook.SheetNames.length === 0) {
      throw new Error(
        "O arquivo anexado está vazio ou não possui abas válidas.",
      );
    }

    const presetsDb = await this.presetRepository.findAll();
    const cadastrados = new Set(
      (await this.repository.findAll({})).map((a) =>
        normalizar(a.nomeCientifico),
      ),
    );

    const report = { success: 0, failed: 0, skipped: 0, errors: [] as string[] };

    for (const aba of workbook.SheetNames) {
      const worksheet = workbook.Sheets[aba];
      if (!worksheet) continue;

      for (const { linha, dados } of this.lerAba(worksheet)) {
        const col = (nome: string) => dados[nome] ?? "";

        if (!col("nome popular") && !col("nome cientifico")) continue;

        // Sem imagem oficial a espécie ainda não está pronta; já cadastrada não é duplicada.
        if (
          !col(COLUNA_IMAGEM) ||
          cadastrados.has(normalizar(col("nome cientifico")))
        ) {
          report.skipped++;
          continue;
        }

        try {
          const spawnAreas: any[] = [];
          const regioes = col("localizacao")
            .split(",")
            .map((r) => r.trim())
            .filter(Boolean);

          for (const regiao of regioes) {
            const preset = presetsDb.find(
              (p) => normalizar(p.nome) === normalizar(regiao),
            );
            if (!preset) {
              throw new Error(
                `Localização "${regiao}" não está cadastrada como região (preset).`,
              );
            }
            preset.retangulos.forEach((r) => {
              spawnAreas.push({
                lat_sw: r.lat_sw,
                lng_sw: r.lng_sw,
                lat_ne: r.lat_ne,
                lng_ne: r.lng_ne,
              });
            });
          }

          const payload: any = {
            nomePopular: col("nome popular"),
            nomeCientifico: col("nome cientifico"),
            classe: col("classe"),
            subordem: col("subordem") || col("ordem"),
            familia: col("familia"),
            tamanhoMedio: col("tamanho medio"),
            pesoMedio: col("peso medio"),
            dieta: col("dieta"),
            habito: col("habito"),
            habitat: col("habitat"),
            statusIUCN: codigoIucn(col("status iucn")) || "lc",
            // Por enquanto guarda o link; vira a URL do storage após o upload
            foto: col(COLUNA_IMAGEM),
          };
          if (col("periculosidade")) {
            payload.periculosidade = col("periculosidade");
          }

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
            "webp", // preserva o fundo transparente da imagem IA
          );

          const fileName = `fauna/import_${Date.now()}_${Math.random().toString(36).substring(7)}.webp`;

          const { error: uploadError } = await supabase.storage
            .from("animais-fotos")
            .upload(fileName, buffer, {
              contentType: "image/webp",
            });

          if (uploadError)
            throw new Error(
              `Erro ao salvar no Supabase: ${uploadError.message}`,
            );

          const { data: publicData } = supabase.storage
            .from("animais-fotos")
            .getPublicUrl(fileName);
          payload.foto = publicData.publicUrl;

          await this.repository.create(payload, spawnAreas);
          cadastrados.add(normalizar(payload.nomeCientifico));
          report.success++;
        } catch (err: any) {
          report.failed++;
          report.errors.push(
            `Aba ${aba}, linha ${linha} (${col("nome popular") || "Desconhecido"}): ${err.message}`,
          );
        }
      }
    }

    return report;
  }
}
