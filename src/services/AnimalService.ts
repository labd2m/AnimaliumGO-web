import { AnimalRepository } from "../repositories/AnimalRepository";
import { PresetRepository } from "../repositories/PresetRepository";
import { supabase } from "../integrations/supabase";
import { Readable } from "stream";
import * as xlsx from "xlsx";
import { prisma } from "../integrations/prisma";
import { assertRequiredFields, toRectangles } from "../utils/validation";
import { comprimirImagem } from "../utils/imagem";
import { ZONAS_DA_MATA } from "../utils/zonasDaMata";

const MAX_LADO_FOTO_ESPECIE = 1024;

export const ANIMAL_REQUIRED_FIELDS = [
  "classe",
  "ordem",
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

const ANIMAL_OPTIONAL_FIELDS = ["periculosidade", "favorecidoPelaChuva"];
const ANIMAL_FIELDS = [...ANIMAL_REQUIRED_FIELDS, ...ANIMAL_OPTIONAL_FIELDS];

// Cabeçalho da coluna com a imagem oficial do animal (normalizado; o link fica no hiperlink da célula).
const COLUNA_IMAGEM = "imagem gerada ia";
// Coluna "Maior ocorrência durante a chuva?" (SIM/NÃO), lida com este nome curto
const COLUNA_CHUVA = "chuva";
// Abas diferentes usam nomes diferentes para a mesma coluna
const SINONIMOS: Record<string, string> = {
  "distribuicao no jogo": "localizacao",
};

// Minúsculas e sem acentos: "Viçosa" casa com "vicosa".
const normalizar = (texto: unknown) =>
  String(texto ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const nomeDaColuna = (cabecalho: string) =>
  cabecalho.startsWith("maior ocorrencia durante a chuva")
    ? COLUNA_CHUVA
    : (SINONIMOS[cabecalho] ?? cabecalho);

// "LC (Pouco preocupante)" → "lc" (mesmos códigos do select do painel).
const codigoIucn = (status: string) => {
  const match = status.match(/^(lc|nt|vu|en|cr|dd|ew|ex)\b/i);
  return match ? match[1]!.toLowerCase() : status;
};

// "Zonas: Juiz de Fora, Muriaé e Viçosa" → ["Juiz de Fora", "Muriaé", "Viçosa"].
// "todas" = as 7 zonas da Zona da Mata; "nenhuma" ou vazio = sem zona.
export const lerZonas = (texto: string): string[] => {
  const semPrefixo = texto.replace(/^\s*zonas?\s*:/i, "").trim();
  const chave = normalizar(semPrefixo);
  if (!chave || chave === "nenhuma") return [];
  if (chave === "todas") return [...ZONAS_DA_MATA];
  return semPrefixo
    .split(/,|\s+e\s+/i)
    .map((z) => z.trim())
    .filter(Boolean);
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
    // Do formulário pode chegar como texto ("true"/"false")
    if (data.favorecidoPelaChuva !== undefined) {
      data.favorecidoPelaChuva =
        data.favorecidoPelaChuva === true || data.favorecidoPelaChuva === "true";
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
  // "Imagem gerada IA" viram a mesma chave; "Distribuição no jogo" vira "localizacao").
  // Na coluna da imagem vale o hiperlink da célula.
  private lerAba(worksheet: xlsx.WorkSheet): LinhaPlanilha[] {
    if (!worksheet["!ref"]) return [];
    const range = xlsx.utils.decode_range(worksheet["!ref"]);
    const celula = (r: number, c: number) =>
      worksheet[xlsx.utils.encode_cell({ r, c })];

    const cabecalhos: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      cabecalhos[c] = nomeDaColuna(normalizar(celula(range.s.r, c)?.v));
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

  // Retângulos das zonas da célula Localização, copiados dos presets de mesmo nome
  private retangulosDasZonas(texto: string, presetsDb: any[]) {
    const spawnAreas: any[] = [];
    for (const zona of lerZonas(texto)) {
      const preset = presetsDb.find(
        (p) => normalizar(p.nome) === normalizar(zona),
      );
      if (!preset) {
        throw new Error(
          `Localização "${zona}" não está cadastrada como região (preset).`,
        );
      }
      for (const r of preset.retangulos) {
        spawnAreas.push({
          lat_sw: r.lat_sw,
          lng_sw: r.lng_sw,
          lat_ne: r.lat_ne,
          lng_ne: r.lng_ne,
        });
      }
    }
    return spawnAreas;
  }

  // Lê todas as abas. Colunas fora do mapeamento (Foto, Fonte, Origem, Mapa...) são ignoradas.
  // Espécie nova é cadastrada; espécie já cadastrada (mesmo nome científico) é atualizada,
  // mantendo a foto atual.
  async importFromSpreadsheet(fileBuffer: Buffer) {
    const workbook = xlsx.read(fileBuffer, { type: "buffer" });

    if (workbook.SheetNames.length === 0) {
      throw new Error(
        "O arquivo anexado está vazio ou não possui abas válidas.",
      );
    }

    const presetsDb = await this.presetRepository.findAll();
    // nome científico normalizado -> idAnimal
    const cadastrados = new Map(
      (await this.repository.findAll({})).map((a) => [
        normalizar(a.nomeCientifico),
        a.idAnimal,
      ]),
    );
    // Espécies já tratadas nesta planilha: uma repetição é ignorada
    const processados = new Set<string>();

    const report = {
      success: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      errors: [] as string[],
    };

    for (const aba of workbook.SheetNames) {
      const worksheet = workbook.Sheets[aba];
      if (!worksheet) continue;

      for (const { linha, dados } of this.lerAba(worksheet)) {
        const col = (nome: string) => dados[nome] ?? "";

        if (!col("nome popular") && !col("nome cientifico")) continue;

        // Sem imagem oficial a espécie ainda não está pronta
        const chave = normalizar(col("nome cientifico"));
        if (!col(COLUNA_IMAGEM) || processados.has(chave)) {
          report.skipped++;
          continue;
        }

        try {
          const spawnAreas = this.retangulosDasZonas(
            col("localizacao"),
            presetsDb,
          );

          const payload: any = {
            nomePopular: col("nome popular"),
            nomeCientifico: col("nome cientifico"),
            classe: col("classe"),
            // Nível taxonômico padronizado como Ordem; planilhas antigas traziam "Subordem"
            ordem: col("ordem") || col("subordem"),
            familia: col("familia"),
            // Obrigatórios, mas nem toda aba da planilha traz: "0" marca o dado não informado
            tamanhoMedio: col("tamanho medio") || "0",
            pesoMedio: col("peso medio") || "0",
            dieta: col("dieta"),
            habito: col("habito"),
            habitat: col("habitat"),
            // Sem status na planilha: Dados Insuficientes
            statusIUCN: codigoIucn(col("status iucn")) || "dd",
            favorecidoPelaChuva: normalizar(col(COLUNA_CHUVA)) === "sim",
            // Por enquanto guarda o link; vira a URL do storage após o upload
            foto: col(COLUNA_IMAGEM),
          };
          if (col("periculosidade")) {
            payload.periculosidade = col("periculosidade");
          }

          // Valida antes de baixar a imagem, para não deixar foto órfã no storage
          assertRequiredFields(payload, ANIMAL_REQUIRED_FIELDS);

          // Já cadastrada: atualiza dados, zonas e chuva, sem baixar a imagem de novo
          const idExistente = cadastrados.get(chave);
          if (idExistente !== undefined) {
            const { foto, ...semFoto } = payload;
            await this.repository.update(idExistente, semFoto, spawnAreas);
            processados.add(chave);
            report.updated++;
            continue;
          }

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
          processados.add(chave);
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
