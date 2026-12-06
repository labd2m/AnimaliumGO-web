import { afterEach, beforeEach, vi } from "vitest";
import { resetMocks } from "./mocks";

// Prisma e Supabase nunca são acessados de verdade: sem banco, sem .env.
vi.mock("../src/integrations/prisma", async () => {
  const { prismaMock } = await import("./mocks");
  return { prisma: prismaMock };
});

vi.mock("../src/integrations/supabase", async () => {
  const { supabaseMock } = await import("./mocks");
  // criarClienteAuth() devolve o mesmo mock: os testes configuram supabaseMock.auth.*
  return { supabase: supabaseMock, criarClienteAuth: () => supabaseMock };
});

// Os testes usam buffers falsos ("img"): a compressão real é testada em imagem.test.ts
vi.mock("../src/utils/imagem", () => ({
  comprimirImagem: vi.fn(async (buffer: Buffer) => buffer),
}));

beforeEach(() => {
  resetMocks();
  // Silencia os console.log dos serviços durante os testes
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
