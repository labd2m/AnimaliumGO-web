import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { fakeDb, prismaMock, supabaseMock } from "../mocks";
import { loginAs } from "../helpers";

const capture = { idAnimal: 5, latitude: -20.75, longitude: -42.88 };

describe("POST /api/capturas", () => {
  // Por padrão o animal vale para qualquer horário: os casos abaixo não dependem do relógio
  beforeEach(() => {
    prismaMock.animal.findUnique.mockResolvedValue({ habito: "Diurno/Noturno/Crepuscular" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("animal diurno à noite (hora solar) → 400 sem gravar e sem XP", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-24T22:00:00Z")); // longitude 0: hora solar = UTC
    const { auth } = loginAs({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animal.findUnique.mockResolvedValue({ habito: "Diurno" });

    const res = await request(app)
      .post("/api/capturas")
      .set(auth)
      .send({ ...capture, longitude: 0 });

    expect(res.status).toBe(400);
    expect(res.body.details).toContain("não está ativo neste horário");
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it.each([
    ["sem idAnimal", { latitude: 1, longitude: 1 }],
    ["latitude não numérica", { ...capture, latitude: "abc" }],
  ])("%s → 400", async (_label, body) => {
    const { auth } = loginAs();
    const res = await request(app).post("/api/capturas").set(auth).send(body);
    expect(res.status).toBe(400);
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
  });

  it("bloqueia spoofing: fora da área do animal → 400 sem gravar", async () => {
    const { auth } = loginAs();
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(0);
    prismaMock.reportVGI.count.mockResolvedValue(0);

    const res = await request(app).post("/api/capturas").set(auth).send(capture);

    expect(res.status).toBe(400);
    expect(res.body.details).toContain("fora da área de ocorrência");
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("origem 'troca' fora da área → 201 sem XP (o parceiro tem a espécie)", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.animalUsuario.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const res = await request(app)
      .post("/api/capturas")
      .set(auth)
      .send({ ...capture, origem: "troca", idUsuarioParceiro: "u2" });

    expect(res.status).toBe(201);
    expect(prismaMock.retanguloEnvolvente.count).not.toHaveBeenCalled();
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("origem 'ovo' deixou de existir: é tratada como catalogação e checa a área", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(0);
    prismaMock.reportVGI.count.mockResolvedValue(0);

    const res = await request(app)
      .post("/api/capturas")
      .set(auth)
      .send({ ...capture, origem: "ovo" });

    expect(res.status).toBe(400);
    expect(prismaMock.animalUsuario.create).not.toHaveBeenCalled();
  });

  it("captura válida → 201 com +20 XP", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue({ ...capture, usuarioId: "u1" });

    const res = await request(app).post("/api/capturas").set(auth).send(capture);

    expect(res.status).toBe(201);
    expect(res.body.progresso).toEqual({ xp: 20, nivel: 1 });
  });

  it("usa o usuário do token, ignorando usuarioId enviado no body", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.retanguloEnvolvente.count.mockResolvedValue(1);
    prismaMock.animalUsuario.create.mockResolvedValue(capture);

    await request(app)
      .post("/api/capturas")
      .set(auth)
      .send({ ...capture, usuarioId: "outro-usuario" });

    expect(prismaMock.animalUsuario.create.mock.calls[0]![0].data.usuarioId).toBe("u1");
  });
});

describe("GET /api/capturas/me", () => {
  it("retorna os animais capturados pelo usuário do token", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.animal.findMany.mockResolvedValue([{ idAnimal: 5 }]);

    const res = await request(app).get("/api/capturas/me").set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ idAnimal: 5 }]);
    expect(prismaMock.animal.findMany.mock.calls[0]![0].where).toEqual({
      capturas: { some: { usuarioId: "u1" } },
    });
  });

  it("sem token → 401", async () => {
    const res = await request(app).get("/api/capturas/me");
    expect(res.status).toBe(401);
  });
});

describe("GET /api/capturas/me/registros", () => {
  it("retorna só os registros do usuário do token, com ponto, data e origem", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.animalUsuario.findMany.mockResolvedValue([
      { idAnimal: 5, latitude: -20.75, longitude: -42.88, dtCaptura: new Date("2026-11-20T12:00:00Z"), origem: "ovo", animal: { idAnimal: 5, nomePopular: "Tucano" } },
    ]);

    const res = await request(app).get("/api/capturas/me/registros").set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ idAnimal: 5, origem: "ovo", dtCaptura: "2026-11-20T12:00:00.000Z" });
    expect(prismaMock.animalUsuario.findMany.mock.calls[0]![0].where).toEqual({ usuarioId: "u1" });
  });

  it("sem token → 401", async () => {
    const res = await request(app).get("/api/capturas/me/registros");
    expect(res.status).toBe(401);
  });
});

