import { describe, expect, it, vi } from "vitest";
import { UserService } from "../../src/services/UserService";
import { prismaMock, storageBucket, supabaseMock } from "../mocks";
import { addUser } from "../helpers";

const service = new UserService();

describe("UserService.grantXp", () => {
  it("soma o XP sem subir de nível", async () => {
    addUser({ id: "u1", xp: 100, nivel: 1 });
    await service.grantXp("u1", 20);
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { xp: 120, nivel: 1 },
    });
  });

  it("sobe de nível e carrega o excedente (990/1 + 50 → 40/2)", async () => {
    addUser({ id: "u1", xp: 990, nivel: 1 });
    const user = await service.grantXp("u1", 50);
    expect(user).toMatchObject({ xp: 40, nivel: 2 });
  });

  it("sobe vários níveis de uma vez", async () => {
    addUser({ id: "u1", xp: 0, nivel: 1 });
    const user = await service.grantXp("u1", 3500);
    expect(user).toMatchObject({ xp: 500, nivel: 3 });
  });

  it("limita no nível 40 e XP máximo de 40000", async () => {
    addUser({ id: "u1", xp: 39990, nivel: 40 });
    const user = await service.grantXp("u1", 50);
    expect(user).toMatchObject({ xp: 40000, nivel: 40 });
  });

  it("lança erro para usuário inexistente", async () => {
    await expect(service.grantXp("ninguem", 20)).rejects.toThrow(
      "Usuário não encontrado.",
    );
  });
});

describe("UserService.updateProgress", () => {
  it.each([["ufvstop", 50]])("ação %s concede %i de XP", async (acao, xp) => {
    addUser({ id: "u1" });
    const user = await service.updateProgress("u1", acao);
    expect(user.xp).toBe(xp);
  });

  // O XP de chocar ovo é dado pelo próprio servidor (OvoService), não por esta rota
  it.each(["captura", "choca", "vgiAprovado", "evolui", "hack", undefined])(
    "rejeita a ação %j sem alterar o usuário",
    async (acao) => {
      addUser({ id: "u1" });
      await expect(service.updateProgress("u1", acao as any)).rejects.toThrow(
        "Ação inválida.",
      );
      expect(prismaMock.usuario.update).not.toHaveBeenCalled();
    },
  );
});

describe("UserService.removeXp", () => {
  const perde = async (inicial: { xp: number; nivel: number }, valor: number) => {
    addUser({ id: "u1", ...inicial });
    await service.removeXp("u1", valor);
    return prismaMock.usuario.update.mock.calls[0]![0].data;
  };

  it("tira XP sem descer de nível", async () => {
    expect(await perde({ xp: 500, nivel: 2 }, 200)).toEqual({ xp: 300, nivel: 2 });
  });

  it("desce um nível e recupera o total do nível anterior (10/100 - 200 → 9/8900)", async () => {
    expect(await perde({ xp: 100, nivel: 10 }, 200)).toEqual({ xp: 8900, nivel: 9 });
  });

  it("desce vários níveis de uma vez", async () => {
    // nível 3 com 0 XP perdendo 2500: volta 2000 do nível 2 e 1000 do nível 1 -> 1/500
    expect(await perde({ xp: 0, nivel: 3 }, 2500)).toEqual({ xp: 500, nivel: 1 });
  });

  it("nunca passa do piso: nível 1 com 0 XP", async () => {
    expect(await perde({ xp: 150, nivel: 1 }, 200)).toEqual({ xp: 0, nivel: 1 });
    prismaMock.usuario.update.mockClear();
    expect(await perde({ xp: 0, nivel: 1 }, 200)).toEqual({ xp: 0, nivel: 1 });
  });

  it("lança erro para usuário inexistente", async () => {
    await expect(service.removeXp("nao-existe", 200)).rejects.toThrow("Usuário não encontrado.");
  });
});

describe("UserService.updateUser", () => {
  it("repassa apenas o nome (ignora isAdmin, xp e nivel)", async () => {
    addUser({ id: "u1" });
    await service.updateUser("u1", { nome: "Novo", isAdmin: true, xp: 9999, nivel: 40 });
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { nome: "Novo" },
    });
  });

  it.each([{ nome: "" }, { nome: "   " }, {}])("rejeita %j", async (body) => {
    await expect(service.updateUser("u1", body)).rejects.toThrow(
      "Campos obrigatórios ausentes: nome",
    );
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });
});

