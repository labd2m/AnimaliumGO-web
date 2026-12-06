import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { prismaMock, storageBucket, supabaseMock } from "../mocks";
import { loginAs, loginAsAdmin } from "../helpers";

// Rotas restritas a administradores: todas as de escrita e as listagens de relatos e usuários
const ADMIN_ROUTES: [method: "get" | "post" | "put" | "delete" | "patch", path: string][] = [
  ["get", "/api/vgi"],
  ["get", "/api/usuarios"],
  ["post", "/api/animais"],
  ["post", "/api/animais/import"],
  ["put", "/api/animais/1"],
  ["delete", "/api/animais/1"],
  ["post", "/api/eventos"],
  ["put", "/api/eventos/1"],
  ["delete", "/api/eventos/1"],
  ["post", "/api/presets"],
  ["delete", "/api/presets/1"],
  ["patch", "/api/vgi/1/status"],
];

const expectNoWrites = () => {
  for (const model of [
    prismaMock.animal,
    prismaMock.evento,
    prismaMock.presetHabitat,
    prismaMock.reportVGI,
  ]) {
    expect(model.create).not.toHaveBeenCalled();
    expect(model.update).not.toHaveBeenCalled();
    expect(model.delete).not.toHaveBeenCalled();
  }
};

describe("authMiddleware", () => {
  it("sem header Authorization → 401", async () => {
    const res = await request(app).get("/api/usuarios/me");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Token não fornecido.");
  });

  it("token inválido ou expirado → 401", async () => {
    const res = await request(app)
      .get("/api/usuarios/me")
      .set("Authorization", "Bearer token-falso");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Token inválido ou expirado");
  });

  it("token válido segue para a rota com o userId do token", async () => {
    const { auth } = loginAs({ id: "u1", nome: "Ana" });
    supabaseMock.auth.admin.getUserById.mockResolvedValue({ data: { user: null } });
    const res = await request(app).get("/api/usuarios/me").set(auth);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe("u1");
  });
});

describe("adminMiddleware — proteção das rotas de escrita", () => {
  it.each(ADMIN_ROUTES)("%s %s sem token → 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
    expectNoWrites();
  });

  it.each(ADMIN_ROUTES)("%s %s como usuário comum → 403", async (method, path) => {
    const { auth } = loginAs({ id: "comum", isAdmin: false });
    const res = await request(app)[method](path).set(auth).send({});
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("Acesso restrito a administradores.");
    expectNoWrites();
  });

  it.each(ADMIN_ROUTES)("%s %s como admin chega ao controller", async (method, path) => {
    const { auth } = loginAsAdmin();
    const res = await request(app)[method](path).set(auth).send({});
    expect([401, 403]).not.toContain(res.status);
  });

  it("token válido de usuário que não existe no banco → 403", async () => {
    const { auth } = loginAs({ id: "fantasma" }, { inDb: false });
    const res = await request(app).post("/api/eventos").set(auth).send({});
    expect(res.status).toBe(403);
  });

  it.each(["/api/animais", "/api/presets"])("GET %s continua público", async (path) => {
    prismaMock.animal.findMany.mockResolvedValue([]);
    prismaMock.presetHabitat.findMany.mockResolvedValue([]);
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
  });
});

describe("uploadMiddleware (POST /api/vgi)", () => {
  const fields = { idAnimalSugerido: "1", latitude: "-20", longitude: "-42" };

  it("aceita imagem válida", async () => {
    const { auth } = loginAs();
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.reportVGI.create.mockResolvedValue({ idReport: 1 });

    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field(fields)
      .attach("foto", Buffer.from("png"), { filename: "onca.png", contentType: "image/png" });

    expect(res.status).toBe(201);
    expect(storageBucket.upload).toHaveBeenCalledTimes(1);
  });

  it("rejeita arquivo que não é imagem", async () => {
    const { auth } = loginAs();
    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field(fields)
      .attach("foto", Buffer.from("texto"), { filename: "a.txt", contentType: "text/plain" });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(storageBucket.upload).not.toHaveBeenCalled();
    expect(prismaMock.reportVGI.create).not.toHaveBeenCalled();
  });

  it("rejeita imagem acima de 5 MB", async () => {
    const { auth } = loginAs();
    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field(fields)
      .attach("foto", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "grande.png",
        contentType: "image/png",
      });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(storageBucket.upload).not.toHaveBeenCalled();
  });
});