describe("PATCH /api/usuarios/me/progresso", () => {
  it('{"acao":"pokestop"} → 200 com +50 XP', async () => {
    const { auth } = loginAs({ id: "u1" });
    const res = await request(app)
      .patch("/api/usuarios/me/progresso")
      .set(auth)
      .send({ acao: "pokestop" });

    expect(res.status).toBe(200);
    expect(res.body.xp).toBe(50);
  });

  it.each([
    [{ xp: 99999, nivel: 40 }],
    [{ acao: "captura" }],
    [{ acao: "evolui" }],
  ])("bloqueia cheat %j → 400 sem alterar o usuário", async (body) => {
    const { auth } = loginAs({ id: "u1" });
    const res = await request(app)
      .patch("/api/usuarios/me/progresso")
      .set(auth)
      .send(body);

    expect(res.status).toBe(400);
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
    expect(fakeDb.users.get("u1")).toMatchObject({ xp: 0, nivel: 1 });
  });
});

describe("/api/usuarios/me", () => {
  it("PUT só altera o nome, mesmo com isAdmin no body", async () => {
    const { auth } = loginAs({ id: "u1" });
    const res = await request(app)
      .put("/api/usuarios/me")
      .set(auth)
      .send({ nome: "Novo", isAdmin: true, xp: 9999 });

    expect(res.status).toBe(200);
    expect(prismaMock.usuario.update.mock.calls[0]![0].data).toEqual({ nome: "Novo" });
    expect(fakeDb.users.get("u1").isAdmin).toBe(false);
  });

  it.each([{ nome: "" }, {}])("PUT %j → 400", async (body) => {
    const { auth } = loginAs({ id: "u1" });
    const res = await request(app).put("/api/usuarios/me").set(auth).send(body);
    expect(res.status).toBe(400);
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it("GET → 200 com o e-mail vindo do Auth", async () => {
    const { auth } = loginAs({ id: "u1" });
    supabaseMock.auth.admin.getUserById.mockResolvedValue({
      data: { user: { email: "ana@x.com" } },
    });

    const res = await request(app).get("/api/usuarios/me").set(auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: "u1", email: "ana@x.com" });
  });

  it("GET de usuário inexistente no banco → 404", async () => {
    const { auth } = loginAs({ id: "fantasma" }, { inDb: false });
    const res = await request(app).get("/api/usuarios/me").set(auth);
    expect(res.status).toBe(404);
  });

  it("PUT /password sem campos → 400", async () => {
    const { auth } = loginAs();
    const res = await request(app).put("/api/usuarios/me/password").set(auth).send({});
    expect(res.status).toBe(400);
  });

  it("PUT /password com senha fraca → 400 sem chamar o Auth", async () => {
    const { auth } = loginAs();
    const res = await request(app)
      .put("/api/usuarios/me/password")
      .set(auth)
      .send({ senhaAtual: "Atual@123", novaSenha: "fraca" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/A senha precisa ter/);
    expect(supabaseMock.auth.admin.updateUserById).not.toHaveBeenCalled();
  });
});
