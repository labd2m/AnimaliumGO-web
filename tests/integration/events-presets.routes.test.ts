import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { prismaMock } from "../mocks";
import { loginAs, loginAsAdmin } from "../helpers";

const validEvent = () => ({
  nome: "Semana da Onça",
  dataInicio: "2026-11-01",
  dataFim: "2026-11-30",
  retangulos: [[[1, 2], [3, 4]]],
  animais: [{ idAnimal: 1, taxaAparicao: 150 }],
});

describe("POST /api/eventos — validação", () => {
  it("payload válido → 201", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.evento.create.mockResolvedValue({ idEvento: 1 });

    const res = await request(app).post("/api/eventos").set(auth).send(validEvent());
    expect(res.status).toBe(201);
  });

  it.each([
    ["sem nome", { ...validEvent(), nome: undefined }],
    ["dataFim inválida", { ...validEvent(), dataFim: "abc" }],
    ["animal sem taxaAparicao", { ...validEvent(), animais: [{ idAnimal: 1 }] }],
    ["retângulo inválido", { ...validEvent(), retangulos: [[[1, 2]]] }],
  ])("%s → 400 sem gravar", async (_label, body) => {
    const { auth } = loginAsAdmin();
    const res = await request(app).post("/api/eventos").set(auth).send(body);

    expect(res.status).toBe(400);
    expect(prismaMock.evento.create).not.toHaveBeenCalled();
  });
});

describe("PUT /api/eventos/:id", () => {
  it("encerrar o evento enviando só a dataFim → 200", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.evento.update.mockResolvedValue({ idEvento: 1 });

    const res = await request(app)
      .put("/api/eventos/1")
      .set(auth)
      .send({ dataFim: "2026-11-16" });
    expect(res.status).toBe(200);
  });

  it("nome vazio → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app).put("/api/eventos/1").set(auth).send({ nome: "" });
    expect(res.status).toBe(400);
    expect(prismaMock.evento.update).not.toHaveBeenCalled();
  });
});

describe("GET /api/eventos", () => {
  it("/ativos com token → 200", async () => {
    const { auth } = loginAs();
    prismaMock.evento.findMany.mockResolvedValue([]);
    const res = await request(app).get("/api/eventos/ativos").set(auth);
    expect(res.status).toBe(200);
  });

  it("/ativos sem token → 401", async () => {
    const res = await request(app).get("/api/eventos/ativos");
    expect(res.status).toBe(401);
  });

  it("evento inexistente → 404", async () => {
    const { auth } = loginAs();
    prismaMock.evento.findUnique.mockResolvedValue(null);
    const res = await request(app).get("/api/eventos/99").set(auth);
    expect(res.status).toBe(404);
  });
});

describe("POST /api/presets — validação", () => {
  it("payload válido → 201", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.presetHabitat.create.mockResolvedValue({ idPreset: 1 });

    const res = await request(app)
      .post("/api/presets")
      .set(auth)
      .send({ name: "Mata", bounds: [[[1, 2], [3, 4]]] });
    expect(res.status).toBe(201);
  });

  it.each([
    ["sem name", { bounds: [[[1, 2], [3, 4]]] }],
    ["bounds vazio", { name: "Mata", bounds: [] }],
    ["coordenada inválida", { name: "Mata", bounds: [[[1, "x"], [3, 4]]] }],
  ])("%s → 400 sem gravar", async (_label, body) => {
    const { auth } = loginAsAdmin();
    const res = await request(app).post("/api/presets").set(auth).send(body);

    expect(res.status).toBe(400);
    expect(prismaMock.presetHabitat.create).not.toHaveBeenCalled();
  });
});
