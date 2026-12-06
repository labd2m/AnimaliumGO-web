import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { prismaMock } from "../mocks";
import { loginAs } from "../helpers";

const ovo = (extra: Record<string, unknown> = {}) => ({
  idOvo: 1,
  usuarioId: "u1",
  cor: "azul",
  incubado: false,
  kmAndado: 0,
  chocado: false,
  idAnimal: null,
  ...extra,
});

describe("/api/ovos", () => {
  it.each([
    ["get", "/api/ovos/me"],
    ["post", "/api/ovos"],
    ["patch", "/api/ovos/1/incubar"],
    ["post", "/api/ovos/caminhada"],
  ] as const)("%s %s sem token → 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
    expect(prismaMock.ovo.create).not.toHaveBeenCalled();
    expect(prismaMock.ovo.update).not.toHaveBeenCalled();
  });

  it("GET /me lista só os ovos do usuário do token, com a distância para chocar", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.ovo.findMany.mockResolvedValue([ovo()]);

    const res = await request(app).get("/api/ovos/me").set(auth);

    expect(res.status).toBe(200);
    expect(res.body.kmParaChocar).toBe(3);
    expect(res.body.ovos).toHaveLength(1);
    expect(prismaMock.ovo.findMany.mock.calls[0]![0].where).toEqual({ usuarioId: "u1", chocado: false });
  });

  it("POST pega um ovo → 201; inventário cheio → 409", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.ovo.findMany.mockResolvedValue([]);
    prismaMock.ovo.create.mockResolvedValue(ovo());
    expect((await request(app).post("/api/ovos").set(auth)).status).toBe(201);

    prismaMock.ovo.findMany.mockResolvedValue(Array.from({ length: 9 }, (_, i) => ovo({ idOvo: i + 1 })));
    expect((await request(app).post("/api/ovos").set(auth)).status).toBe(409);
  });

  it("PATCH /:id/incubar em ovo de outro jogador → 404", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.ovo.findUnique.mockResolvedValue(ovo({ usuarioId: "u2" }));

    const res = await request(app).patch("/api/ovos/1/incubar").set(auth);

    expect(res.status).toBe(404);
    expect(prismaMock.ovo.update).not.toHaveBeenCalled();
  });

  it("POST /caminhada com km inválido → 400", async () => {
    const { auth } = loginAs({ id: "u1" });
    const res = await request(app).post("/api/ovos/caminhada").set(auth).send({ km: 500 });
    expect(res.status).toBe(400);
  });

  it("POST /caminhada devolve os ovos e os animais chocados", async () => {
    const { auth } = loginAs({ id: "u1" });
    prismaMock.ovo.findMany.mockResolvedValue([ovo({ incubado: true, kmAndado: 2.8 })]);
    prismaMock.animal.findMany.mockResolvedValue([{ idAnimal: 7, nomePopular: "Tucano-toco" }]);

    const res = await request(app)
      .post("/api/ovos/caminhada")
      .set(auth)
      .send({ km: 0.4, latitude: -20.7, longitude: -42.8 });

    expect(res.status).toBe(200);
    expect(res.body.chocados).toEqual([{ idAnimal: 7, nomePopular: "Tucano-toco" }]);
    expect(res.body.progresso).toEqual({ xp: 100, nivel: 1 });
  });
});
