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

// Payload completo de Animal (os 13 campos obrigatórios do schema).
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

// Linha de planilha completa (colunas usadas pela importação).
export const validSheetRow = () => ({
  "Nome Popular": "Onça-pintada",
  "Nome Científico": "Panthera onca",
  Classe: "Mammalia",
  Subordem: "Feliformia",
  Família: "Felidae",
  Tamanho: "1,8 m",
  Peso: "90 kg",
  Dieta: "Carnívoro",
  Hábitos: "Noturno",
  Habitat: "Mata Atlântica",
  "Status IUCN": "nt",
  Periculosidade: "Alta",
  Regiao_Preset: "Mata",
  Link_Foto: "https://imagens.test/onca.png",
});

// Gera um .xlsx em memória a partir de linhas.
export function xlsxBuffer(rows: Record<string, unknown>[]): Buffer {
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(
    workbook,
    xlsx.utils.json_to_sheet(rows),
    "Animais",
  );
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
