import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { ANIMAL_REQUIRED_FIELDS } from "../../src/services/AnimalService";
import { prismaMock } from "../mocks";
import {
  loginAsAdmin,
  stubImageFetch,
  validAnimal,
  validSheetRow,
  xlsxBuffer,
} from "../helpers";

describe("POST /api/animais — validação de obrigatórios", () => {
  it("payload completo → 201", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1, ...validAnimal() });

    const res = await request(app).post("/api/animais").set(auth).send(validAnimal());
    expect(res.status).toBe(201);
  });

  it.each([
    ["sem foto", (({ foto, ...rest }) => rest)(validAnimal()), "foto"],
    ["foto vazia", { ...validAnimal(), foto: "" }, "foto"],
    ["sem classe", (({ classe, ...rest }) => rest)(validAnimal()), "classe"],
  ])("%s → 400 sem chegar ao banco", async (_label, body, field) => {
    const { auth } = loginAsAdmin();
    const res = await request(app).post("/api/animais").set(auth).send(body);

    expect(res.status).toBe(400);
    expect(res.body.details).toBe(`Campos obrigatórios ausentes: ${field}`);
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });

  it("body vazio → 400 listando todos os campos obrigatórios", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app).post("/api/animais").set(auth).send({});

    expect(res.status).toBe(400);
    for (const field of ANIMAL_REQUIRED_FIELDS) {
      expect(res.body.details).toContain(field);
    }
  });

  it("spawnAreas com coordenada inválida → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app)
      .post("/api/animais")
      .set(auth)
      .send({ ...validAnimal(), spawnAreas: [[["abc", 1], [2, 3]]] });

    expect(res.status).toBe(400);
    expect(prismaMock.animal.create).not.toHaveBeenCalled();
  });
});

describe("PUT /api/animais/:id", () => {
  it("edição parcial válida → 200", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.animal.update.mockResolvedValue({ idAnimal: 1 });

    const res = await request(app)
      .put("/api/animais/1")
      .set(auth)
      .send({ nomePopular: "Jaguar" });
    expect(res.status).toBe(200);
  });

  it("campo obrigatório vazio → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app)
      .put("/api/animais/1")
      .set(auth)
      .send({ nomePopular: "" });

    expect(res.status).toBe(400);
    expect(prismaMock.animal.update).not.toHaveBeenCalled();
  });

  it("idAnimal e campos desconhecidos no body não chegam ao Prisma", async () => {
    const { auth } = loginAsAdmin();
    prismaMock.animal.update.mockResolvedValue({ idAnimal: 1 });

    const res = await request(app)
      .put("/api/animais/1")
      .set(auth)
      .send({ idAnimal: 1, retangulos: [], qualquer: "x", dieta: "Onívoro" });

    expect(res.status).toBe(200);
    expect(prismaMock.animal.update.mock.calls[0]![0].data).toEqual({
      dieta: "Onívoro",
    });
  });

  it("ID não numérico → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app).put("/api/animais/abc").set(auth).send({});
    expect(res.status).toBe(400);
  });
});

describe("POST /api/animais/import", () => {
  it("sem arquivo → 400", async () => {
    const { auth } = loginAsAdmin();
    const res = await request(app).post("/api/animais/import").set(auth);
    expect(res.status).toBe(400);
  });

  it("planilha mista grava a linha válida e reporta a incompleta", async () => {
    const { auth } = loginAsAdmin();
    stubImageFetch();
    prismaMock.presetHabitat.findMany.mockResolvedValue([
      { nome: "Mata", retangulos: [] },
    ]);
    prismaMock.animal.findMany.mockResolvedValue([]);
    prismaMock.animal.create.mockResolvedValue({ idAnimal: 1 });

    const incompleta: any = {
      ...validSheetRow(),
      "Nome popular": "Tatu",
      "Nome científico": "Dasypus novemcinctus",
    };
    delete incompleta.Dieta;

    const res = await request(app)
      .post("/api/animais/import")
      .set(auth)
      .attach("file", xlsxBuffer([validSheetRow(), incompleta]), "animais.xlsx");

    expect(res.status).toBe(200);
    expect(res.body.relatorio.success).toBe(1);
    expect(res.body.relatorio.failed).toBe(1);
    expect(res.body.relatorio.errors[0]).toContain("Aba Animais, linha 3 (Tatu)");
    expect(res.body.relatorio.errors[0]).toContain("dieta");
    expect(prismaMock.animal.create).toHaveBeenCalledTimes(1);
  });
});
