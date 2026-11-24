import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { fakeDb, prismaMock, supabaseMock } from "../mocks";
import { addUser, loginAs, loginAsAdmin } from "../helpers";

describe("POST /api/vgi", () => {
  const fields = { idAnimalSugerido: "2", latitude: "-20", longitude: "-42" };
  const image = [Buffer.from("png"), { filename: "onca.png", contentType: "image/png" }] as const;

  it("sem foto → 400", async () => {
    const { auth } = loginAs();
    const res = await request(app).post("/api/vgi").set(auth).field(fields);

    expect(res.status).toBe(400);
    expect(prismaMock.reportVGI.create).not.toHaveBeenCalled();
  });

  it("dados inválidos → 400", async () => {
    const { auth } = loginAs();
    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field({ ...fields, idAnimalSugerido: "abc" })
      .attach("foto", ...image);

    expect(res.status).toBe(400);
  });

  it("espécie inexistente → 422 (o app descarta o relato da fila)", async () => {
    const { auth } = loginAs();
    prismaMock.animal.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field(fields)
      .attach("foto", ...image);

    expect(res.status).toBe(422);
    expect(prismaMock.reportVGI.create).not.toHaveBeenCalled();
  });

  it("imagem válida → 201 como Pendente", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.animal.findUnique.mockResolvedValue({ idAnimal: 2 });
    prismaMock.reportVGI.create.mockResolvedValue({ idReport: 1, status: "Pendente" });

    const res = await request(app)
      .post("/api/vgi")
      .set(auth)
      .field(fields)
      .attach("foto", ...image);

    expect(res.status).toBe(201);
    expect(prismaMock.reportVGI.create.mock.calls[0]![0].data).toMatchObject({
      usuarioId: "u1",
      idAnimalSugerido: 2,
      status: "Pendente",
    });
  });
});

