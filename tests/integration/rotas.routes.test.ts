import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { loginAs } from "../helpers";

// O Google nunca é chamado de verdade: o fetch global é substituído em cada teste
const respostaGoogle = (corpo: unknown) => vi.fn().mockResolvedValue({ json: async () => corpo });
const ROTA = "/api/rotas?origem=-20.7546,-42.8825&destino=-20.7601,-42.8700";

describe("GET /api/rotas", () => {
  it("sem token → 401 e o Google não é consultado", async () => {
    const fetchMock = respostaGoogle({ status: "OK", routes: [] });
    vi.stubGlobal("fetch", fetchMock);

    const res = await request(app).get(ROTA);

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("coordenadas ausentes ou fora do formato lat,lng → 400", async () => {
    const { auth } = loginAs({ id: "u1" });
    vi.stubEnv("GOOGLE_API_KEY", "chave-teste");
    const fetchMock = respostaGoogle({ status: "OK", routes: [] });
    vi.stubGlobal("fetch", fetchMock);

    expect((await request(app).get("/api/rotas").set(auth)).status).toBe(400);
    expect((await request(app).get("/api/rotas?origem=abc&destino=1,2").set(auth)).status).toBe(400);
    expect((await request(app).get("/api/rotas?origem=95,0&destino=1,2").set(auth)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("devolve o JSON do Google, pedindo rota a pé com a chave do servidor", async () => {
    const { auth } = loginAs({ id: "u1" });
    vi.stubEnv("GOOGLE_API_KEY", "chave-teste");
    const corpo = { status: "OK", routes: [{ legs: [] }] };
    const fetchMock = respostaGoogle(corpo);
    vi.stubGlobal("fetch", fetchMock);

    const res = await request(app).get(ROTA).set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(corpo);
    const url = fetchMock.mock.calls[0]![0] as string;
    expect(url).toContain("origin=-20.7546,-42.8825");
    expect(url).toContain("destination=-20.7601,-42.87");
    expect(url).toContain("mode=walking");
    expect(url).toContain("key=chave-teste");
  });

  it("falha de rede ou recusa do Google → 502; sem chave configurada → 503", async () => {
    const { auth } = loginAs({ id: "u1" });
    vi.stubEnv("GOOGLE_API_KEY", "chave-teste");

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect((await request(app).get(ROTA).set(auth)).status).toBe(502);

    vi.stubGlobal("fetch", respostaGoogle({ status: "REQUEST_DENIED" }));
    expect((await request(app).get(ROTA).set(auth)).status).toBe(502);

    vi.stubEnv("GOOGLE_API_KEY", "");
    expect((await request(app).get(ROTA).set(auth)).status).toBe(503);
  });
});