describe("UserService.updatePassword", () => {
  it("rejeita quando a senha atual está errada", async () => {
    supabaseMock.auth.admin.getUserById.mockResolvedValue({
      data: { user: { email: "a@b.com" } },
      error: null,
    });
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login" },
    });

    await expect(service.updatePassword("u1", "errada", "nova123")).rejects.toThrow(
      "A senha atual está incorreta.",
    );
    expect(supabaseMock.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it("rejeita quando o usuário não tem e-mail no Auth", async () => {
    supabaseMock.auth.admin.getUserById.mockResolvedValue({
      data: { user: null },
      error: null,
    });
    await expect(service.updatePassword("u1", "a", "b")).rejects.toThrow(
      "Usuário não encontrado",
    );
  });

  it("atualiza a senha quando a atual confere", async () => {
    supabaseMock.auth.admin.getUserById.mockResolvedValue({
      data: { user: { email: "a@b.com" } },
      error: null,
    });
    supabaseMock.auth.signInWithPassword.mockResolvedValue({ error: null });
    supabaseMock.auth.admin.updateUserById.mockResolvedValue({ error: null });

    await service.updatePassword("u1", "atual", "nova123");
    expect(supabaseMock.auth.admin.updateUserById).toHaveBeenCalledWith("u1", {
      password: "nova123",
    });
  });
});

describe("UserService.deleteUser", () => {
  it("não apaga do banco quando o Auth falha", async () => {
    supabaseMock.auth.admin.deleteUser.mockResolvedValue({
      error: { message: "boom" },
    });
    await expect(service.deleteUser("u1")).rejects.toThrow("Erro no Auth: boom");
    expect(prismaMock.usuario.delete).not.toHaveBeenCalled();
    expect(storageBucket.remove).not.toHaveBeenCalled();
  });

  it("apaga do Storage as fotos dos relatos VGI do usuário", async () => {
    const BASE = "https://x.supabase.co/storage/v1/object/public/vgi-fotos";
    prismaMock.reportVGI.findMany.mockResolvedValue([
      { fotoReal: `${BASE}/u1/relato-1.webp` },
      { fotoReal: `${BASE}/u1/relato%202.webp` },
      { fotoReal: "https://outro.site/sem-bucket.png" }, // fora do bucket: ignorada
    ]);
    supabaseMock.auth.admin.deleteUser.mockResolvedValue({ error: null });
    prismaMock.usuario.delete.mockResolvedValue({ id: "u1" });

    const usuario = await service.deleteUser("u1");

    expect(usuario).toEqual({ id: "u1" });
    expect(prismaMock.reportVGI.findMany).toHaveBeenCalledWith({
      where: { usuarioId: "u1" },
      select: { fotoReal: true },
    });
    expect(supabaseMock.storage.from).toHaveBeenCalledWith("vgi-fotos");
    expect(storageBucket.remove).toHaveBeenCalledWith(["u1/relato-1.webp", "u1/relato 2.webp"]);
  });

  it("não chama o Storage quando o usuário não tem relatos", async () => {
    supabaseMock.auth.admin.deleteUser.mockResolvedValue({ error: null });

    await service.deleteUser("u1");

    expect(prismaMock.usuario.delete).toHaveBeenCalledWith({ where: { id: "u1" } });
    expect(storageBucket.remove).not.toHaveBeenCalled();
  });

  it("conclui a exclusão mesmo se o Storage falhar ao apagar as fotos", async () => {
    prismaMock.reportVGI.findMany.mockResolvedValue([
      { fotoReal: "https://x.supabase.co/storage/v1/object/public/vgi-fotos/u1/relato-1.webp" },
    ]);
    supabaseMock.auth.admin.deleteUser.mockResolvedValue({ error: null });
    prismaMock.usuario.delete.mockResolvedValue({ id: "u1" });
    storageBucket.remove.mockResolvedValue({ data: null, error: { message: "fora do ar" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(service.deleteUser("u1")).resolves.toEqual({ id: "u1" });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Falha ao apagar 1 foto(s)"));
    log.mockRestore();
  });
});