describe("PATCH /api/vgi/:id/status", () => {
  it("aprovar concede +200 XP ao autor uma única vez", async () => {
    const { auth } = loginAsAdmin();
    addUser({ id: "autor", xp: 0, nivel: 1 });
    prismaMock.reportVGI.findUnique
      .mockResolvedValueOnce({ idReport: 1, usuarioId: "autor", status: "Pendente" })
      .mockResolvedValueOnce({ idReport: 1, usuarioId: "autor", status: "Aprovado" });
    prismaMock.reportVGI.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const first = await request(app)
      .patch("/api/vgi/1/status")
      .set(auth)
      .send({ status: "Aprovado" });
    const second = await request(app)
      .patch("/api/vgi/1/status")
      .set(auth)
      .send({ status: "Aprovado" });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409); // já validado
    expect(fakeDb.users.get("autor").xp).toBe(200);
  });

  it("status inválido → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app)
      .patch("/api/vgi/1/status")
      .set(auth)
      .send({ status: "Talvez" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/vgi/me", () => {
  it("lista só os relatos do usuário do token", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.reportVGI.findMany.mockResolvedValue([]);

    const res = await request(app).get("/api/vgi/me").set(auth);
    expect(res.status).toBe(200);
    expect(prismaMock.reportVGI.findMany.mock.calls[0]![0].where).toEqual({
      usuarioId: "u1",
    });
  });
});

describe("GET /api/spawn/animais", () => {
  const spawn = (query: Record<string, unknown>) => {
    const { auth } = loginAs();
    prismaMock.animal.findMany.mockResolvedValue([]);
    prismaMock.reportVGI.findMany.mockResolvedValue([]);
    return request(app).get("/api/spawn/animais").set(auth).query(query);
  };

  it.each([
    ["sem latitude", { longitude: -42 }],
    ["latitude > 90", { latitude: 91, longitude: -42 }],
    ["longitude > 180", { latitude: -20, longitude: 181 }],
    ["quantidade 0", { latitude: -20, longitude: -42, quantidade: 0 }],
    ["quantidade 11", { latitude: -20, longitude: -42, quantidade: 11 }],
  ])("%s → 400", async (_label, query) => {
    const res = await spawn(query);
    expect(res.status).toBe(400);
  });

  it("ignora hora manual quando a flag está desligada", async () => {
    vi.stubEnv("SPAWN_PERMITIR_HORA_MANUAL", "");
    const res = await spawn({ latitude: -20, longitude: -42, hora: 99 });
    expect(res.status).toBe(200);
  });

  it.each([24, -1])("com a flag ligada, hora %i → 400", async (hora) => {
    vi.stubEnv("SPAWN_PERMITIR_HORA_MANUAL", "true");
    const res = await spawn({ latitude: -20, longitude: -42, hora });
    expect(res.status).toBe(400);
  });

  it("requisição válida → 200 com array", async () => {
    const res = await spawn({ latitude: -20, longitude: -42, quantidade: 3 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe("/api/auth", () => {
  const registro = { nome: "Ana", email: "ana@x.com", password: "Senha@123", sexo: "F" };

  it.each([
    ["campos faltando", { email: "ana@x.com" }],
    ["sexo inválido", { ...registro, sexo: "X" }],
    ["senha curta", { ...registro, password: "123" }],
    ["senha sem caractere especial", { ...registro, password: "Senha1234" }],
    ["senha sem maiúscula", { ...registro, password: "senha@123" }],
  ])("register com %s → 400", async (_label, body) => {
    const res = await request(app).post("/api/auth/register").send(body);
    expect(res.status).toBe(400);
    expect(supabaseMock.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("register com e-mail já existente → 409", async () => {
    supabaseMock.auth.admin.createUser.mockResolvedValue({
      data: { user: null },
      error: { message: "A user with this email address has already been registered" },
    });
    const res = await request(app).post("/api/auth/register").send(registro);
    expect(res.status).toBe(409);
  });

  it("register válido → 201", async () => {
    supabaseMock.auth.admin.createUser.mockResolvedValue({
      data: { user: { id: "novo" } },
      error: null,
    });
    prismaMock.usuario.create.mockResolvedValue({ id: "novo", nome: "Ana" });

    const res = await request(app).post("/api/auth/register").send(registro);
    expect(res.status).toBe(201);
  });

  it("login sem campos → 400", async () => {
    const res = await request(app).post("/api/auth/login").send({});
    expect(res.status).toBe(400);
  });

  it("login com credencial inválida → 401", async () => {
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      data: {},
      error: { message: "Invalid login credentials" },
    });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ana@x.com", password: "errada" });
    expect(res.status).toBe(401);
  });

  it("login válido → 200 com token", async () => {
    addUser({ id: "u1" });
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u1", email: "ana@x.com" }, session: { access_token: "tok" } },
      error: null,
    });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ana@x.com", password: "123456" });

    expect(res.status).toBe(200);
    expect(res.body.token).toBe("tok");
  });

  it("refresh sem refreshToken → 400", async () => {
    const res = await request(app).post("/api/auth/refresh").send({});
    expect(res.status).toBe(400);
  });

  it("refresh com token inválido → 401", async () => {
    supabaseMock.auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: { message: "Invalid Refresh Token" },
    });
    const res = await request(app).post("/api/auth/refresh").send({ refreshToken: "velho" });
    expect(res.status).toBe(401);
  });

  it("refresh válido → 200 com sessão nova", async () => {
    supabaseMock.auth.refreshSession.mockResolvedValue({
      data: { session: { access_token: "tok2", refresh_token: "ref2", expires_at: 456 } },
      error: null,
    });
    const res = await request(app).post("/api/auth/refresh").send({ refreshToken: "ref1" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ token: "tok2", refreshToken: "ref2", expiresAt: 456 });
  });
});

describe("GET /api/health", () => {
  it("→ 200 online", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "online" });
  });
});
