import { vi } from "vitest";

// Cada model do Prisma vira um objeto com os métodos usados pelos repositories.
const model = () => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  delete: vi.fn(),
  deleteMany: vi.fn(),
  count: vi.fn(),
});

export const prismaMock = {
  usuario: model(),
  animal: model(),
  retanguloEnvolvente: model(),
  reportVGI: model(),
  animalUsuario: model(),
  evento: model(),
  eventoAnimal: model(),
  presetHabitat: model(),
  ovo: model(),
  // Transação em lote: o mock só executa as operações em sequência
  $transaction: vi.fn(),
};

export const storageBucket = {
  upload: vi.fn(),
  getPublicUrl: vi.fn(),
  remove: vi.fn(),
};

export const supabaseMock = {
  auth: {
    getUser: vi.fn(),
    signInWithPassword: vi.fn(),
    refreshSession: vi.fn(),
    admin: {
      createUser: vi.fn(),
      deleteUser: vi.fn(),
      getUserById: vi.fn(),
      updateUserById: vi.fn(),
    },
  },
  storage: { from: vi.fn() },
};

// "Banco" mínimo em memória: usuários (Prisma) e tokens válidos (Supabase Auth).
export const fakeDb = {
  users: new Map<string, any>(),
  tokens: new Map<string, string>(),
};

export const PUBLIC_URL = "https://storage.test/foto.png";

// Chamado antes de cada teste: zera chamadas/implementações e reaplica os padrões.
export function resetMocks() {
  vi.resetAllMocks();
  fakeDb.users.clear();
  fakeDb.tokens.clear();

  prismaMock.$transaction.mockImplementation(async (ops: Promise<unknown>[]) => Promise.all(ops));

  // Padrão: nenhum evento ativo (a captura segue a regra normal)
  prismaMock.eventoAnimal.findMany.mockResolvedValue([]);
  prismaMock.eventoAnimal.count.mockResolvedValue(0);

  // Padrão: o usuário não tem relatos VGI (a exclusão de conta não tem fotos para apagar)
  prismaMock.reportVGI.findMany.mockResolvedValue([]);

  prismaMock.usuario.findUnique.mockImplementation(
    async ({ where }: any) => fakeDb.users.get(where.id) ?? null,
  );
  prismaMock.usuario.update.mockImplementation(async ({ where, data }: any) => {
    const updated = { ...fakeDb.users.get(where.id), ...data };
    fakeDb.users.set(where.id, updated);
    return updated;
  });

  supabaseMock.auth.getUser.mockImplementation(async (token: string) => {
    const id = fakeDb.tokens.get(token);
    return id
      ? { data: { user: { id } }, error: null }
      : { data: { user: null }, error: { message: "invalid token" } };
  });

  supabaseMock.storage.from.mockReturnValue(storageBucket);
  storageBucket.upload.mockResolvedValue({ data: {}, error: null });
  storageBucket.remove.mockResolvedValue({ data: [], error: null });
  storageBucket.getPublicUrl.mockReturnValue({
    data: { publicUrl: PUBLIC_URL },
  });
}
