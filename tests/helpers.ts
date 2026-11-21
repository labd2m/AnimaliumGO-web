import { vi } from "vitest";
import * as xlsx from "xlsx";
import { fakeDb } from "./mocks";

type FakeUser = {
  id?: string;
  nome?: string;
  isAdmin?: boolean;
  xp?: number;
  nivel?: number;
};

// Cadastra um usuário no "banco" falso.
export function addUser(user: FakeUser = {}) {
  const full = {
    id: "user-1",
    nome: "Usuário Teste",
    sexo: "M",
    isAdmin: false,
    xp: 0,
    nivel: 1,
    ...user,
  };
  fakeDb.users.set(full.id, full);
  return full;
}

// Cria um token válido para o usuário (e, por padrão, o cadastra no banco falso).
export function loginAs(user: FakeUser = {}, { inDb = true } = {}) {
  const id = user.id ?? "user-1";
  const token = `token-${id}`;
  fakeDb.tokens.set(token, id);
  const created = inDb ? addUser({ ...user, id }) : { id };
  return { token, user: created, auth: { Authorization: `Bearer ${token}` } };
}

export const loginAsAdmin = () => loginAs({ id: "admin-1", isAdmin: true });

// Payload completo de Animal (os 12 campos obrigatórios + periculosidade, que é opcional).
export const validAnimal = () => ({
  classe: "Mammalia",
  subordem: "Feliformia",
  familia: "Felidae",
  nomePopular: "Onça-pintada",
  nomeCientifico: "Panthera onca",
  foto: "https://storage.test/onca.png",
  habitat: "Mata Atlântica",
  periculosidade: "Alta",
  statusIUCN: "nt",
  habito: "Noturno/Crepuscular",
  dieta: "Carnívoro",
  tamanhoMedio: "1,8 m",
  pesoMedio: "90 kg",
});

// Linha no formato da planilha oficial (EntradaTeste.xlsx). Foto, Fonte, Origem e Mapa
// existem na planilha, mas a importação deve ignorá-los.
export const validSheetRow = () => ({
  Classe: "Mammalia",
  Subordem: "Feliformia",
  Família: "Felidae",
  "Nome popular": "Onça-pintada",
  "Nome científico": "Panthera onca",
  Foto: "https://drive.test/foto-real.jpg",
  Fonte: "https://fonte.test/onca",
  Origem: "ZMMG",
  Mapa: "https://mapa.test/onca",
  Habitat: "Mata Atlântica",
  Periculosidade: "Alta",
  "Status IUCN": "NT (Quase ameaçada)",
  Hábito: "Noturno",
  Dieta: "Carnívoro",
  "Tamanho médio": "1,8 m",
  "Peso médio": "90 kg",
  Localização: "Mata",
  "Imagem Gerada IA": "https://imagens.test/onca.png",
});

// Gera um .xlsx em memória: cada array de linhas vira uma aba ("Animais", "Aba2", ...).
export function xlsxBuffer(...abas: Record<string, unknown>[][]): Buffer {
  const workbook = xlsx.utils.book_new();
  abas.forEach((rows, i) => {
    xlsx.utils.book_append_sheet(
      workbook,
      xlsx.utils.json_to_sheet(rows),
      i === 0 ? "Animais" : `Aba${i + 1}`,
    );
  });
  return xlsx.write(workbook, { type: "buffer", bookType: "xlsx" });
}

// Igual ao xlsxBuffer de 1 aba, mas a coluna "Imagem Gerada IA" vira hiperlink
// (texto = nome do arquivo, URL só no link), como na planilha real.
export function xlsxBufferComHiperlink(rows: Record<string, unknown>[]): Buffer {
  const workbook = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet(rows);
  const col = Object.keys(rows[0] ?? {}).indexOf("Imagem Gerada IA");
  rows.forEach((row, i) => {
    const cell = ws[xlsx.utils.encode_cell({ r: i + 1, c: col })];
    if (!cell) return;
    cell.l = { Target: String(row["Imagem Gerada IA"]) };
    cell.v = "Onça estilizada.png";
  });
  xlsx.utils.book_append_sheet(workbook, ws, "Animais");
  return xlsx.write(workbook, { type: "buffer", bookType: "xlsx" });
}

// fetch falso para o download de imagens da importação.
export function stubImageFetch(ok = true) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    arrayBuffer: async () => new ArrayBuffer(8),
    headers: { get: () => "image/png" },
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
