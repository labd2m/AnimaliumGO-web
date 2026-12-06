import { describe, expect, it } from "vitest";
import { AuthService } from "../../src/services/AuthService";
import { prismaMock, supabaseMock } from "../mocks";
import { addUser } from "../helpers";

const service = new AuthService();

describe("AuthService.register", () => {
  it("cria no Auth e no banco", async () => {
    supabaseMock.auth.admin.createUser.mockResolvedValue({
      data: { user: { id: "novo" } },
      error: null,
    });
    prismaMock.usuario.create.mockResolvedValue({ id: "novo", nome: "Ana" });

    const user = await service.register("Ana", "ana@x.com", "123456", "F");

    expect(user).toEqual({ id: "novo", nome: "Ana" });
    expect(prismaMock.usuario.create).toHaveBeenCalledWith({
      data: { id: "novo", nome: "Ana", sexo: "F" },
    });
  });

  it("propaga erro do Supabase", async () => {
    supabaseMock.auth.admin.createUser.mockResolvedValue({
      data: { user: null },
      error: { message: "User already registered" },
    });
    await expect(service.register("Ana", "ana@x.com", "123456", "F")).rejects.toThrow(
      "User already registered",
    );
    expect(prismaMock.usuario.create).not.toHaveBeenCalled();
  });

  it("faz rollback no Auth quando o banco falha", async () => {
    supabaseMock.auth.admin.createUser.mockResolvedValue({
      data: { user: { id: "novo" } },
      error: null,
    });
    prismaMock.usuario.create.mockRejectedValue(new Error("db down"));

    await expect(service.register("Ana", "ana@x.com", "123456", "F")).rejects.toThrow(
      "db down",
    );
    expect(supabaseMock.auth.admin.deleteUser).toHaveBeenCalledWith("novo");
  });
});

describe("AuthService.login", () => {
  it("propaga erro de credencial", async () => {
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      data: {},
      error: { message: "Invalid login credentials" },
    });
    await expect(service.login("a@b.com", "x")).rejects.toThrow(
      "Invalid login credentials",
    );
  });

  it("retorna token e perfil com e-mail", async () => {
    addUser({ id: "u1", nome: "Ana" });
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      data: {
        user: { id: "u1", email: "ana@x.com" },
        session: { access_token: "tok", refresh_token: "ref", expires_at: 123 },
      },
      error: null,
    });

    const result = await service.login("ana@x.com", "123456");
    expect(result.token).toBe("tok");
    expect(result.refreshToken).toBe("ref");
    expect(result.expiresAt).toBe(123);
    expect(result.user).toMatchObject({ id: "u1", nome: "Ana", email: "ana@x.com" });
  });
});

describe("AuthService.refresh", () => {
  it("devolve a sessão nova", async () => {
    supabaseMock.auth.refreshSession.mockResolvedValue({
      data: { session: { access_token: "tok2", refresh_token: "ref2", expires_at: 456 } },
      error: null,
    });

    const result = await service.refresh("ref1");

    expect(supabaseMock.auth.refreshSession).toHaveBeenCalledWith({ refresh_token: "ref1" });
    expect(result).toEqual({ token: "tok2", refreshToken: "ref2", expiresAt: 456 });
  });

  it("propaga erro de refresh token inválido", async () => {
    supabaseMock.auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: { message: "Invalid Refresh Token" },
    });
    await expect(service.refresh("velho")).rejects.toThrow("Invalid Refresh Token");
  });
});
